import assert from "node:assert/strict"
import { apDong, docDongSua, tinhHuySauChot, tinhSuaSauChot, type PhieuSua } from "./suaHoaDonLogic"
import { VO } from "./vo"

const binh = { SanPhamId: "b", Ten: "Bình", DonVi: "Bình", CoVo: true, SoLuongDon: 10, SoLuong: 10, GiaDon: 25000, DonGia: 25000 }
const thung = { SanPhamId: "t", Ten: "Thùng", DonVi: "Thùng", CoVo: false, SoLuongDon: 2, SoLuong: 2, GiaDon: 90000, DonGia: 90000 }
const p: PhieuSua = {
  KhachHangId: "k", TenKhach: "K", Dong: [binh, thung],
  Vo: [{ SanPhamId: VO, Ten: "Vỏ", VoThu: 7, NoVo: 3, CocVo: 0, GiaCocVo: 50000, TraNoVo: 0, HoanCocVo: 0 }],
  TT: { TienMat: 300000, ChuyenKhoan: 100000, GhiNo: 30000 }, // 430k
}

assert.equal(typeof docDongSua([]), "string")
assert.equal(typeof docDongSua([{ SanPhamId: "b", SoLuong: -1, DonGia: 0 }]), "string")
assert.deepEqual(docDongSua([{ SanPhamId: "b", SoLuong: 9, DonGia: 25000 }]), [{ SanPhamId: "b", SoLuong: 9, DonGia: 25000 }])
assert.match(apDong(p.Dong, [{ SanPhamId: "x", SoLuong: 1, DonGia: 1 }]) as string, /danh mục/)
// Thêm sản phẩm mới (19/12/2026): dòng mới SoLuongDon 0, GiaDon = giá danh mục; số 0 → bỏ qua.
const spX = { x: { Ten: "Úp 19L", DonVi: "Bình", CoVo: true, GiaBan: 50000 } }
const them = apDong(p.Dong, [{ SanPhamId: "x", SoLuong: 3, DonGia: 48000 }], spX)
assert.ok(Array.isArray(them)); assert.equal(them.length, 3)
assert.deepEqual(them[2], { SanPhamId: "x", Ten: "Úp 19L", DonVi: "Bình", CoVo: true, SoLuongDon: 0, SoLuong: 3, GiaDon: 50000, DonGia: 48000 })
assert.equal((apDong(p.Dong, [{ SanPhamId: "x", SoLuong: 0, DonGia: 1 }], spX) as unknown[]).length, 2)
// Dòng không có trên đơn (SoLuongDon 0) về 0 → xoá khỏi hoá đơn; dòng có trên đơn giữ (giao thiếu).
const xoa = apDong(them, [{ SanPhamId: "x", SoLuong: 0, DonGia: 48000 }, { SanPhamId: "t", SoLuong: 0, DonGia: 90000 }])
assert.ok(Array.isArray(xoa)); assert.deepEqual(xoa.map((d) => [d.SanPhamId, d.SoLuong]), [["b", 10], ["t", 0]])
assert.match(apDong(p.Dong, [{ SanPhamId: "b", SoLuong: 0, DonGia: 1 }, { SanPhamId: "t", SoLuong: 0, DonGia: 1 }]) as string, /Huỷ hoá đơn/)

// Đã chốt: giảm 2 bình → tiền hàng −50k → ghi nợ 30k − 50k = −20k (khách trả dư); nợ vỏ 3 − 2 = 1.
const k = tinhSuaSauChot(p, [{ SanPhamId: "b", SoLuong: 8, DonGia: 25000 }])
assert.ok(typeof k !== "string")
assert.equal(k.TienHang, 380000)
assert.deepEqual(k.TT, { TienMat: 300000, ChuyenKhoan: 100000, GhiNo: -20000 })
assert.equal(k.NoTienThem, -50000)
assert.equal(k.NoVoThem, -2)
assert.equal(k.Vo[0].NoVo, 1)
assert.deepEqual(k.Giam, { b: 2 })
// Giảm 5 bình có vỏ: nợ vỏ ròng 3 − 5 = −2 → TraNoVo 2.
const k2 = tinhSuaSauChot(p, [{ SanPhamId: "b", SoLuong: 5, DonGia: 25000 }])
assert.ok(typeof k2 !== "string")
assert.equal(k2.Vo[0].NoVo, 0); assert.equal(k2.Vo[0].TraNoVo, 2)
// Tăng giá: ghi nợ thêm.
const k3 = tinhSuaSauChot(p, [{ SanPhamId: "t", SoLuong: 2, DonGia: 100000 }])
assert.ok(typeof k3 !== "string"); assert.equal(k3.NoTienThem, 20000); assert.equal(k3.NoVoThem, 0)
// Đã chốt + thêm 2 bình Úp (có vỏ) 48k: nợ thêm 96k, nợ vỏ +2, không giảm kho.
const k4 = tinhSuaSauChot(p, [{ SanPhamId: "x", SoLuong: 2, DonGia: 48000 }], spX)
assert.ok(typeof k4 !== "string"); assert.equal(k4.NoTienThem, 96000); assert.equal(k4.NoVoThem, 2); assert.deepEqual(k4.Giam, {}); assert.equal(k4.Dong.length, 3)
// Đã chốt + đổi sản phẩm: bỏ hết thùng, thêm 2 Úp → giảm kho thùng 2.
const k5 = tinhSuaSauChot(p, [{ SanPhamId: "t", SoLuong: 0, DonGia: 90000 }, { SanPhamId: "x", SoLuong: 2, DonGia: 48000 }], spX)
assert.ok(typeof k5 !== "string"); assert.deepEqual(k5.Giam, { t: 2 }); assert.equal(k5.NoTienThem, 96000 - 180000)
// Khách lẻ: không đổi được tiền.
assert.match(tinhSuaSauChot({ ...p, KhachHangId: null }, [{ SanPhamId: "b", SoLuong: 8, DonGia: 25000 }]) as string, /Khách lẻ/)

// Huỷ đã chốt: nợ tiền giảm đúng phải thu (430k); nợ vỏ: đảo +3 và trả lại 7 vỏ khách đã đưa = −10.
const h = tinhHuySauChot(p)
assert.equal(h.NoTien, -430000)
assert.equal(h.NoVo, -10)
assert.equal(h.CocVo, 0); assert.equal(h.TienCoc, 0)
assert.deepEqual(h.TraKho, { b: 10, t: 2 })
// Có cọc: 10 bình, thu 7 vỏ, cọc 3 × 50k.
const pc = { ...p, Vo: [{ SanPhamId: VO, Ten: "Vỏ", VoThu: 7, NoVo: 0, CocVo: 3, GiaCocVo: 50000, TraNoVo: 0, HoanCocVo: 0 }], TT: { TienMat: 580000, ChuyenKhoan: 0, GhiNo: 0 } }
const hc = tinhHuySauChot(pc)
assert.equal(hc.NoTien, -580000); assert.equal(hc.CocVo, -3); assert.equal(hc.TienCoc, -150000); assert.equal(hc.NoVo, -7)
console.log("suaHoaDonLogic: OK")
