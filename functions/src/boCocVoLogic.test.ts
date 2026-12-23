import assert from "node:assert/strict"
import { boCoc, chenhCongNo, coTinhCoc } from "./boCocVoLogic"
import { chiaVo, kiemTraPhieuGiao } from "./giaoLogic"
import { VO } from "./vo"
const Dong = [{ SanPhamId: "b", Ten: "B", DonVi: "Bình", CoVo: true, SoLuongDon: 106, SoLuong: 106, GiaDon: 46462, DonGia: 46462 }]
const TienHang = 106 * 46462
const p = (thu: number, tick = false) => {
  const Vo = [{ SanPhamId: VO, Ten: "Vỏ", VoThu: thu, ...chiaVo(106, thu, 0, tick, 50000) }]
  const coc = (Vo[0].CocVo - Vo[0].HoanCocVo) * 50000
  return { KhachHangId: "k", TenKhach: "K", Dong, Vo, TienHang, TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: TienHang + coc } }
}
// Như HD000069: giao 106, thu 134 → đã hoàn cọc 28 vỏ = 1.400.000. Bỏ cọc: nợ tiền +1.400.000, sổ vỏ −28.
const a = p(134); assert.ok(coTinhCoc(a)); assert.equal(a.TT.GhiNo, TienHang - 1400000)
const b = { ...a, ...boCoc(a) }
assert.equal(b.TT.GhiNo, TienHang); assert.equal(b.PhaiThu, TienHang); assert.equal(coTinhCoc(b), false)
assert.deepEqual(chenhCongNo(a, b), { NoTien: 1400000, NoVo: -28, CocVo: 28, TienCoc: 1400000 })
// Kết quả giống hệt phiếu ghi mới khi khách đã được tick (giá cọc 0).
assert.deepEqual(b.Vo[0], { SanPhamId: VO, Ten: "Vỏ", VoThu: 134, ...chiaVo(106, 134, 0, false, 0) })
// Thu thiếu 6, đã thu cọc 300.000 → thành nợ 6 vỏ, trả lại 300.000 vào công nợ.
const c = p(100), d = { ...c, ...boCoc(c) }
assert.equal(d.Vo[0].NoVo, 6); assert.deepEqual(chenhCongNo(c, d), { NoTien: -300000, NoVo: 6, CocVo: -6, TienCoc: -300000 })
for (const x of [b, d]) assert.equal(kiemTraPhieuGiao({ Dong, Vo: x.Vo, TT: x.TT, LyDoGiaoThieu: null, LyDoGiamGia: null, KhongGiao: false, taiCho: false }), null)
assert.equal(coTinhCoc(p(100, true)), false); assert.equal(coTinhCoc({}), false)
console.log("boCocVoLogic OK")
