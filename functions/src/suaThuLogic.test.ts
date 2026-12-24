import assert from "node:assert/strict"
import { phanBoLai, tinhSuaThu, type KetQuaSuaThu, type ThuCu, type ThuMoi } from "./suaThuLogic"

const Q = { xacNhanCK: true, nhanTien: true }
const ok = (cu: ThuCu, moi: ThuMoi, q = Q) => { const k = tinhSuaThu(cu, moi, q); assert.equal(typeof k, "object", String(k)); return k as KetQuaSuaThu }
const loi = (cu: ThuCu, moi: ThuMoi, r: RegExp, q = Q) => assert.match(tinhSuaThu(cu, moi, q) as string, r)

// ── Đúng ca của Vicky: HĐ 540.000, gõ 540, chuyến đã chốt ──
const hd: ThuCu = { loai: "PhieuGiao", KhachHangId: "k", TienMat: 540, ChuyenKhoan: 0, GhiNo: 539460, ttCK: null, daGhiSo: true, vanPhong: false,
  NoTien: 539460, nopTien: { TrangThai: "ChoNop", PhaiNop: 1_000_540 }, PhanBo: [] }
let k = ok(hd, { TienMat: 540000, ChuyenKhoan: 0 })
assert.equal(k.GhiNo, 0); assert.equal(k.NoTienThem, -539460); assert.equal(k.ck, "bo")
assert.deepEqual(k.nopTien, { TrangThai: "ChoNop", PhaiNop: 1_540_000 })
// Kế toán đã nhận đủ tiền thật → hết "dư"; nhận đúng số trên app → lòi ra thiếu, trừ khi tick đổi số nhận.
const daNop = (n: number): ThuCu => ({ ...hd, nopTien: { TrangThai: "DaNop", PhaiNop: 540, SoNhan: n, ChenhLech: n - 540, TenNguoi: "KT" } })
assert.deepEqual(ok(daNop(540000), { TienMat: 540000, ChuyenKhoan: 0 }).nopTien, { TrangThai: "DaNop", PhaiNop: 540000, SoNhan: 540000, ChenhLech: 0, TenNguoi: "KT" })
assert.equal(ok(daNop(540), { TienMat: 540000, ChuyenKhoan: 0 }).nopTien!.ChenhLech, -539460)
k = ok(daNop(540), { TienMat: 540000, ChuyenKhoan: 0, DoiSoNhan: true })
assert.equal(k.nopTien!.SoNhan, 540000); assert.equal(k.nopTien!.ChenhLech, 0)
loi(daNop(540), { TienMat: 540000, ChuyenKhoan: 0, DoiSoNhan: true }, /Nhận tiền/, { ...Q, nhanTien: false })
loi({ ...daNop(100), TienMat: 540000, GhiNo: 0 }, { TienMat: 0, ChuyenKhoan: 0, DoiSoNhan: true }, /âm/)
// Chuyến không có tiền mặt ↔ có tiền mặt.
assert.equal(ok({ ...hd, TienMat: 0, GhiNo: 540000, nopTien: { TrangThai: "KhongCo", PhaiNop: 0 } }, { TienMat: 540000, ChuyenKhoan: 0 }).nopTien!.TrangThai, "ChoNop")
assert.deepEqual(ok({ ...hd, nopTien: { TrangThai: "ChoNop", PhaiNop: 540 } }, { TienMat: 0, ChuyenKhoan: 0 }).nopTien, { TrangThai: "KhongCo", PhaiNop: 0 })
// Chưa chốt: nợ chưa vào sổ, chưa có tiền phải nộp → chỉ đổi phiếu.
k = ok({ ...hd, daGhiSo: false, NoTien: 0, nopTien: null }, { TienMat: 540000, ChuyenKhoan: 0 })
assert.equal(k.NoTienThem, 0); assert.equal(k.nopTien, null); assert.equal(k.GhiNo, 0)
loi(hd, { TienMat: 5_400_000, ChuyenKhoan: 0 }, /không được nhiều hơn/)
loi(hd, { TienMat: 540, ChuyenKhoan: 0 }, /Chưa đổi/)
loi(hd, { TienMat: 1.5, ChuyenKhoan: 0 }, /số nguyên/)
loi(hd, { TienMat: -1, ChuyenKhoan: 0 }, /số nguyên/)
loi({ ...hd, TienMat: -50000, GhiNo: 0 }, { TienMat: 0, ChuyenKhoan: 0 }, /cọc/)

