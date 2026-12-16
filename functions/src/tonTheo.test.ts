import assert from "node:assert/strict"
import { dongTheoTon, gopTheoTon, idTon, lapBangTon } from "./tonTheo"

const b = lapBangTon([
  { id: "lv" }, { id: "km", TonTheo: "lv" },
  { id: "tu", TonTheo: "tu" }, // tự trỏ → bỏ
  { id: "x", TonTheo: "khongco" }, // gốc không có → bỏ
  { id: "c1", TonTheo: "km" }, // chuỗi → bỏ
  { id: "rong", TonTheo: "" },
])
assert.deepEqual(b, { km: "lv" })
assert.equal(idTon(b, "km"), "lv")
assert.equal(idTon(b, "lv"), "lv")
assert.deepEqual(gopTheoTon({ lv: 30, km: 3, t: 2 }, b), { lv: 33, t: 2 })
assert.deepEqual(gopTheoTon(undefined, b), {})
assert.deepEqual(dongTheoTon([{ SanPhamId: "km", SoLuong: 3 }, { SanPhamId: "lv", SoLuong: 30 }], b),
  [{ SanPhamId: "lv", SoLuong: 3 }, { SanPhamId: "lv", SoLuong: 30 }])
console.log("tonTheo: OK")
