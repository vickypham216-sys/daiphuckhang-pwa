import assert from "node:assert/strict"
import { dungDongNhatKy, giaTriChu, hienGiaTri, maNhatKyXoa, quaLoc, soSanh, tomTatThayDoi } from "./nhatKyLogic"

// Chỉ trường thật sự đổi; bỏ trường kỹ thuật; 0 / "" / thiếu coi như nhau; 5000 == "5000".
assert.deepEqual(
  soSanh({ Ten: "A", GiaBan: 5000, GhiChu: "", SuaLuc: 1 }, { Ten: "B", GiaBan: "5000" as unknown as number, GhiChu: null, SuaLuc: 2, SuaBoi: "u", NhatKyId: "x", TaiTrong: 0 }),
  [{ Truong: "Ten", Cu: "A", Moi: "B" }],
)
// Ghi đè toàn bộ: trường biến mất cũng là thay đổi
assert.deepEqual(soSanh({ TienMat: 10, GhiChu: "x" }, { TienMat: 10 }, true), [{ Truong: "GhiChu", Cu: "x", Moi: "" }])
// Dòng hàng đọc được
assert.equal(giaTriChu([{ Ten: "Bình 20L", SoLuong: 3, DonGia: 20000 }]), "Bình 20L × 3 @20000")
// serverTimestamp / deleteField (object lạ) → rỗng, không ra "[object Object]"
class La {}
assert.equal(giaTriChu(new La()), "")
assert.equal(giaTriChu("x".repeat(900)).length, 500)

assert.equal(hienGiaTri("SoTien", "1500000"), (1500000).toLocaleString("vi-VN"))
assert.equal(hienGiaTri("TrangThai", "Inactive"), "Ngưng")
assert.equal(hienGiaTri("SoDienThoai", "0901234567"), "0901234567")
assert.equal(tomTatThayDoi([{ Truong: "VaiTro", Cu: "Sales", Moi: "Admin" }]), "Vai trò: Sales → Quản trị")
assert.equal(tomTatThayDoi([{ Truong: "a", Cu: "", Moi: "1" }, { Truong: "b", Cu: "", Moi: "" }, { Truong: "c", Cu: "", Moi: "" }]), "a, b +1 thay đổi khác")
assert.equal(maNhatKyXoa("ChiPhi", "abc"), "xoa-ChiPhi-abc")

const d = dungDongNhatKy({ NguoiSua: "u1", HanhDong: "sua", BoSuuTap: "KhachHang", MaDoiTuong: "k1", TenDoiTuong: "Cô Ba", MoTa: "Sửa khách", Nguon: "app",
  ThayDoi: [{ Truong: "DiaChi", Cu: "12 Lê Lợi", Moi: "14 Lê Lợi" }], LyDo: null })
assert.equal(d.LyDo, "")
const ten = (u: string) => (u === "u1" ? "Chị Vy" : u)
assert.ok(quaLoc(d, { hanhDong: "", nguoi: "", boSuuTap: "", tim: "le loi" }, ten))
assert.ok(quaLoc(d, { hanhDong: "", nguoi: "", boSuuTap: "", tim: "chi vy" }, ten))
assert.ok(!quaLoc(d, { hanhDong: "xoa", nguoi: "", boSuuTap: "", tim: "" }, ten))
assert.ok(!quaLoc(d, { hanhDong: "", nguoi: "", boSuuTap: "ChiPhi", tim: "" }, ten))
console.log("nhatKyLogic: OK")
