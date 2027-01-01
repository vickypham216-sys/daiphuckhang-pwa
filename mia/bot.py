from ocr import Image, ImageOps, scan
from zalo import api,download,Halt
import os,io,re,json,hashlib,secrets,unicodedata,base64,threading,queue,time
from pathlib import Path
from datetime import datetime

def norm(t):
 return ''.join(c for c in unicodedata.normalize('NFD',t.upper().replace('Đ','D')) if not unicodedata.combining(c))

def parse(text,caption):
 t=norm(text)
 banks=[b for b in ('VIETCOMBANK','TECHCOMBANK','VIETINBANK','BIDV','ACB','OCB') if re.search(r'\b'+b+r'\b',t)]
 # Mia inbound bank
 if re.search(r'\bNGAN HANG (?:TMCP )?A CHAU\b',t) and re.search(r'TAI KHOAN NHAN|NGUOI NHAN|TOI ',t):
  banks=['ACB']
 amounts=set()
 for line in t.splitlines():
  if re.search('SO DU|PHI GIAO|BALANCE|FEE',line): continue
  for v in re.findall(r'\bVND\s*(\d{1,3}(?:[., ]\d{3})+|\d{4,12})(?:[.,]00)?\s*$',line):
   amounts.add(int(re.sub(r'\D','',v)))
  for v in re.findall(r'(?<![\d.,-])(\d{1,3}(?:[., ]\d{3})+|\d{4,12})(?:[.,]00)?\s*(?:VND|VNDONG|D|₫)\b',line.replace('₫','D')):
   amounts.add(int(re.sub(r'\D','',v)))
 refs=set(re.findall(r'(?:MA (?:GIAO DICH|GD|THAM CHIEU)|TRANSACTION ID|REFERENCE|TRACE NO)\s*[:#.-]?\s*([A-Z0-9-]{6,45})\b',t))
 if banks==['ACB']:
  refs.update(re.findall(r'\bMA (?:GIAO DICH|GD)\s*[:#.-]?\s*(\d{4})\b',t))
 dates=set()
 t=re.sub(r'\b(\d{1,2})\s+THG\s+(\d{1,2}),?\s+(20\d\d)\b',r'\1/\2/\3',t)
 for d,m,y in re.findall(r'\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b',t):
  try:dates.add(datetime(int(y),int(m),int(d)).date().isoformat())
  except ValueError:pass
 bad=bool(re.search('THAT BAI|PENDING|FAILED|DANG XU LY|KHONG THANH CONG|HUY GIAO DICH',t))
 one=lambda xs: next(iter(xs)) if len(xs)==1 else ''
 return dict(customer=re.sub(r'(?i)^.*?\bKH\s*:\s*','',caption).strip()[:100] if re.search(r'(?i)\bKH\s*:',caption) else re.sub(r'(?i)@(?:bot\s+)?(?:thanh toán\s+)?mia\b','',caption).strip()[:100],bank=one(banks),amount=one(amounts),ref=one(refs),date=one(dates),blocked=bad)

def make(raw,caption,dest,notify=None):
 if len(raw)>24000000: raise Halt('Ảnh quá 24 MB')
 im=Image.open(io.BytesIO(raw),formats=['PNG','JPEG','WEBP','BMP'])
 if im.width*im.height>22000000:raise Halt('Ảnh quá lớn')
 im=ImageOps.exif_transpose(im).convert('RGB')
 im.thumbnail((1600,2000))
 buf=io.BytesIO()
 im.save(buf,'JPEG',quality=86)
 data=buf.getvalue()
 ident=hashlib.sha256(data).hexdigest()
 path=dest/(ident+'.mia')
 if path.exists():return 'Đã có ảnh này'
 try:text='\n'.join(r[2] for r in sorted(scan(im),key=lambda r:r[1]))
 except Exception:text=''
 draft=dict(parse(text,caption),id=ident,image=base64.b64encode(data).decode())
 tmp=path.with_suffix('.tmp')
 tmp.write_text(json.dumps(draft,ensure_ascii=False),encoding='utf8')
 tmp.replace(path)
 if notify: notify(path)
 return 'Đã tạo nháp • '+str(draft['amount'] or 'kiểm tra số tiền')+(' • OCR chưa đọc được' if not text else '')

def event(e,group,code):
 m=e.get('message') or {}
 c=m.get('chat') or {}
 gid=str(c.get('id') or '')
 if not gid or c.get('chat_type')!='GROUP' or (m.get('from') or {}).get('is_bot'):return
 if not group and code and code in (m.get('text') or '').upper().split():return ('pair',gid)
 if group==gid and e.get('event_name')=='message.image.received' and m.get('photo_url'):
  return ('image',m['photo_url'],str(m.get('caption') or m.get('text') or ''))

