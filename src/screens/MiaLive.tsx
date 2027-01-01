import {useState} from 'react'
import {goi,loiMayChu} from '../lib/goiMayChu'
import {useQuyen} from '../lib/quyen'
type Customer={id:string;TenKhach:string;NoTien:number}
import {useNoKhach} from '../lib/noKhach'
type Row={invoice?:string;ma?:string;limit?:number;id:string;customer:string;bank:string;date:string;amount:string;ref:string;blocked:boolean;kh:string;image?:string;checked:boolean;created:number}
const norm=(s:string)=>s.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D').replace(/\s+/g,' ')
const code=(s:string)=>norm(s).replace(/[\s-]/g,'')
const fmt=(n:number)=>n.toLocaleString('vi-VN')+'đ'
const call=<T,>(action:string,data={})=>goi<T>('soMia',{action,...data})
const banks=['BIDV','ACB','TECHCOMBANK','VIETCOMBANK','VIETINBANK','OCB']
function Invoice({r,change}:{r:Row;change:(v:Partial<Row>)=>void}){
 const {pb}=useNoKhach(r.kh)
 const list=pb?.hoaDon.filter(h=>h.id&&h.conNo>0&&!h.choChot)??[]
 return <label>Hóa đơn<select value={r.invoice||''} onChange={e=>{
 const h=list.find(x=>x.id===e.target.value)
 change({invoice:h?.id,ma:h?.ma,limit:h?.conNo})
 }}><option value="">Tự phân bổ</option>{list.map(h=><option key={h.id} value={h.id}>{h.ma} · {fmt(h.conNo)}</option>)}</select></label>
}
export default function MiaLive({customers}:{customers:Customer[]}){
 const [rows,set]=useState<Row[]>([]),[busy,lock]=useState(false),[message,say]=useState(''),[key,show]=useState('')
 const {laAdmin}=useQuyen()
 const debt=(r:Row)=>customers.find(c=>c.id===r.kh)?.NoTien??0
 const selected=rows.filter(r=>r.checked)
 const total=selected.reduce((s,r)=>s+Number(r.amount),0)
 function issue(r:Row){
  if(r.blocked)return 'Ảnh có dấu hiệu giao dịch lỗi hoặc đang xử lý. Không thể duyệt.'
  if(!r.image)return 'Mở ảnh để đối chiếu'
  if(!r.kh||!debt(r))return 'Chọn khách còn nợ'
  if(!/^[1-9]\d{0,11}$/.test(r.amount)||Number(r.amount)>debt(r))return 'Số tiền không hợp lệ hoặc vượt nợ'
  if(!/^[A-Z0-9]{2,30}$/.test(code(r.bank))||(!/^[A-Z0-9]{6,45}$/.test(code(r.ref))&&!(code(r.bank)==='ACB'&&/^\d{4}$/.test(r.ref.trim())))||!/^\d{4}-\d\d-\d\d$/.test(r.date)||r.date>new Date(Date.now()+25200000).toISOString().slice(0,10))return 'Kiểm tra ngân hàng, mã và ngày nhận'
  if(rows.some(x=>x.id!==r.id&&code(x.bank)===code(r.bank)&&code(x.ref)===code(r.ref)&&(code(r.ref).length!==4||x.date===r.date)))return 'Trùng mã trong danh sách'
  return ''
 }
 const patch=(r:Row,v:Partial<Row>)=>set(old=>old.map(x=>x.id===r.id?{...x,checked:false,...v}:x))
 async function run(f:()=>Promise<void>){
  if(busy)return
  lock(true);say('')
  try{await f()}catch(e){say(loiMayChu(e)+' · Tải lại trước khi thử lại.')}finally{lock(false)}
 }
 function load(){void run(async()=>{
  const list=await call<Row[]>('list')
  set(old=>list.sort((a,b)=>a.created-b.created).map(r=>{
   const matches=customers.filter(c=>norm(c.TenKhach)===norm(r.customer))
   return old.find(o=>o.id===r.id)??{...r,kh:matches.length===1?matches[0].id:'',amount:String(r.amount||''),checked:false}
  }))
  say(list.length+' nháp đang hiển thị (tối đa 50).')
 })}
 function config(action:string){
  if(!confirm('Mã gửi Mia cũ sẽ mất hiệu lực. '+(action==='off'?'Ngắt bot?':'Cấp mã gửi nháp mới?')))return
  void run(async()=>{show((await call<{key:string}>(action)).key);say(action==='off'?'Đã ngắt Mia':'Chép mã một lần vào bot Mia trên máy tin cậy.')})
 }
 function approve(){
  if(selected.length>8||!selected.length||selected.some(issue))return say('Chọn 1–8 phiếu hợp lệ.')
  if(selected.some(r=>r.invoice&&selected.filter(t=>t.invoice===r.invoice).reduce((s,t)=>s+Number(t.amount),0)>(r.limit||0)))return say('Tổng thu vượt nợ hóa đơn')
  if(selected.some(r=>selected.filter(t=>t.kh===r.kh).reduce((s,t)=>s+Number(t.amount),0)>debt(r)))return say('Tổng thu vượt công nợ. Kiểm tra lại.')
  if(!confirm('Ghi sổ thật và trừ công nợ '+fmt(total)+'?\n'+selected.map(r=>customers.find(c=>c.id===r.kh)?.TenKhach+' · '+fmt(+r.amount)+' · '+r.bank+' '+r.ref+' '+(r.ma||'')).join('\n')+'\nĐã đối chiếu tiền vào và kiểm tra chưa thu ở kênh khác?'))return
  void run(async()=>{
   const result=await call<{count:number}>('approve',{rows:selected.map(r=>({id:r.id,...(r.invoice?{invoice:r.invoice,ma:r.ma}:{}),kh:r.kh,bank:code(r.bank),ref:code(r.ref),amount:+r.amount,date:r.date,checked:true}))})
   set(rows.filter(r=>!r.checked));say('Đã thu '+result.count+' phiếu · '+fmt(total))
  })
 }
 return <details className="the" style={{padding:12,marginBottom:12}} onToggle={e=>{if(e.currentTarget.open)load();else show('')}}>
 <summary style={{cursor:'pointer',fontWeight:700}}>Thanh toán Mia · Nháp chuyển khoản</summary>
 <p>Đối chiếu báo có trên tài khoản nhận và sổ thu trước khi duyệt. Ảnh không xác nhận tiền đã về.</p>
 <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
 <button onClick={load}>Tải lại</button> {laAdmin&&<><button className="nut-vien" onClick={()=>config('rotate')}>Cấp mã gửi Mia</button> <button className="nut-vien" onClick={()=>config('off')}>Ngắt bot</button></>}
 {key&&<p><input readOnly value={key} onFocus={e=>e.target.select()}/><button onClick={()=>navigator.clipboard.writeText(key).then(()=>show('')).catch(()=>say('Chọn mã rồi nhấn Ctrl+C'))}>Sao chép và ẩn</button></p>}
 <datalist id="miaBanks">{banks.map(b=><option key={b}>{b}</option>)}</datalist>
 {rows.map(r=><article key={r.id} style={{padding:'14px 0',borderTop:'1px solid #ddd'}}>
 <strong>{r.customer||'Chưa có tên'} · {fmt(Number(r.amount)||0)}</strong> <button onClick={()=>void run(async()=>patch(r,await call<{image:string}>('view',{id:r.id})))}>Xem ảnh</button> <button className="nut-vien" onClick={()=>{if(confirm('Xóa nháp và ảnh này? Công nợ giữ nguyên.'))void run(async()=>{await call('remove',{id:r.id});set(rows.filter(x=>x.id!==r.id))})}}>Xóa nháp</button>
 {r.image&&<div style={{display:'flex',flexWrap:'wrap',gap:14}}>
 <img alt="Ảnh chuyển khoản" src={'data:image/jpeg;base64,'+r.image} style={{width:'min(100%,420px)',objectFit:'contain'}}/>
 <div style={{flex:'1 1 240px',minWidth:0}}>
 <label>Khách hàng<select style={{width:'100%',background:'#fff0ad'}} value={r.kh} onChange={e=>patch(r,{kh:e.target.value,invoice:undefined,ma:undefined,limit:undefined})}><option value="">Chọn khách</option>{customers.map(c=><option key={c.id} value={c.id}>{c.TenKhach} · {c.id} · {fmt(c.NoTien)}</option>)}</select></label>
 {(['bank','amount','ref','date'] as const).map((p,i)=><label key={p} style={{display:'block',marginTop:8}}>{['Ngân hàng nhận (mã viết tắt)','Số tiền (đ)','Mã giao dịch báo có','Ngày nhận'][i]}<input type={p==='date'?'date':'text'} list={p==='bank'?'miaBanks':undefined} style={{display:'block',width:'100%',background:'#fff0ad'}} value={r[p]} onChange={e=>patch(r,{[p]:e.target.value})}/></label>)}
 {r.kh&&<Invoice key={r.kh} r={r} change={v=>patch(r,v)}/>}
 <p>{issue(r)||'Còn nợ sau phiếu này: '+fmt(debt(r)-Number(r.amount))}</p>
 <label><input type="checkbox" disabled={!!issue(r)} checked={r.checked} onChange={e=>patch(r,{checked:e.target.checked})}/> Đã kiểm tra báo có, đúng khách và chưa thu</label></div></div>}
 </article>)}
 <button disabled={!selected.length||selected.length>8} onClick={approve}>Xác nhận thu {selected.length} phiếu · {fmt(total)}</button>
 </fieldset><p role="status">{busy?'Đang xử lý…':message}</p></details>
}
