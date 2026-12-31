import {useState,useRef} from 'react'
type K={id:string;TenKhach:string;NoTien:number}
type D={id:string;image:string;customer:string;bank:string;amount:string;ref:string;date:string;blocked:boolean;kh:string;ok:boolean}
const norm=(v:string)=>v.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D').replace(/\s+/g,' ').trim()
const money=(v:number)=>v.toLocaleString('vi-VN')+' đ'
const key=(d:D)=>norm(d.bank)+':'+norm(d.ref).replace(/[- ]/g,'')
export default function Mia({customers}:{customers:K[]}){
 const [rows,set]=useState<D[]>([]),[msg,say]=useState(''),[used,mark]=useState<string[]>([]),[paid,pay]=useState<Record<string,number>>({})
 const [open,toggle]=useState(true)
 const dir=useRef<any>(null)
 const debt=(id:string)=>(customers.find(k=>k.id===id)?.NoTien||0)-(paid[id]||0)
 const issue=(d:D)=>d.blocked?'Giao dịch có dấu hiệu thất bại hoặc đang xử lý':!d.kh?'Chọn khách':!/^\d{1,12}$/.test(d.amount)||+d.amount<=0?'Kiểm tra tiền':!d.bank.trim()||!/^([A-Z0-9-]{6,45})$/.test(norm(d.ref))||!d.date||isNaN(Date.parse(d.date))||new Date(d.date).toISOString().slice(0,10)!==d.date||d.date>new Date(Date.now()+25200000).toISOString().slice(0,10)?'Kiểm tra ngân hàng, ngày và mã giao dịch':used.includes(key(d))||used.includes(d.id)||rows.some(x=>x.id!==d.id&&key(x)===key(d))?'Trùng giao dịch':+d.amount>debt(d.kh)?'Vượt nợ còn lại':''
 async function load(files:File[]){
  const list:D[]=[];let errors=0
  for(const f of files.filter(f=>f.name.endsWith('.mia'))){
   try{
    if(f.size>8000000)throw Error()
    const x=JSON.parse(await f.text())
    if(!/^[a-f0-9]{64}$/.test(x.id)||typeof x.image!=='string'||!/^\/9j\/[a-zA-Z0-9+/=]+$/.test(x.image)||typeof x.blocked!=='boolean')throw Error()
    const raw=Uint8Array.from(atob(x.image),c=>c.charCodeAt(0))
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('')
    if(hash!==x.id)throw Error()
    const matches=customers.filter(k=>norm(k.TenKhach)===norm(x.customer))
    if(!['customer','bank','ref','date'].every(p=>typeof x[p]==='string'&&x[p].length<=100))throw Error()
    list.push({...x,amount:String(x.amount||''),kh:matches.length===1?matches[0].id:'',ok:false})
   }catch{errors++}
  }
  set(old=>{const ids=new Set([...old.map(d=>d.id),...used]);return [...old,...list.filter(d=>!ids.has(d.id)&&ids.add(d.id))]})
  say('Đã quét '+list.length+' tệp, bỏ qua ảnh trùng. Tệp lỗi: '+errors)
 }
 async function folder(){
  try{
   dir.current??=await (window as any).showDirectoryPicker()
   const files:File[]=[]
   for await(const f of dir.current.values())if(f.kind==='file'&&f.name.endsWith('.mia'))files.push(await f.getFile())
   await load(files)
  }catch{dir.current=null;say('Chọn các tệp .mia bên dưới để nhập thủ công.')}
 }
 function change(d:D,v:Partial<D>){set(old=>old.map(x=>x.id===d.id?{...x,ok:false,...v}:x))}
 const chosen=rows.filter(d=>d.ok)
 const total=chosen.reduce((s,d)=>s+Number(d.amount),0)
 function approve(){
  const next={...paid}
  for(const d of chosen){
   if(issue(d))return say(issue(d))
   next[d.kh]=(next[d.kh]||0)+Number(d.amount)
   if(next[d.kh]>customers.find(k=>k.id===d.kh)!.NoTien)return say('Tổng thu vượt nợ của khách. Chưa duyệt phiếu nào.')
  }
  if(!chosen.length||!confirm('Mô phỏng trừ '+money(total)+' cho '+chosen.length+' phiếu đã đối chiếu?'))return
  pay(next);mark([...used,...chosen.flatMap(d=>[key(d),d.id])]);set(rows.filter(d=>!d.ok))
  say('Đã duyệt thử '+chosen.length+' phiếu. Không ghi sổ thật.')
 }
 return <section style={{background:'white',padding:18,borderRadius:14,marginBottom:16,color:'#14334b'}}>
 <button onClick={()=>toggle(!open)}>Mia · Nháp chuyển khoản ({rows.length}) {open?'▴':'▾'}</button>
 {open&&<><p><b>THỬ NGHIỆM</b> · Chỉ mô phỏng trong phiên này. Tải lại trang sẽ đặt lại kết quả. Ảnh chuyển tiền chưa chứng minh tiền đã vào tài khoản.</p>
 <button onClick={folder}>Chọn / quét lại thư mục nháp</button> <input type="file" multiple accept=".mia" onChange={e=>{void load(Array.from(e.target.files||[]));e.target.value=''}}/>
 <p role="status">{msg}</p>
 {rows.map(d=><article key={d.id} style={{borderTop:'1px solid #cfdde5',padding:'16px 0',display:'flex',flexWrap:'wrap',gap:20}}>
 <img alt="Chứng từ" src={'data:image/jpeg;base64,'+d.image} style={{width:'min(100%,430px)',objectFit:'contain',maxHeight:600}}/>
 <div style={{flex:'1 1 260px'}}><b>Chú thích · {d.customer||'Thiếu tên khách'}</b>
 <p>Khách hàng <select style={{background:d.kh?'white':'#fff0ad',maxWidth:'100%'}} value={d.kh} onChange={e=>change(d,{kh:e.target.value})}><option value="">Chọn khách còn nợ</option>{customers.map(k=><option key={k.id} value={k.id}>{k.TenKhach} · {k.id} · {money(debt(k.id))}</option>)}</select></p>
 {(['bank','amount','ref','date'] as const).map((p,i)=><label key={p} style={{display:'block',marginBottom:9}}>{['Ngân hàng','Số tiền (đ)','Mã giao dịch ngân hàng','Ngày nhận'][i]}<input type={p==='date'?'date':'text'} value={d[p]} onChange={e=>change(d,{[p]:e.target.value})} style={{display:'block',background:'#fff0ad',width:'95%',padding:7}}/></label>)}
 <p>{issue(d)||'Dự kiến còn nợ sau phiếu này: '+money(debt(d.kh)-Number(d.amount))}</p>
 <label><input type="checkbox" checked={d.ok} disabled={!!issue(d)} onChange={e=>change(d,{ok:e.target.checked})}/> Đã đối chiếu báo có, đúng người nhận, khách và mã</label>
 <p><button onClick={()=>set(rows.filter(x=>x.id!==d.id))}>Bỏ khỏi danh sách xem thử</button></p></div></article>)}
 <button disabled={!chosen.length} onClick={approve}>Duyệt thử {chosen.length} phiếu · {money(total)}</button>
 {customers.filter(k=>paid[k.id]).map(k=><p key={k.id}>{k.TenKhach} · Đã thu thử {money(paid[k.id])} · Còn nợ {money(debt(k.id))}</p>)}</>}
 </section>
}
