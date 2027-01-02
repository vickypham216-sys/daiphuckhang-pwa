import assert from "node:assert/strict"
import { docDongNhap, maNoVo, tinhNhap, tinhSuaNhap, tongTienNhap, type DongNhap } from "./khoLogic"

const binh = { SanPhamId: "b", Ten: "Bình 20L", DonVi: "Bình", CoVo: true, SoLuong: 100, DonGia: 12000, VoTra: 80 }
const thung = { SanPhamId: "t", Ten: "Thùng 500ml", DonVi: "Thùng", CoVo: false, SoLuong: 20, DonGia: null, VoTra: 0 }

const d = docDongNhap([binh, thung]) as DongNhap[]
assert.equal(d.length, 2)
assert.match(docDongNhap([]) as string, /chưa có/)
assert.match(docDongNhap([{ ...binh, SoLuong: 0 }]) as string, /lớn hơn 0/)
assert.match(docDongNhap([{ ...binh, SoLuong: 1.5 }]) as string, /số nguyên/)
assert.match(docDongNhap([{ ...thung, VoTra: 3 }]) as string, /không có vỏ/)
assert.match(docDongNhap([binh, binh]) as string, /lặp/)
assert.match(docDongNhap([{ ...binh, DonGia: -1 }]) as string, /giá nhập/)
assert.equal((docDongNhap([{ ...binh, VoTra: undefined }]) as DongNhap[])[0].VoTra, 0)

// Kho có 90 vỏ rỗng chung; nhập 100 bình (có vỏ) + 20 thùng, trả 80 vỏ → đầy +100/+20, vỏ 10, nợ vỏ NCC +20.
const kq = tinhNhap(d, "n1", { Day: { b: 5 }, Vo: 90, NoVo: { n1: 3 } })
assert.deepEqual(kq, { Day: { b: 105, t: 20 }, Vo: 10, NoVo: { n1: 23 } })
// Trả nhiều vỏ hơn trong kho → lỗi.
assert.match(tinhNhap(d, "n1", { Day: {}, Vo: 50, NoVo: {} }) as string, /chỉ có 50 vỏ/)
// Trả dư vỏ (trả nợ cũ) → nợ vỏ giảm, có thể âm.
assert.deepEqual((tinhNhap([{ ...d[0], SoLuong: 10, VoTra: 30 }], "n1", { Day: {}, Vo: 30, NoVo: {} }) as { NoVo: Record<string, number> }).NoVo, { n1: -20 })
// Chỉ nhập hàng không vỏ → không đụng nợ vỏ NCC.
assert.deepEqual((tinhNhap([d[1]], "n1", { Day: {}, Vo: 0, NoVo: {} }) as { NoVo: Record<string, number> }).NoVo, {})

assert.equal(tongTienNhap(d), 1_200_000)
assert.equal(maNoVo("n1"), "n1__VO")

// Sửa phiếu: nhập nhầm 100 (trả 100 vỏ) → đúng là 80 (trả 80). Sau phiếu cũ kho 105 đầy / 0 vỏ, nợ NCC 3.
const b0 = { ...d[0], SoLuong: 100, VoTra: 100 }
const s1 = tinhSuaNhap({ NCCId: "n1", Dong: [b0] }, { NCCId: "n1", Dong: [{ ...b0, SoLuong: 80, VoTra: 80 }] }, { Day: { b: 105 }, Vo: 0, NoVo: { n1: 3 } })
assert.deepEqual(s1, { Day: { b: 85 }, Vo: 20, NoVo: { n1: 3 } })
// Đổi NCC: nợ vỏ chuyển từ n1 sang n2.
const s2 = tinhSuaNhap({ NCCId: "n1", Dong: [{ ...b0, VoTra: 90 }] }, { NCCId: "n2", Dong: [{ ...b0, VoTra: 90 }] }, { Day: { b: 100 }, Vo: 0, NoVo: { n1: 10 } }) as { NoVo: Record<string, number> }
assert.deepEqual(s2.NoVo, { n1: 0, n2: 10 })
// Huỷ khi hàng đã xuất đi bớt → chặn.
assert.match(tinhSuaNhap({ NCCId: "n1", Dong: [b0] }, null, { Day: { b: 40 }, Vo: 0, NoVo: {} }) as string, /chỉ còn 40 hàng đầy.*đã xuất/)
// Huỷ hợp lệ: trả lại vỏ rỗng, bớt hàng đầy; đổi sản phẩm (b → t).
assert.deepEqual(tinhSuaNhap({ NCCId: "n1", Dong: [b0] }, null, { Day: { b: 100 }, Vo: 0, NoVo: { n1: 0 } }), { Day: { b: 0 }, Vo: 100, NoVo: { n1: 0 } })
assert.deepEqual((tinhSuaNhap({ NCCId: "n1", Dong: [b0] }, { NCCId: "n1", Dong: [d[1]] }, { Day: { b: 100, t: 0 }, Vo: 0, NoVo: {} }) as { Day: unknown }).Day,
  { b: 0, t: 20 })

console.log("khoLogic: OK")

{
 const testRows=docDongNhap([{...binh,SoLuong:192,VoTra:202,DonGia:24062.5}]) as DongNhap[]
 assert.equal(tongTienNhap(testRows),4620000)
 const stock={Vo:190,Day:{},NoVo:{}}
 const ok={tra:202,ton:190,vuot:true}
 for(const x of [undefined,null,{...ok,vuot:false},{...ok,ton:191},{...ok,tra:201}])assert.equal(typeof tinhNhap(testRows,'n',stock,x),'string')
 assert.deepEqual(tinhNhap(testRows,'n',stock,ok),{Vo:-12,Day:{b:192},NoVo:{n:-10}})
 assert.equal(typeof tinhNhap(testRows,'n',{...stock,Vo:202},{tra:202,ton:202,vuot:false}),'object')
}

import {docGiaNhapGoc} from './khoLogic'
{
 const raw=[{SanPhamId:'b',Mua:168,Tang:0,GiaNhap:25000},{SanPhamId:'b',Mua:0,Tang:24,GiaNhap:0}]
 const run=(rows:unknown)=>docGiaNhapGoc(rows,[{...binh,SoLuong:192}],4200000,420000,4620000)
 assert.deepEqual(run(raw),raw)
 assert.equal(typeof run([{...raw[0],GiaNhap:24062.5},raw[1]]),'string')
 assert.equal(typeof run([raw[0]]),'string')
}
