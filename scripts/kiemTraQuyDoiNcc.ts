import assert from 'node:assert/strict'
import {qdKey,qdPlan} from '../functions/src/quyDoiNcc'
const a=['Bidrico 19L','Bình','168','0'],b=[' BIDRICO  19L ','Binh','0','24']
assert.equal(qdKey('n1',a),qdKey('n1',b))
assert.notEqual(qdKey('n1',a),qdKey('n2',a))
assert.notEqual(qdKey('n1',a),qdKey('n1',['Bidrico 19L','Thùng']))
assert.notEqual(qdKey('n1',a),qdKey('n1',['Bidrico 19L','Bình','','','x']))
assert.equal(qdKey('n1',[...a,'x']),qdKey('n1',['khác','Bình','','','X']))
assert.equal(qdKey('n1',['','Bình']),'')
const items=[{SanPhamId:'S',SoLuong:192}],p={id:'S',qty:168,prev:''}
assert.equal(qdPlan('n1',[a,b],[p,{...p,qty:24}],items).size,1)
assert.throws(()=>qdPlan('n1',[a,b],[p,{...p,id:'X',qty:24}],items))
assert.throws(()=>qdPlan('n1',[a],[p],items))
console.log('OK supplier, unit, code, name, promo, conflicts, quantity')
