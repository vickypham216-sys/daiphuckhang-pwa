import assert from "node:assert/strict"
import { buXeAm, tinhDoHangXe, batBuocDem, chenhLech, cong, congNoTuPhieu, soPhaiCo, type PhieuTinh } from "./ketThucLogic"

const p = (x: Partial<PhieuTinh>): PhieuTinh => ({ KhachHangId: "k1", TenKhach: "A", Dong: [], Vo: [], TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 0 }, ...x })
const ds = [
  p({ Dong: [{ SanPhamId: "b", SoLuong: 10 }], Vo: [{ SanPhamId: "b", VoThu: 10, NoVo: 0, CocVo: 0, GiaCocVo: 50000 }], TT: { TienMat: 250000, ChuyenKhoan: 0, GhiNo: 0 } }),
  p({ KhachHangId: "k2", TenKhach: "B", Dong: [{ SanPhamId: "b", SoLuong: 6 }], Vo: [{ SanPhamId: "b", VoThu: 3, NoVo: 1, CocVo: 2, GiaCocVo: 50000 }], TT: { TienMat: 0, ChuyenKhoan: 100000, GhiNo: 138000 } }),
  p({ KhachHangId: "k1", Dong: [{ SanPhamId: "b", SoLuong: 2 }, { SanPhamId: "t", SoLuong: 1 }], Vo: [{ SanPhamId: "b", VoThu: 5, NoVo: 0, CocVo: 0, GiaCocVo: 50000 }], TT: { TienMat: 140000, ChuyenKhoan: 0, GhiNo: 0 } }),
  p({ KhachHangId: null, TenKhach: "Lẻ", Dong: [{ SanPhamId: "b", SoLuong: 1 }], Vo: [{ SanPhamId: "b", VoThu: 0, NoVo: 0, CocVo: 1, GiaCocVo: 50000 }], TT: { TienMat: 75000, ChuyenKhoan: 0, GhiNo: 0 } }),
]
// Trên xe: để lại 3 bình + xuất 30 = 33; vỏ rỗng để lại 4.
const pc = soPhaiCo({ Hang: { b: 33, t: 2 }, VoRong: { b: 4 } }, ds)
assert.deepEqual(pc, { Day: { b: 14, t: 1 }, VoRong: { VO: 22 }, TienMat: 465000 })
assert.deepEqual(chenhLech(pc.Day, { b: 13, t: 1 }), { b: -1 })
assert.deepEqual(chenhLech({ b: 5 }, { b: 5, x: 2 }), { x: 2 })

const cn = congNoTuPhieu(ds, (ph, sp) => ph.Dong.find((d) => d.SanPhamId === sp)?.SoLuong ?? 0)
// k1: lần 2 giao 2, thu 5 → trả 3 vỏ nợ cũ
assert.deepEqual(cn.k1, { TenKhach: "A", NoTien: 0, NoVo: { VO: -3 }, CocVo: {}, TienCoc: 0 })
assert.deepEqual(cn.k2, { TenKhach: "B", NoTien: 138000, NoVo: { VO: 1 }, CocVo: { VO: 2 }, TienCoc: 100000 })
assert.equal(Object.keys(cn).length, 2) // khách lẻ bỏ qua

assert.deepEqual(cong({ b: 2 }, { b: -3, t: 1 }), { b: -1, t: 1 })

// VỎ CHUNG: phiếu mới một dòng VO. Giao 5 bình A + 3 bình B (có vỏ) + 2 thùng, thu 6 vỏ → nợ 2.
// Vỏ trên xe cũ ghi theo sản phẩm {a: 2, b: 1} được cộng gộp.
const moi = p({ KhachHangId: "k3", Dong: [{ SanPhamId: "a", SoLuong: 5, CoVo: true }, { SanPhamId: "bb", SoLuong: 3, CoVo: true }, { SanPhamId: "t", SoLuong: 2, CoVo: false }],
  Vo: [{ SanPhamId: "VO", VoThu: 6, NoVo: 2, CocVo: 0, GiaCocVo: 0 }] })
assert.deepEqual(soPhaiCo({ VoRong: { a: 2, b: 1 } }, [moi]).VoRong, { VO: 9 })
assert.deepEqual(congNoTuPhieu([moi]).k3.NoVo, { VO: 2 })
// Thu dư (10 vỏ cho 8 bình) → trả bớt nợ cũ 2.
assert.deepEqual(congNoTuPhieu([{ ...moi, Vo: [{ SanPhamId: "VO", VoThu: 10, NoVo: 0, CocVo: 0, GiaCocVo: 0 }] }]).k3.NoVo, { VO: -2 })

// Cọc như Mia: thu dư 10 cho 8 bình, trừ nợ 1, hoàn cọc 1 → nợ −1, cọc −1 (−50k); thiếu thu cọc 2 → +2 (+100k)
assert.deepEqual(congNoTuPhieu([{ ...moi, Vo: [{ SanPhamId: "VO", VoThu: 10, NoVo: 0, CocVo: 0, GiaCocVo: 50000, TraNoVo: 1, HoanCocVo: 1 }] }]).k3,
  { TenKhach: "A", NoTien: 0, NoVo: { VO: -1 }, CocVo: { VO: -1 }, TienCoc: -50000 })
assert.deepEqual(congNoTuPhieu([{ ...moi, Vo: [{ SanPhamId: "VO", VoThu: 6, NoVo: 0, CocVo: 2, GiaCocVo: 50000, TraNoVo: 0, HoanCocVo: 0 }] }]).k3,
  { TenKhach: "A", NoTien: 0, NoVo: {}, CocVo: { VO: 2 }, TienCoc: 100000 })

assert.equal(batBuocDem(false, ["a"], ["a"]), true)
assert.equal(batBuocDem(true, ["a", "b"], ["b", "a"]), false)
assert.equal(batBuocDem(true, ["a", "b"], ["a", "c"]), true)
assert.equal(batBuocDem(true, ["a"], null), true)
console.log("ketThucLogic: OK")

// Tự chốt không đếm: xe âm → trừ bù kho; hàng dư giữ nguyên trên xe.
assert.deepEqual(buXeAm({ a: -10, b: 1, c: 0 }), { a: 10 })
assert.equal(tinhDoHangXe(3, 2), 2)
assert.equal(tinhDoHangXe(-10, 1), -10)
assert.equal(typeof tinhDoHangXe(3, 4), "string")
assert.equal(typeof tinhDoHangXe(3, 0), "string")
assert.equal(typeof tinhDoHangXe(0, 1), "string")
