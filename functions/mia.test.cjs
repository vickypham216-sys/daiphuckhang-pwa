const fs=require('fs'),assert=require('node:assert/strict'),ts=require('typescript'),{randomBytes,createHash}=require('crypto')
const source=fs.readFileSync('src/index.ts','utf8')
const exec=(s,env={})=>{
 const m={exports:{}}
 new Function('module','exports',...Object.keys(env),ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports,...Object.values(env))
 return m.exports
}
const logic=exec(fs.readFileSync('src/thuNoLogic.ts','utf8'),{require:()=>exec(fs.readFileSync('src/vo.ts','utf8'))})
let storage=new Map(),uid=0
const doc=path=>({path,id:path.split('/').pop(),set:async d=>storage.set(path,d)})
const db=()=>({doc,collection:c=>({doc:id=>doc(c+'/'+(id||++uid))}),runTransaction:async f=>{
 const temp=new Map(storage)
 const answer=await f({get:async r=>({exists:storage.has(r.path),get:k=>storage.get(r.path)?.[k],data:()=>storage.get(r.path)}),create:(r,v)=>{assert(!temp.has(r.path));temp.set(r.path,v)},set:(r,v)=>temp.set(r.path,v),update:(r,v)=>temp.set(r.path,{...temp.get(r.path),...v})})
 storage=temp;return answer
}})
const {soMia,nhanMia}=exec(source.slice(source.indexOf('const thHash'),source.indexOf('export const quanLyBotTanHoa'))+source.slice(source.indexOf('const miaBox=')),{db,...logic,HttpsError:Error,createHash,randomBytes,FieldValue:{serverTimestamp:()=>1},batBuocQuyen:async r=>({uid:'test',VaiTro:r.role}),onCall:(...a)=>a.at(-1)})
async function main(){
 const call=(data,role='KeToan')=>soMia({data,role})
 await assert.rejects(call({action:'rotate'}))
 const {key}=await call({action:'rotate'},'Admin')
 const rows=[]
 for(const i of [1,2,3,4,5]){
  const image=Buffer.from([255,216,255,i,255,217]).toString('base64')
  const id=createHash('sha256').update(Buffer.from(image,'base64')).digest('hex')
  const data={key,id,image,amount:300,bank:'BIDV',date:new Date().toISOString().slice(0,10),ref:'123456'+i,customer:'An',blocked:i===4}
  await assert.rejects(nhanMia({data:{...data,key:'a'.repeat(64)}}))
  await nhanMia({data});await nhanMia({data})
  rows.push({...data,checked:true,kh:'an'})
 }
 storage.set('KhachHang/an',{Ten:'An'})
 storage.set('CongNoKhach/an',{NoTien:500,NoVo:{VO:3}})
 const approve=(rows,role)=>call({action:'approve',rows},role)
 await assert.rejects(approve([rows[0]],'TaiXe'))
 await assert.rejects(approve([rows[3]]))
 await assert.rejects(approve([rows[0],rows[0]]))
 await assert.rejects(approve(rows.slice(0,2)))
 assert.equal(storage.get('CongNoKhach/an').NoTien,500)
 rows[1].amount=100
 await assert.rejects(approve([{...rows[0],ref:'5090'}]))
 await assert.rejects(approve([{...rows[0],bank:'ACB',ref:'50AB'}]))
 storage.set('PhieuGiao/hd',{KhachHangId:'an'})
 for(const [i,r] of rows.slice(0,2).entries())Object.assign(r,{bank:'ACB',ref:String(5090+i),invoice:'hd',ma:'HD000111'})
 await assert.rejects(approve([{...rows[0],invoice:'missing'}]))
 await assert.rejects(approve([rows[0],{...rows[1],ref:'5090'}]))
 assert.equal((await approve(rows.slice(0,2))).count,2)
 assert.deepEqual(storage.get('CongNoKhach/an'),{NoTien:100,NoVo:{VO:3},CapNhat:1})
 await assert.rejects(approve([{...rows[0],amount:10}]))
 await assert.rejects(approve([{...rows[2],amount:10,bank:"ACB",ref:rows[0].ref}]))
 assert.equal([...storage.keys()].filter(k=>k.startsWith('PhieuThu/')).length,2)
 assert.deepEqual([...storage.entries()].filter(([k])=>k.startsWith('PhieuThu/')).map(([,v])=>v.PhanBo[0].SoTien),[300,100])
 await approve([{...rows[4],bank:'ACB',ref:'5090',amount:10,date:new Date(Date.now()-86400000).toISOString().slice(0,10)}])
 await call({action:'remove',id:rows[2].id})
 await assert.rejects(approve([{...rows[2],amount:10}]))
 console.log('Mia PASS: role, keys, OCR block, batch rollback, balance, returnable containers, duplicate ref, replay, deletion')
}
main().catch(e=>{console.error(e);process.exitCode=1})
