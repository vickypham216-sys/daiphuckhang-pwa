import assert from "node:assert/strict"
import { chiaNopBu, conThieu, dsThieu } from "./nopBuLogic"
import { tinhSuaThu } from "./suaThuLogic"
const c = (id: string, Ngay: string, PhaiNop: number, SoNhan: number, DaBu?: number, TrangThai = "DaNop") => ({ id, Ngay, SoChuyen: 1, NopTien: { TrangThai, PhaiNop, SoNhan, DaBu } })
const ds = [c("b", "2026-12-20", 500, 300), c("a", "2026-12-18", 1000, 900), c("du", "2026-12-19", 100, 400), c("cho", "2026-12-17", 900, 0, 0, "ChoNop"), c("xong", "2026-12-16", 500, 400, 100)]
assert.deepEqual(ds.map((x) => conThieu(x.NopTien)), [200, 100, 0, 0, 0]); assert.equal(conThieu(null), 0)
assert.deepEqual(dsThieu(ds).map((x) => x.id), ["a", "b"])
assert.deepEqual(chiaNopBu(ds, 150, 300), [{ ChuyenId: "a", SoTien: 100 }, { ChuyenId: "b", SoTien: 50 }])
assert.deepEqual(chiaNopBu(ds, 50, 300), [{ ChuyenId: "a", SoTien: 50 }])
assert.match(chiaNopBu(ds, 301, 300) as string, /Chỉ còn thiếu 300/)
assert.match(chiaNopBu(ds, 100, 299) as string, /vừa thay đổi/)
for (const x of [0, -5, 1.5, "100", null]) assert.match(chiaNopBu(ds, x, 300) as string, /Nhập số/)
// Thiếu do gõ sai phiếu: sửa phiếu xuống đúng → hết thiếu, phần đã bù vẫn giữ trên chuyến.
const k = tinhSuaThu({ loai: "PhieuGiao", KhachHangId: "k", TienMat: 1000, ChuyenKhoan: 0, GhiNo: 0, ttCK: null, daGhiSo: true, vanPhong: false, NoTien: 0, nopTien: { ...c("a", "", 1000, 700).NopTien, DaBu: 100 }, PhanBo: [] },
  { TienMat: 800, ChuyenKhoan: 0 }, { xacNhanCK: false, nhanTien: false })
assert.ok(typeof k === "object" && k.nopTien); assert.equal(k.nopTien.DaBu, 100); assert.equal(conThieu(k.nopTien), 0)
console.log("nopBuLogic OK")
