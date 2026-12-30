import assert from "node:assert/strict"
import { dienKhach, gopCongNo, loiGopKhach } from "./gopKhachLogic"
import { tongVo, voMap } from "./vo"

const a = { Ten: "A", TrangThai: "Active" }, b = { Ten: "B", TrangThai: "Inactive" }
assert.equal(loiGopKhach("a", a, "b", b), null)
assert.match(loiGopKhach("a", a, "a", a)!, /khác nhau/)
assert.match(loiGopKhach("b", b, "a", a)!, /ngưng dùng/)
assert.match(loiGopKhach("a", { ...a, GopVao: "c" }, "b", b)!, /đã được gộp/)
assert.match(loiGopKhach("a", a, "b", { ...b, GopVao: "c" })!, /đã được gộp/)
assert.equal(loiGopKhach("a", a, "b", { ...b, GopVao: "a" }), null) // gộp nốt chứng từ về muộn
assert.match(loiGopKhach("a", { ...a, KhongCocVo: true }, "b", b)!, /không tính cọc/)
assert.deepEqual(dienKhach({ SoDienThoai: "", MaSoThue: "1" }, { SoDienThoai: "09", TenXuatHD: "CTY", GhiChu: "g", DiaChi: "x" }), { SoDienThoai: "09", GhiChu: "g" })
assert.deepEqual(dienKhach({}, { TenXuatHD: "CTY", MaSoThue: "2" }), { TenXuatHD: "CTY", MaSoThue: "2" })
const kq = gopCongNo({ NoTien: 100, NoVo: voMap(3), CocVo: voMap(-1), TienCoc: 5, DauKy: { NoTien: 40, NoVo: voMap(1), CocVo: {}, TienCoc: 0 } }, { NoTien: -30, NoVo: voMap(2), CocVo: voMap(4), TienCoc: 7 })
assert.deepEqual([kq.NoTien, tongVo(kq.NoVo), tongVo(kq.CocVo), kq.TienCoc, kq.DauKy!.NoTien, tongVo(kq.DauKy!.NoVo)], [70, 5, 3, 12, 40, 1])
assert.equal("DauKy" in gopCongNo({ NoTien: 1 }, undefined), false)
console.log("gopKhachLogic OK")
