import {useState} from 'react'
import {goi,loiMayChu} from '../lib/goiMayChu'
import {calcTH,supplierTH,matchTH,numTH,type RefTH} from './tuDienTH'

const money=(n:number)=>Number.isFinite(n)?n.toLocaleString('vi-VN')+' đ':'—'
const yellow={background:'#fff1b8',color:'#483300',border:'1px solid #d6a322',padding:8,maxWidth:'100%',minWidth:0}
export function TuDienTH({d,products,suppliers,stock,back,done}:{
 d:{id:string,meta:string[],lines:string[][],image:string},products:RefTH[],suppliers:RefTH[],stock:number,back:()=>void,done:(s:string)=>void
}){
 const [supplier,setSupplier]=useState(()=>supplierTH(d.meta[0],suppliers,d.lines.map(r=>r[0])))
 const [meta,setMeta]=useState(()=>[...d.meta])
 const [rows,setRows]=useState(()=>d.lines.map(([raw,unit,buy,gift])=>({raw,unit,buy,gift,id:matchTH(raw,products,unit)})))
 const [amounts,setAmounts]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [checked,check]=useState(false)
 const [date,setDate]=useState(()=>/^\d{2}\/\d{2}\/\d{4}$/.test(d.meta[1])?d.meta[1].split('/').reverse().join('-'):'')
 const [, ,invoice,v,net,tax,gross]=meta
 const total=numTH(gross),returns=numTH(v)
 const {lines,err,paid}=calcTH(rows,products,amounts,total,returns)
 const issue=!suppliers.some(x=>x.id===supplier)||!invoice.trim()||invoice.length>80||!date||isNaN(Date.parse(date))?'Chọn nhà cung cấp, kiểm tra số phiếu và ngày.':
   numTH(net)+numTH(tax)!==total||!Number.isSafeInteger(total)?'Tiền hàng + thuế phải bằng tổng thanh toán. Điền 0 nếu không có thuế.':
   returns>stock?'Số vỏ trả vượt tồn vỏ rỗng.':err
 function field(i:number,label:string){
  return <label>{label}<input style={yellow} value={meta[i]} inputMode={i===2?'text':'numeric'} onChange={e=>setMeta(meta.map((s,j)=>j===i?e.target.value:s))}/></label>
 }
 async function submit(){
  if(busy||issue||!checked)return
  setBusy(true)
  try{
   const Dong=lines.map(x=>({SanPhamId:x.id,Ten:String(x.p!.Ten),DonVi:String(x.p!.DonVi??''),CoVo:x.p!.CoVo===true,SoLuong:x.qty,DonGia:x.price,VoTra:x.vo}))
   await goi('nhapHang',{NylId:d.id,SoPhieuNyl:invoice.trim(),NCCId:supplier,Ngay:date,Dong,TongNyl:total,
    GhiChu:['Zalo '+invoice.trim(),'Tiền hàng '+net,'Thuế '+tax,...lines.map(x=>String(x.p!.Ten)+' mua '+x.buy+' tặng '+x.gift)].join(' · ').slice(0,300)})
   done('Đã nhập kho phiếu '+invoice+' · '+money(total))
  }catch(e){setError(loiMayChu(e));setBusy(false)}
 }
 return <section className="the the-rong">
 <h2>Đối chiếu phiếu Zalo · Tân Hòa</h2>
 <p>Kiểm tra ô vàng với ảnh gốc. Đối chiếu số lượng, tiền và vỏ trả trước khi xác nhận. Nhập số tiền bằng đồng, không dùng dấu phân cách.</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,380px),1fr))',gap:18}}>
 <div><img style={{width:'100%'}} src={'data:image/jpeg;base64,'+d.image} alt="Phiếu gốc"/></div>
 <fieldset disabled={busy} style={{border:0,minWidth:0,display:'grid',gap:10}} onChange={()=>{check(false);setError('')}}>
 <label>Nhà cung cấp · {meta[0]}<select style={yellow} value={supplier} onChange={e=>setSupplier(e.target.value)}><option value="">Chọn nhà cung cấp</option>{suppliers.map(x=><option key={x.id} value={x.id}>{String(x.Ten)}</option>)}</select></label>
 {field(2,'Số phiếu NCC')}<label>Ngày nhập<input type="date" style={yellow} value={date} onChange={e=>setDate(e.target.value)}/></label>
 {rows.map((r,i)=><div key={i} style={{borderTop:'1px solid #ccc',paddingTop:8}}>
 <label>{r.raw||'Chưa rõ sản phẩm'} · {r.unit}<select style={r.id && matchTH(r.raw,products,r.unit)===r.id?{...yellow,background:"white",border:"1px solid #aac5cc"}:yellow} value={r.id} onChange={e=>setRows(rows.map((x,j)=>i===j?{...x,id:e.target.value}:x))}><option value="">Chọn đúng sản phẩm</option>{products.map(x=><option key={x.id} value={x.id}>{String(x.Ten)} · {String(x.DonVi??'')}</option>)}</select></label>
 <div style={{display:'flex',gap:8}}>{(['buy','gift'] as const).map(k=><label key={k}>{k==='buy'?'Mua':'Tặng'}<input inputMode="numeric" style={yellow} value={r[k]} onChange={e=>setRows(rows.map((x,j)=>i===j?{...x,[k]:e.target.value}:x))}/></label>)}</div>
 </div>)}
 {field(3,'Vỏ trả NCC · ghi 0 nếu không trả')}{field(4,'Tiền hàng')}{field(5,'Thuế GTGT')}{field(6,'Tổng thanh toán')}
 {lines.map(x=>x.p&&<div key={x.id}>{paid>1&&x.buy>0&&<label>Thành tiền gồm thuế · {String(x.p.Ten)}<input style={yellow} inputMode="numeric" value={amounts[x.id]??''} onChange={e=>setAmounts({...amounts,[x.id]:e.target.value})}/></label>}
 <strong>{String(x.p.Ten)} · {Number.isSafeInteger(x.qty)?x.qty:'?'} {String(x.p.DonVi??'')}</strong> · Giá vốn bình quân {money(x.price)} · Trả {Number.isFinite(x.vo)?x.vo:'?'} vỏ</div>)}
 <b>Ghi nợ nhà cung cấp {money(total)} · Không trừ tiền quỹ</b>
 {issue&&<p role="alert">{issue}</p>}
 </fieldset></div>
 <label><input type="checkbox" disabled={busy||!!issue} checked={checked} onChange={e=>check(e.target.checked)}/> Đã đối chiếu ô vàng, hàng tặng, vỏ trả và công nợ với phiếu gốc</label>
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy||!!issue||!checked} onClick={submit}>{busy?'Đang lưu…':'Xác nhận nhập kho'}</button>
 <button className="nut-vien" disabled={busy} onClick={back}>Quay lại nhập thủ công</button>
 </section>
}