// ── Chuyển khoản ──
// Nhầm hình thức: tiền mặt → chuyển khoản: nợ không đổi, tài xế nộp bớt, CK chờ xác nhận.
k = ok({ ...hd, TienMat: 540000, GhiNo: 0, NoTien: 0, nopTien: { TrangThai: "ChoNop", PhaiNop: 640000 } }, { TienMat: 0, ChuyenKhoan: 540000 })
assert.equal(k.NoTienThem, 0); assert.equal(k.ck, "cho"); assert.equal(k.nopTien!.PhaiNop, 100000)
const ckOk: ThuCu = { ...hd, TienMat: 0, ChuyenKhoan: 540, ttCK: "DaXacNhan" }
loi(ckOk, { TienMat: 0, ChuyenKhoan: 540000 }, /đã xác nhận/, { ...Q, xacNhanCK: false })
k = ok(ckOk, { TienMat: 0, ChuyenKhoan: 540000 }); assert.equal(k.ck, "cho"); assert.equal(k.NoTienThem, -539460); assert.equal(k.nopTien, null)
// CK không đổi, chỉ thêm tiền mặt: giữ trạng thái, ai có quyền sửa cũng được.
assert.equal(ok(ckOk, { TienMat: 100000, ChuyenKhoan: 540 }, { ...Q, xacNhanCK: false }).ck, "giu")
// "Không thấy" 540k (đã cộng lại nợ) — thật ra khách đưa tiền mặt: nợ về 0.
const kt: ThuCu = { ...hd, TienMat: 0, ChuyenKhoan: 540000, GhiNo: 0, ttCK: "KhongThay", NoTien: 540000 }
assert.equal(ok(kt, { TienMat: 540000, ChuyenKhoan: 0 }).NoTienThem, -540000)
// Chưa chốt mà đã "không thấy": gỡ phần đã cộng.
assert.equal(ok({ ...kt, daGhiSo: false, nopTien: null }, { TienMat: 540000, ChuyenKhoan: 0 }).NoTienThem, -540000)

// ── Khách lẻ: chỉ đổi giữa tiền mặt và CK ──
const le: ThuCu = { ...hd, KhachHangId: null, TienMat: 540000, GhiNo: 0 }
loi(le, { TienMat: 500000, ChuyenKhoan: 0 }, /Khách lẻ/)
assert.equal(ok(le, { TienMat: 500000, ChuyenKhoan: 40000 }).GhiNo, 0)

// ── Phiếu thu nợ ──
const pt: ThuCu = { loai: "PhieuThu", KhachHangId: "k", TienMat: 540, ChuyenKhoan: 0, GhiNo: 0, ttCK: null, daGhiSo: true, vanPhong: true,
  NoTien: 999460, nopTien: null, PhanBo: [{ HoaDonId: "h1", Ma: "HD1", SoTien: 540 }] }
k = ok(pt, { TienMat: 540000, ChuyenKhoan: 0 })
assert.equal(k.NoTienThem, -539460); assert.equal(k.nopTien, null); assert.equal(k.PhanBo[0].SoTien, 540000)
assert.equal(ok(pt, { TienMat: 0, ChuyenKhoan: 540 }).ck, "thay") // văn phòng thấy tiền rồi mới ghi
assert.equal(ok(pt, { TienMat: 0, ChuyenKhoan: 0 }).NoTienThem, 540) // ghi trùng → về 0
loi(pt, { TienMat: 2_000_000, ChuyenKhoan: 0 }, /chỉ nợ 1.000.000/)
loi(pt, { TienMat: 540, ChuyenKhoan: 0 }, /Chưa đổi/)
k = ok(pt, { TienMat: 540, ChuyenKhoan: 0, DoiNgay: true }) // chỉ đổi ngày: tiền, nợ, phân bổ giữ nguyên
assert.equal(k.NoTienThem, 0); assert.equal(k.nopTien, null); assert.deepEqual(k.PhanBo, pt.PhanBo)
assert.equal(ok({ ...pt, TienMat: 0, ChuyenKhoan: 540, ttCK: "DaXacNhan" }, { TienMat: 0, ChuyenKhoan: 540, DoiNgay: true }).ck, "giu")
// Tài xế thu, chuyến đã chốt → tiền phải nộp đổi theo; chưa chốt → không đụng sổ.
k = ok({ ...pt, vanPhong: false, nopTien: { TrangThai: "ChoNop", PhaiNop: 540 } }, { TienMat: 540000, ChuyenKhoan: 0 })
assert.equal(k.nopTien!.PhaiNop, 540000)
k = ok({ ...pt, vanPhong: false, daGhiSo: false, NoTien: 1_000_000 }, { TienMat: 540000, ChuyenKhoan: 0 })
assert.equal(k.NoTienThem, 0); assert.equal(k.nopTien, null)
loi({ ...pt, vanPhong: false, daGhiSo: false, NoTien: 1_000_000 }, { TienMat: 1_000_001, ChuyenKhoan: 0 }, /chỉ nợ/)

// Phân bổ
const a = { HoaDonId: "a", Ma: "A", SoTien: 300 }, b = { HoaDonId: "b", Ma: "B", SoTien: 200 }
assert.deepEqual(phanBoLai([a, b], 500, 400), [a, { ...b, SoTien: 100 }])
assert.deepEqual(phanBoLai([a, b], 500, 300), [a])
assert.deepEqual(phanBoLai([a, b], 500, 900), [a, b])
assert.deepEqual(phanBoLai([a], 300, 0), [])
console.log("suaThuLogic OK")
