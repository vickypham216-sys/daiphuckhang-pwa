import json,re,urllib.request as http,urllib.error as err,urllib.parse as url
class NoRedirect(http.HTTPRedirectHandler):
 def redirect_request(self,*a):return None
opener=http.build_opener(http.ProxyHandler({}),NoRedirect())
class Halt(Exception):pass
def api(token,method):
 req=http.Request('https://bot-api.zaloplatforms.com/bot'+url.quote(token,safe=':._-')+'/'+method,data=b'{"timeout":"15"}' if method=='getUpdates' else b'{}',headers={'Content-Type':'application/json'})
 try:
  with opener.open(req,timeout=26) as res:obj=json.loads(res.read(1000000))
 except err.HTTPError as ex:
  if ex.code==404 and method=='getWebhookInfo':return None
  if ex.code==408 and method=='getUpdates':return None
  if ex.code==404:raise Halt('Không tìm thấy API '+method+' (404).')
  if ex.code in (401,403):raise Halt('Không xác thực được Bot. Kiểm tra Bot Token.')
  if ex.code==409:raise Halt('Xung đột kết nối. Kiểm tra webhook hoặc chương trình khác.')
  if ex.code==429:raise Halt('Zalo giới hạn yêu cầu. Đợi một lúc rồi kết nối lại.')
  obj=json.loads(ex.read(10000))
 code=str(obj.get('error_code') or 0)
 if method=='getWebhookInfo' and code=='404':return None
 if method=='getUpdates' and code=='408':return None
 if obj.get('ok') is False or code!='0':
  if method=='getUpdates' and re.search(r'timeout|timed out|no updates',str(obj),re.I):return None
  raise Halt('Zalo từ chối '+method+' • mã '+str(obj.get('error_code','?'))[:8]+'. Kiểm tra Token và webhook.')
 return obj.get('result')
def download(link):
 if isinstance(link,list):link=next((x for x in link if isinstance(x,str)),None)
 if not isinstance(link,str):raise Halt('Zalo gửi cấu trúc ảnh chưa hỗ trợ.')
 for hop in range(5):
  u=url.urlsplit(link)
  host=(u.hostname or '').lower()
  if u.scheme!='https' or u.username is not None or u.port not in (None,443) or not (re.fullmatch(r'photo-[a-z0-9]+(?:-[a-z0-9]+){0,4}\.zdn\.vn',host) or host.endswith(('.zalo.me','.zadn.vn','.zaloapp.com','.zalo.vn','.zaloplatforms.com','.zalo.cloud','.zcdn.me','.zaloapp.vn'))):
   raise Halt('Nguồn ảnh chưa được phép: '+(host[:70] if re.fullmatch('[a-z0-9.-]+',host) else 'không rõ'))
  try:
   req=http.Request(link,headers={'User-Agent':'Mozilla/5.0','Accept':'image/*'})
   with opener.open(req,timeout=25) as f:raw=f.read(24000001)
  except err.HTTPError as ex:
   if ex.code in (301,302,303,307,308) and ex.headers.get('Location'):
    link=url.urljoin(link,ex.headers['Location']);continue
   raise Halt('Tải ảnh từ '+host+' lỗi HTTP '+str(ex.code)+'. Gửi lại ảnh mới.')
  except OSError:raise Halt('Không kết nối được máy chủ ảnh '+host)
  if not raw or len(raw)>24000000:raise Halt('Ảnh trống hoặc vượt 24 MB.')
  return raw
 raise Halt('Máy chủ ảnh chuyển hướng quá nhiều lần.')
