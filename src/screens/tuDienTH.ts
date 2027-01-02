export type RefTH={id:string,Ten?:unknown,DonVi?:unknown,CoVo?:unknown}
export type RowTH={id:string,buy:string,gift:string,raw:string,unit:string}
const norm=(s:unknown)=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]/g,'')
export function matchTH(name:string,list:RefTH[],unit=''){
 const n=norm(name)
 if(!n)return ''
 const hits=list.filter(s=>(norm(s.Ten)===n||!!unit&&!!productTH(n)&&productTH(s.Ten)===productTH(n))&&(!unit||norm(s.DonVi)===norm(unit)))
 return hits.length===1?hits[0].id:''
}
export function numTH(s:string){
 return /^\d+$/.test(s)&&Number.isSafeInteger(+s)?+s:NaN
}
export function giaNhapTH(buy:number, gross:number, net?:number){
 if(buy===0)return 'Hàng tặng · 0 đ'
 if(!Number.isSafeInteger(buy)||buy<1||!Number.isSafeInteger(gross)||gross<=0)return 'Chưa đủ dữ liệu tính giá nhập'
 const fmt=(sum:number)=>(sum/buy).toLocaleString('vi-VN',{maximumFractionDigits:4})+' đ'
 const before=net!==undefined&&Number.isSafeInteger(net)&&net>0&&net<=gross?'Trước thuế '+fmt(net)+' · ':''
 return 'Giá nhập mỗi đơn vị mua · '+before+'Gồm thuế '+fmt(gross)
}
export function giaDongTH(lines:string[][],meta:string[],index:number){
 const buy=numTH(lines[index][2])
 if(buy===0)return giaNhapTH(0,0)
 if(lines.some((l,i)=>i!==index&&numTH(l[2])!==0))return 'Giá nhập · Điền thành tiền theo sản phẩm ở bước tự động điền'
 return giaNhapTH(buy,numTH(meta[6]),numTH(meta[4]))
}
export function calcTH(rows:RowTH[],products:RefTH[],amounts:Record<string,string>,total:number,returns:number){
 const ids=[...new Set(rows.map(r=>r.id))]
 const parts=ids.map(id=>{
  const p=products.find(x=>x.id===id)
  const group=rows.filter(r=>r.id===id)
  const buy=group.reduce((n,r)=>n+numTH(r.buy),0)
  const gift=group.reduce((n,r)=>n+numTH(r.gift),0)
  return {p,id,buy,gift,qty:buy+gift}
 })
 const paid=parts.filter(x=>x.buy>0)
 const ret=parts.find(x=>x.p?.CoVo===true)
 const lines=parts.map(x=>{
  const amount=x.buy===0?0:paid.length===1?total:numTH(amounts[x.id]??'')
  return {...x,amount,price:amount/x.qty,vo:x===ret?returns:0}
 })
 let err=''
 if(!rows.length||rows.some(r=>!r.id||!(numTH(r.buy)+numTH(r.gift)>0))||parts.some(x=>!x.p||!Number.isSafeInteger(x.qty)))err='Kiểm tra từng sản phẩm, số mua và số tặng. Điền 0 nếu không có.'
 else if(!Number.isSafeInteger(returns)||(!ret&&returns!==0))err='Kiểm tra số vỏ trả và loại bình có vỏ.'
 else if(lines.some(x=>!Number.isSafeInteger(x.amount)||(x.buy>0&&x.amount<=0))||lines.reduce((n,x)=>n+x.amount,0)!==total)err='Tổng tiền từng sản phẩm gồm thuế phải khớp số phải trả.'
 else if(lines.some(x=>x.qty*x.price!==x.amount))err='Đơn giá nhân số lượng không khớp thành tiền.'
 return {lines,err,paid:paid.length}
}


const productTH=(v:unknown)=>norm(v).replace(/^nuocuong/,'')
export function supplierTH(name:string,list:RefTH[],names:string[]){
 const exact=matchTH(name,list)
 if(exact)return exact
 if(norm(name)==='congtycpthucphamantoanlongquan' && names.length && names.every(n=>productTH(n).startsWith('bidrico'))){
  return matchTH('Công ty TNHH ATTP Long Quân ( Bidrico)',list)
 }
 return ''
}