def main():
 import tkinter as tk
 from tkinter import filedialog,messagebox
 root=tk.Tk();root.title('Mia • Đại Phúc Khang | Gửi nháp')
 dest=Path(os.environ['LOCALAPPDATA'])/'DPK-Mia'/'ChoDuyet'
 dest.mkdir(parents=True,exist_ok=True)
 events=queue.Queue();lock=threading.Lock();stop=threading.Event()
 from sender import send,save_key,cfg
 def upload(path):
  try:events.put(send(path))
  except Exception:events.put('Chưa xác minh app nhận nháp. Kiểm tra mã, mạng rồi chọn Gửi lại.')
 def process(raw,cap,live=False):
  with lock:
   uploads=[]
   events.put(make(raw,cap,dest,uploads.append))
   if live and uploads:upload(uploads[0])
 def retry():
  paths=filedialog.askopenfilenames(initialdir=dest,filetypes=[('Mia','*.mia')])
  if paths and messagebox.askyesno('Gửi nháp',f'Gửi {len(paths)} nháp đã chọn lên app thật để chờ duyệt?'):
   threading.Thread(target=lambda:[upload(Path(p)) for p in paths],daemon=True).start()
 def setup():
  from tkinter.simpledialog import askstring
  v=askstring('Kết nối Mia','Dán mã gửi Mia của quản trị app. Ảnh mới từ nhóm đã ghép sẽ lên app. Gõ TAT để ngắt.',show='*')
  if not v:return
  try:save_key(v.strip());events.put('Đã lưu mã, chờ ảnh mới' if cfg.exists() else 'Đã ngắt gửi nháp')
  except Exception:events.put('Kiểm tra mã gửi Mia 64 ký tự và tài khoản Windows')
 def local():
  files=filedialog.askopenfilenames(filetypes=[('Ảnh','*.png *.jpg *.jpeg *.webp *.bmp')])
  name=customer.get()
  def run():
   for f in files:
    try:process(Path(f).read_bytes(),name)
    except Exception:events.put('Không thể đọc ảnh hoặc lưu nháp. Thử PNG/JPG và kiểm tra ổ đĩa.')
  if files:threading.Thread(target=run,daemon=True).start()
 def listen(t):
  try:
   info=api(t,'getMe')
   if not info or not info.get('id'):raise Halt('Không xác minh được bot')
   if (api(t,'getWebhookInfo') or {}).get('url'):raise Halt('Bot đang dùng webhook, giữ nguyên cấu hình.')
   group=None;code='MIA-'+secrets.token_hex(5).upper();expires=time.monotonic()+600
   events.put(('code',code));events.put('Gắn thẻ Mia kèm mã này trong nhóm thanh toán trong 10 phút.')
   while not stop.is_set():
    if not group and time.monotonic()>expires:raise Halt('Mã hết hạn, hãy kết nối lại.')
    try:r=api(t,'getUpdates')
    except (OSError,ValueError):events.put('Mất kết nối, thử lại sau 8 giây');stop.wait(8);continue
    for e in (r if isinstance(r,list) else [r]):
     if not isinstance(e,dict) or stop.is_set():continue
     act=event(e,group,code)
     if not act:continue
     if act[0]=='pair':
      if time.monotonic()>expires:raise Halt('Mã hết hạn')
      group=act[1];events.put(('code',''));events.put('Đã ghép nhóm • Chờ ảnh có @Mia KH: Tên khách');continue
     try:process(download(act[1]),act[2],True)
     except Exception:events.put('Không tải/đọc được ảnh. Chọn ảnh từ máy để thử lại.')
  except Halt as ex:events.put(str(ex))
  except Exception:events.put('Lỗi kết nối. Kiểm tra mạng và token.')
  finally:events.put(('done',''))
 def connect():
  t=token.get().strip()
  if not t or not messagebox.askyesno('Mia','Chỉ dùng token riêng của Mia chưa chạy nơi khác. Bot sẽ nhận tin và lưu ảnh nhóm đã ghép trên máy này. Tiếp tục?'):return
  token.delete(0,'end');stop.clear();btn.config(state='disabled')
  threading.Thread(target=listen,args=(t,),daemon=True).start()
 def label(t):tk.Label(root,text=t,pady=6).pack()
 label('MIA   /   NHÁP THANH TOÁN     •     Không ghi sổ thật')
 tk.Button(root,text='Mã gửi Mia / Ngắt',command=setup).pack(pady=4)
 tk.Button(root,text='Gửi lại nháp lên app',command=retry).pack()
 label('Tên khách khi thử ảnh từ máy (chỉ lưu cục bộ)')
 customer=tk.Entry(root,width=55);customer.pack()
 tk.Button(root,text='Chọn ảnh chuyển khoản',command=local).pack(pady=5)
 label('Bot Token riêng của Mia • Chỉ dùng trong phiên')
 token=tk.Entry(root,width=55,show='*');token.pack()
 btn=tk.Button(root,text='Kết nối Zalo',command=connect);btn.pack(pady=4)
 tk.Button(root,text='Dừng nhận',command=stop.set).pack()
 codevar=tk.StringVar();tk.Entry(root,textvariable=codevar,state='readonly',justify='center').pack()
 status=tk.Label(root,text='Đã có mã gửi • Chưa kết nối Zalo' if cfg.exists() else 'Chỉ lưu trên máy',wraplength=480,pady=10);status.pack()
 tk.Button(root,text='Mở thư mục nháp',command=lambda:os.startfile(dest)).pack()
 tk.Button(root,text='Mở sổ thử nghiệm',command=lambda:os.startfile(Path(__file__).with_name('Mia.html'))).pack(pady=8)
 def update():
  while not events.empty():
   x=events.get()
   if isinstance(x,str):status.config(text=x)
   else:
    codevar.set(x[1])
    if x[0]=='done':
     btn.config(state='normal')
     if stop.is_set():status.config(text='Đã dừng')
  root.after(250,update)
 update();root.mainloop()
if __name__=='__main__':main()
