import {useEffect,useState} from 'react'
import {goi,loiMayChu} from '../lib/goiMayChu'
import {calcTH,supplierTH,matchTH,numTH,type RefTH} from './tuDienTH'

const money=(n:number)=>Number.isFinite(n)?n.toLocaleString('vi-VN')+' đ':'—'
const yellow={background:'#fff1b8',color:'#483300',border:'1px solid #d6a322',padding:8,maxWidth:'100%',minWidth:0}
export function TuDienTH({d,products,suppliers,stock,back,done,remove,removing}:{
 d:{id:string,meta:string[],lines:string[][],image:string},products:RefTH[],suppliers:RefTH[],stock:number,remove:()=>void,removing:boolean,back:()=>void,done:(s:string)=>void
}){
 const [supplier,setSupplier]=useState(()=>supplierTH(d.meta[0],suppliers,d.lines.map(r=>r[0])))
 const [meta,setMeta]=useState(()=>[...d.meta])
 type MapTH={product:string,version:string,valid:boolean}
 const [learn,remember]=useState(true)
 const [links,setLinks]=useState<MapTH[]>([])
 const [loading,wait]=useState(false)
 const [problem,warn]=useState('')
 const [retry,reload]=useState(0)
 const [chosen,choose]=useState<Record<number,string>>({})
 const [base,setRows]=useState(()=>d.lines.map(([raw,unit,buy,gift])=>({raw,unit,buy,gift,priceInput:""})))
 useEffect(()=>{
  let live=true
  setLinks([]);choose({});warn('');wait(!!supplier)
  if(supplier)goi<MapTH[]>('quyDoiNhapNcc',{id:d.id,ncc:supplier}).then(a=>{
   if(live)setLinks(a)
  }).catch(e=>{if(live)warn(loiMayChu(e))}).finally(()=>{if(live)wait(false)})
  return ()=>{live=false}
 },[supplier,d.id,retry])
 const rows=base.map((r,i)=>{
  const saved=links[i]?.product
  const id=chosen[i]??(saved?(products.some(p=>p.id===saved)?saved:''):matchTH(r.raw,products,r.unit))
  return {...r,id}
 })
 const changed=rows.some((r,i)=>links[i]?.product&&links[i].product!==r.id)
 const [amounts,setAmounts]=useState<Record<string,string>>({})
 const [saving,setBusy]=useState(false)
 const busy=saving||removing
 const [error,setError]=useState('')

 const [date,setDate]=useState(()=>/^\d{2}\/\d{2}\/\d{4}$/.test(d.meta[1])?d.meta[1].split('/').reverse().join('-'):'')
 const [, ,invoice,v,net,tax,gross]=meta
 const total=numTH(gross),returns=numTH(v)
 const {lines,err,paid}=calcTH(rows,products,amounts,total,returns)
 const issue=loading?'Đang tra quy đổi…':supplier&&links.length!==rows.length?'Chưa tải được quy đổi. Thử lại trước khi xác nhận.':!suppliers.some(x=>x.id===supplier)||!invoice.trim()||invoice.length>80||!date||isNaN(Date.parse(date))?'Chọn nhà cung cấp, kiểm tra số phiếu và ngày.':
   numTH(net)+numTH(tax)!==total||!Number.isSafeInteger(total)?'Tiền hàng + thuế phải bằng tổng thanh toán. Điền 0 nếu không có thuế.':
   err
 const validVo=Number.isSafeInteger(returns)&&returns>=0&&Number.isSafeInteger(stock)
 const over=validVo&&returns>0&&returns>stock
 const GiaNhapGoc=rows.map(r=>({SanPhamId:r.id,Mua:numTH(r.buy),Tang:numTH(r.gift),GiaNhap:numTH(r.buy)===0?0:numTH(r.priceInput)}))
 const sum=GiaNhapGoc.reduce((n,r)=>n+r.Mua*r.GiaNhap,0)
 const reason=issue||(GiaNhapGoc.some(r=>r.Mua>0&&!(r.GiaNhap>0))?'Nhập đơn giá trước thuế cho từng dòng mua.':sum!==numTH(net)?'Số mua × giá nhập là '+money(sum)+', chưa khớp tiền hàng '+money(numTH(net))+'. Vui lòng đối chiếu.':'')
 const ready=validVo&&!reason
 function field(i:number,label:string){
  return <label>{label}<input style={yellow} value={meta[i]} inputMode={i===2?'text':'numeric'} onChange={e=>setMeta(meta.map((s,j)=>j===i?e.target.value:s))}/></label>
 }
 async function submit(){
  if(busy||!ready)return
  if(!window.confirm(['Xác nhận nhập kho · '+invoice,'Đã đối chiếu với phiếu gốc?',...GiaNhapGoc.map((x,i)=>rows[i].raw+' · mua '+x.Mua+' × '+money(x.GiaNhap)+' · tặng '+x.Tang),'Thực trả '+returns+' vỏ · Tồn sau nhập: '+(stock-returns)+' vỏ','Ghi nợ nhà cung cấp '+money(total),'Bấm OK để ghi kho và công nợ.'].join('\n')))return
  setBusy(true)
  try{
   const Dong=lines.map(x=>({SanPhamId:x.id,Ten:String(x.p!.Ten),DonVi:String(x.p!.DonVi??''),CoVo:x.p!.CoVo===true,SoLuong:x.qty,DonGia:x.price,VoTra:x.vo}))
   await goi('nhapHang',{NylId:d.id,SoPhieuNyl:invoice.trim(),NCCId:supplier,Ngay:date,Dong,GiaNhapGoc,TienHangGoc:numTH(net),ThueGoc:numTH(tax),TongNyl:total,XacNhanVo:{tra:returns,ton:stock,vuot:over},
    ...(learn?{QuyDoi:rows.map((r,i)=>({id:r.id,prev:links[i].version,qty:numTH(r.buy)+numTH(r.gift)}))}:{}),
    GhiChu:['Zalo '+invoice.trim(),'Tiền hàng '+net,'Thuế '+tax,...lines.map(x=>String(x.p!.Ten)+' mua '+x.buy+' tặng '+x.gift)].join(' · ').slice(0,300)})
   done('Đã nhập kho phiếu '+invoice+' · '+money(total))
  }catch(e){setError(loiMayChu(e));setBusy(false)}
 }
 return <section className="the the-rong">
 <h2>Đối chiếu phiếu Zalo · Tân Hòa</h2>
 <button className="nut-vien" type="button" style={{color:"#a11"}} disabled={busy} onClick={remove}>{removing?'Đang xóa…':'Xóa nháp'}</button>
 <p>Kiểm tra ô vàng với ảnh gốc. Đối chiếu số lượng, tiền và vỏ trả trước khi xác nhận. Nhập số tiền bằng đồng, không dùng dấu phân cách.</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,380px),1fr))',gap:18}}>
 <div><img style={{width:'100%'}} src={'data:image/jpeg;base64,'+d.image} alt="Phiếu gốc"/></div>
 <fieldset disabled={busy} style={{border:0,minWidth:0,display:'grid',gap:10}} onChange={()=>setError('')}>
 <label>Nhà cung cấp · {meta[0]}<select style={yellow} value={supplier} onChange={e=>{setLinks([]);choose({});setAmounts({});setSupplier(e.target.value)}}><option value="">Chọn nhà cung cấp</option>{suppliers.map(x=><option key={x.id} value={x.id}>{String(x.Ten)}</option>)}</select></label>
 {loading&&<p>Đang tra quy đổi theo nhà cung cấp…</p>}
 {problem&&<p role="alert">{problem} <button type="button" onClick={()=>reload(retry+1)}>Thử lại</button></p>}
 <label><input type="checkbox" checked={learn} onChange={e=>remember(e.target.checked)}/> Ghi nhớ quy đổi cho nhà cung cấp này sau khi nhập thành công</label>
 {changed&&learn&&<p style={yellow}>Bạn đang thay quy đổi đã lưu. Lần sau app sẽ dùng sản phẩm vừa chọn.</p>}
 {field(2,'Số phiếu NCC')}<label>Ngày nhập<input type="date" style={yellow} value={date} onChange={e=>setDate(e.target.value)}/></label>
 {rows.map((r,i)=><div key={i} style={{borderTop:'1px solid #ccc',paddingTop:8}}>
 {links[i]?.product&&<small>{products.some(p=>p.id===links[i].product)?'Đã học · '+String(products.find(p=>p.id===links[i].product)?.Ten):'Hàng đã ngừng hoặc không còn trong danh mục. Chọn lại.'}</small>}
 {links[i]?.valid===false&&<small>Thiếu tên hoặc đơn vị nên không ghi nhớ dòng này.</small>}
 <label>{d.lines[i][4]||''} {r.raw||'Chưa rõ sản phẩm'} · {r.unit}<select style={r.id && (links[i]?.product||matchTH(r.raw,products,r.unit))===r.id?{...yellow,background:"white",border:"1px solid #aac5cc"}:yellow} disabled={loading} value={r.id} onChange={e=>{choose({...chosen,[i]:e.target.value});setAmounts({})}}><option value="">Chọn đúng sản phẩm</option>{products.map(x=><option key={x.id} value={x.id}>{String(x.Ten)} · {String(x.DonVi??'')}</option>)}</select></label>
 <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr) minmax(0,2fr)',gap:8}}>{(['buy','gift'] as const).map(k=><label key={k}>{k==='buy'?'Mua':'Tặng'}<input inputMode="numeric" style={yellow} value={r[k]} onChange={e=>setRows(base.map((x,j)=>i===j?{...x,[k]:e.target.value}:x))}/></label>)}
 <label style={{minWidth:0}}>Giá nhập (đ, trước thuế)<input style={{...yellow,width:'100%',boxSizing:'border-box'}} inputMode="numeric" placeholder="Nhập theo phiếu" readOnly={numTH(r.buy)===0} value={numTH(r.buy)===0?'0':r.priceInput} onChange={e=>{const val=e.target.value.trim();if(/^\d*$/.test(val)||/^\d{1,3}(\.\d{3})+$/.test(val))setRows(base.map((x,j)=>i===j?{...x,priceInput:val.replace(/\./g,'')}:x))}}/></label></div>
 <small>{numTH(r.buy)===0?'Hàng tặng · 0 đ':r.priceInput?'Thành tiền trước thuế '+money(numTH(r.buy)*numTH(r.priceInput)):'Nhập nguyên đơn giá trên phiếu, không chia cho hàng tặng.'}</small>
 </div>)}
 {field(3,'Vỏ trả NCC · ghi 0 nếu không trả')}{field(4,'Tiền hàng')}{field(5,'Thuế GTGT')}{field(6,'Tổng thanh toán')}
 {lines.map(x=>x.p&&<div key={x.id}>{paid>1&&x.buy>0&&<label>Thành tiền gồm thuế · {String(x.p.Ten)}<input style={yellow} inputMode="numeric" value={amounts[x.id]??''} onChange={e=>setAmounts({...amounts,[x.id]:e.target.value})}/></label>}
 <strong>{String(x.p.Ten)} · {Number.isSafeInteger(x.qty)?x.qty:'?'} {String(x.p.DonVi??'')}</strong> · Trị giá gồm thuế {money(x.amount)} · Trả {Number.isFinite(x.vo)?x.vo:'?'} vỏ</div>)}
 <b>Ghi nợ nhà cung cấp {money(total)} · Không trừ tiền quỹ</b>
 
 </fieldset></div>
 <div style={{padding:14,background:over?'#fff1cc':'#edf6ff',borderRadius:10}}>
 <strong>Kiểm đếm vỏ trả nhà cung cấp</strong>
 <p>Tồn vỏ rỗng: {stock} · Trả thực tế: {validVo?returns:'—'} · Tồn sau nhập: {validVo?stock-returns:'—'}</p>
 {over&&<strong role="status">Tồn vỏ sẽ âm {returns-stock} vỏ. Vẫn có thể nhập sau khi đối chiếu.</strong>}
 </div>
 {reason?<p role="alert" style={yellow}>{reason}</p>:<p>Kiểm tra lần cuối số vỏ và tiền hàng trong hộp xác nhận trước khi ghi kho.</p>}
 {error&&<p role="alert">{error}</p>}
 <button type="button" disabled={busy||!ready} onClick={submit}>{saving?'Đang lưu…':'Xác nhận nhập kho'}</button>
 <button className="nut-vien" disabled={busy} onClick={back}>Quay lại nhập thủ công</button>
 </section>
}
