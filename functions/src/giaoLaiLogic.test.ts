import assert from "node:assert/strict"
import { chuyenChaySom, donGiaoLai, loiDonSangNgay } from "./giaoLaiLogic"
const d = { TrangThai: "Moi", ChuyenId: null, NgayGiao: "2026-12-30", TenKhach: "A" }
assert.equal(loiDonSangNgay(d, "2026-12-31"), null)
assert.equal(loiDonSangNgay({ ...d, TrangThai: "KhongGiao", ChuyenId: "c1" }, "2026-12-31"), null)
for (const x of [undefined, { ...d, TrangThai: "DaGan" }, { ...d, ChuyenId: "c" }, { ...d, TrangThai: "DaGiao" }, { ...d, KhongGiaoLai: true }, { ...d, NgayGiao: "2026-12-31" }]) assert.ok(loiDonSangNgay(x, "2026-12-31"))
const m = donGiaoLai({ ...d, TrangThai: "KhongGiao", ChuyenId: "c1", XeGan: "X", PhieuGiaoId: "p", SoLanSua: 2, MaDon: "DH000001", Dong: [{ SoLuong: 5 }], TaoBoi: "u" }, "id1", "2026-12-31", "DH000009")
assert.equal(m.TrangThai, "Moi"); assert.equal(m.ChuyenId, null); assert.equal(m.PhieuGiaoId, undefined); assert.equal(m.SoLanSua, undefined)
assert.equal(m.NgayGiao, "2026-12-31"); assert.equal(m.NgayGiaoGoc, "2026-12-30"); assert.deepEqual(m.GiaoLaiTu, { Id: "id1", MaDon: "DH000001" }); assert.deepEqual(m.Dong, [{ SoLuong: 5 }]); assert.equal(m.TaoBoi, "u")
assert.deepEqual(chuyenChaySom({ Ngay: "2027-01-02" }, "2027-01-01", [1, 2]), { Ngay: "2027-01-01", SoChuyen: 3, NgayGoc: "2027-01-02" })
assert.equal(chuyenChaySom({ Ngay: "2027-01-02" }, "2027-01-01", [])!.SoChuyen, 1)
assert.equal(chuyenChaySom({ Ngay: "2027-01-01" }, "2027-01-01", [1]), null); assert.equal(chuyenChaySom({ Ngay: "2026-12-31" }, "2027-01-01", [1]), null)
console.log("giaoLaiLogic OK")
