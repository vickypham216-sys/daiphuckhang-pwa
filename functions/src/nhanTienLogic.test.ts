import assert from "node:assert/strict"
import { ghiDem, nhanTien } from "./nhanTienLogic"
import { tinhSuaThu } from "./suaThuLogic"
const cho = { TrangThai: "ChoNop", PhaiNop: 540 }
const d1 = ghiDem(cho, 540000); assert.deepEqual(d1, { LanDau: 540000, Gan: 540000, SoLan: 1 })
const nt = { ...cho, Dem: d1 }
assert.deepEqual(ghiDem(nt, 540), { LanDau: 540000, Gan: 540, SoLan: 2 }) // đếm lại theo số app: lần đầu vẫn còn
for (const x of [-1, 1.5, "5", null]) assert.equal(typeof ghiDem(cho, x), "string")
assert.match(ghiDem({ ...cho, TrangThai: "DaNop" }, 1) as string, /không còn/)
assert.match(nhanTien(cho, 540, "") as string, /Chưa đếm/)
assert.match(nhanTien(nt, 540, "") as string, /lý do/)
assert.match(nhanTien(nt, 999, "x") as string, /vừa thay đổi/)
assert.deepEqual(nhanTien(nt, 540, "x"), { SoNhan: 540000, ChenhLech: 539460, LyDoLech: "x" })
// Lệch do gõ sai → sửa phiếu thu → số đếm còn nguyên, thành khớp.
const k = tinhSuaThu({ loai: "PhieuGiao", KhachHangId: "k", TienMat: 540, ChuyenKhoan: 0, GhiNo: 539460, ttCK: null, daGhiSo: true, vanPhong: false, NoTien: 539460, nopTien: nt, PhanBo: [] },
  { TienMat: 540000, ChuyenKhoan: 0 }, { xacNhanCK: false, nhanTien: false })
assert.ok(typeof k === "object" && k.nopTien)
assert.deepEqual(nhanTien(k.nopTien, 540000, ""), { SoNhan: 540000, ChenhLech: 0, LyDoLech: null })
console.log("nhanTienLogic OK")
