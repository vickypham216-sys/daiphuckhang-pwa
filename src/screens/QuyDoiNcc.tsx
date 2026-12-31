import {useState} from 'react'
import {goi,loiMayChu} from '../lib/goiMayChu'
type Link={id:string,supplier:string,name:string,code:string,unit:string,title:string,version:string,admin:boolean}
export function QuyDoiNcc(){
 const [data,set]=useState<Link[]>([])
 const [msg,notify]=useState('')
 const [busy,wait]=useState(false)
 const [q,filter]=useState('')
 async function load(x?:Link){
  if(busy||x&&!confirm('Gỡ quy đổi '+x.name+' của '+x.supplier+'? Phiếu đã nhập và danh mục giữ nguyên.'))return
  wait(true);notify('')
  try{
   if(x)await goi('quyDoiNhapNcc',{action:'forget',id:x.id,version:x.version})
   const a=await goi<Link[]>('quyDoiNhapNcc',{action:'list'})
   set(a);notify(a.length?'':'Chưa có quy đổi. App học khi bạn xác nhận nhập phiếu Zalo.')
  }catch(e){notify(loiMayChu(e))}finally{wait(false)}
 }
 return <details onToggle={e=>{if(e.currentTarget.open)void load()}} style={{padding:'12px 0'}}>
 <summary style={{cursor:'pointer',fontWeight:600}}>Quy đổi sản phẩm nhà cung cấp</summary>
 <input placeholder="Tìm nhà cung cấp, mã hoặc tên hàng" value={q} onChange={e=>filter(e.target.value)}/>
 <button disabled={busy} onClick={()=>load()}>Tải lại</button>
 <p>{busy?'Đang tải…':msg}</p>
 {data.filter(x=>[x.supplier,x.name,x.title,x.code].join(' ').toLowerCase().includes(q.trim().toLowerCase())).map(x=><div key={x.id} style={{padding:8,borderBottom:'1px solid #ddd'}}>
 <strong>{x.supplier}</strong> · {x.code} {x.name} ({x.unit}) → {x.title} {x.admin&&<button disabled={busy} onClick={()=>load(x)}>Gỡ quy đổi</button>}
 </div>)}</details>
}
