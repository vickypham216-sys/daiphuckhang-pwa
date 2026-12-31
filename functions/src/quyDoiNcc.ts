// Không dùng giá, số lượng hay thông tin khách hàng làm khóa.
const clean = (s:string) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ')
export function qdKey(ncc:string,r:string[]){
 const [name,unit,,,code='']=r
 const u=clean(unit).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
 if(!ncc||!u||(!clean(code)&&!clean(name))) return ''
 return JSON.stringify([ncc,clean(code)?'code':'name',clean(code)||clean(name),u])
}
export function qdPlan(ncc:string,raw:string[][],input:unknown,items:{SanPhamId:string,SoLuong:number}[]){
 if(!Array.isArray(input)||input.length!==raw.length||!raw.length)throw Error('Thiếu dòng quy đổi')
 const sums=new Map<string,number>()
 const plans=new Map<string,{id:string,prev:string,row:string[]}>()
 for(const [i,r] of raw.entries()){
  const {id,prev,qty}=input[i]??{}
  if(typeof id!=='string'||typeof prev!=='string'||!Number.isSafeInteger(qty)||qty<1)throw Error('Dòng quy đổi không hợp lệ')
  sums.set(id,(sums.get(id)??0)+qty)
  const key=qdKey(ncc,r)
  if(!key)continue
  const old=plans.get(key)
  if(old&&(old.id!==id||old.prev!==prev))throw Error('Cùng một tên hoặc mã và đơn vị đang ghép với hai sản phẩm. Kiểm tra lại hoặc bỏ chọn ghi nhớ.')
  plans.set(key,{id,prev,row:r})
 }
 if(sums.size!==items.length||items.some(x=>sums.get(x.SanPhamId)!==x.SoLuong))throw Error('Số lượng quy đổi không khớp phiếu.')
 return plans
}
