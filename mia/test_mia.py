from bot import *
from PIL import ImageDraw,ImageFont
import tempfile
assert parse('ACB\n1,000,000 VND\n2,000,000 VND','')['amount']==''
assert parse('BIDV\n1.500.000 VND\nMa GD: 987654321\n31/12/2026','@Mia KH: An')['customer']=='An'
assert parse('Giao dich that bai','')['blocked']
assert event({'message':{'chat':{'id':'x','chat_type':'GROUP'},'photo_url':'x'},'event_name':'message.image.received'},'y','') is None
assert event({'message':{'chat':{'id':'x','chat_type':'GROUP'},'text':'@Mia MIA-123'}},None,'MIA-123')==('pair','x')
dest=Path(__file__).parent/'samples'
dest.mkdir(exist_ok=True)
for bank,amount,ref,name in [('BIDV','1,250,000','123456789','An'),('ACB','500,000','987654321','Binh')]:
 im=Image.new('RGB',(920,640),'white')
 draw=ImageDraw.Draw(im)
 for i,t in enumerate(['MIA DEMO - TEST ONLY',bank,amount+' VND','Ma GD: '+ref,'31/12/2026','SAMPLE - NOT VALID']):
  draw.text((60,40+i*94),t,fill='#134671',font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',48))
 im.save(dest/(bank+'.png'))
 raw=(dest/(bank+'.png')).read_bytes()
 print(make(raw,'@Mia KH: '+name,dest).encode('ascii','ignore'))
 assert make(raw,name,dest).startswith('Đã có')
for f in dest.glob('*.mia'):
 d=json.loads(f.read_text())
 print({k:d[k] for k in ['customer','amount','ref','date','bank']})
