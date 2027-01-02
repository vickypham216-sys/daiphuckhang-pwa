import assert from "node:assert/strict"
import {giaDongTH,giaNhapTH,calcTH,matchTH,numTH} from "../src/screens/tuDienTH"
const p={id:"b",Ten:"Bidrico 19L",DonVi:"Bình",CoVo:true}
const r={id:"b",raw:p.Ten,unit:"Binh",buy:"168",gift:"0"}
const rows=[r,{...r,buy:"0",gift:"24"}]
assert.equal(matchTH("BIDRICO 19 L",[p],"Binh"),"b")
assert.equal(matchTH("Bidrico 19L",[p,p]),"")
assert.equal(matchTH("Bidrico 19L",[p],"Thùng"),"")
const a=calcTH(rows,[p],{},4536000,202)
assert.equal(a.err,"")
assert.deepEqual([a.lines.length,a.lines[0].qty,a.lines[0].price,a.lines[0].vo],[1,192,23625,202])
assert(calcTH(rows,[p],{},4536000,numTH("")).err)
const b=calcTH(rows,[p],{},4620000,202)
assert.equal(b.err,'')
assert.equal(b.lines[0].price,24062.5)
assert(calcTH(rows,[p],{},4536000.5,0).err)
assert(calcTH([r,{...r,id:"x"}],[p],{},4536000,0).err)
assert(calcTH([r,{...r,buy:""}],[p],{},4536000,0).err)
assert.equal(calcTH([r,{...r,id:"x",buy:"1"}],[p,{...p,id:"x"}],{b:"4200000",x:"45000"},4245000,0).err,"")
console.log("OK Bidrico 192, total, gift, returns, missing, ambiguous, multiple")
assert.equal(matchTH('Bidrico 19L',[{...p,Ten:'Nước uống Bidrico 19L'}],'Binh'),'b')
assert.equal(matchTH('Bidrico 19L',[p,{...p,id:'c',Ten:'Nước uống Bidrico 19L'}],'Binh'),'')
import {supplierTH} from '../src/screens/tuDienTH'
assert.equal(supplierTH('Công ty CP Thực phẩm An toàn Long Quân',[{id:'l',Ten:'Công ty TNHH ATTP Long Quân ( Bidrico)'}],['Bidrico 19L']),'l')

const demo=[['b','Bình','168','0'],['b','Bình','0','24']]
const meta=['','','','','4200000','420000','4620000']
assert.match(giaDongTH(demo,meta,0),/25[.]000.*27[.]500/)
assert.match(giaDongTH(demo,meta,1),/Hàng tặng/)
assert.match(giaDongTH([demo[0],demo[0]],meta,0),/Điền thành tiền/)
assert.match(giaNhapTH(2,50000),/25[.]000/)
