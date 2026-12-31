import json,os,re,hashlib,base64,io,threading
from pathlib import Path
from PIL import Image
from zalo import opener,http
from keys import protect
home=Path(os.environ['LOCALAPPDATA'])/'DPK-Mia'
home.mkdir(exist_ok=True)
cfg=home/'mia-key.dpapi'
mutex=threading.Lock()
def save_key(value):
 with mutex:
  if value=='TAT':
   cfg.unlink(missing_ok=True)
   return
  if not re.fullmatch('[0-9a-f]{64}',value):raise ValueError()
  tmp=cfg.with_suffix('.tmp')
  tmp.write_bytes(protect(value.encode()))
  tmp.replace(cfg)
def send(path):
 with mutex:
  if not cfg.exists():return 'Chỉ lưu trên máy'
  key=protect(cfg.read_bytes(),True).decode()
  d=json.loads(path.read_text(encoding='utf8'))
  raw=base64.b64decode(d['image'])
  if len(raw)>580000:
   im=Image.open(io.BytesIO(raw))
   for size in (1500,1200,900,700):
    im.thumbnail((size,size));b=io.BytesIO();im.save(b,'JPEG',quality=82)
    raw=b.getvalue()
    if len(raw)<=580000:break
  d['id']=hashlib.sha256(raw).hexdigest()
  d['image']=base64.b64encode(raw).decode()
  data=json.dumps({'data':dict(d,key=key)}).encode()
  req=http.Request('https://asia-southeast1-daiphuckhang.cloudfunctions.net/nhanMia',data=data,headers={'Content-Type':'application/json'})
  with opener.open(req,timeout=30) as res:
   if json.loads(res.read(4096))['result']['id']!=d['id']:raise ValueError()
  return 'App đã nhận ảnh hoặc ảnh đã tồn tại'
