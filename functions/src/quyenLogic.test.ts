import assert from "node:assert/strict"
import { MAC_DINH, MA_QUYEN, chuanQuyen, thayDoiQuyen, tinhQuyen } from "./quyenLogic"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const ds = (x: { ds: Set<string> }) => [...x.ds].sort()
// Admin luôn đủ; ngưng = không gì
assert.equal(tinhQuyen({ VaiTro: "Admin" }, ["x"]).ds.size, MA_QUYEN.length)
assert.equal(tinhQuyen({ VaiTro: "Admin", TrangThai: "Inactive" }, null).nguon, "khong")
// Ba tầng
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales" }, null)), ["donhang", "khach"])
assert.equal(tinhQuyen({ VaiTro: "Sales" }, null).nguon, "macdinh")
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales" }, ["donhang"])), ["donhang"])
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales", Quyen: ["kho"] }, ["donhang"])), ["kho"])
assert.equal(tinhQuyen({ VaiTro: "Sales", Quyen: [] }, ["donhang"]).ds.size, 0)
assert.equal(tinhQuyen({ VaiTro: "Sales", Quyen: null }, ["donhang"]).nguon, "vaitro")
assert.equal(tinhQuyen({ VaiTro: "La" }, null).nguon, "khong")
assert.deepEqual(chuanQuyen(["xe", "donhang", "bay", "xe"]), ["donhang", "xe"])
assert.deepEqual(thayDoiQuyen(["donhang", "khach"], ["donhang", "kho"]), [{ Truong: "Thêm quyền", Cu: "", Moi: "Xem kho" }, { Truong: "Bỏ quyền", Cu: "Khách hàng", Moi: "" }])

// Bản sao bảng mặc định trong firestore.rules phải khớp từng chữ
const rules = readFileSync(join(__dirname, "../../firestore.rules"), "utf8")
const m = rules.match(/function macDinhQuyen\(vt\) \{\s*return (\{[\s\S]*?\})\.get\(vt, \[\]\);/)
assert.ok(m, "Không thấy macDinhQuyen trong firestore.rules")
const banRules = JSON.parse(m[1].replace(/'/g, '"'))
assert.deepEqual(banRules, MAC_DINH, "Bảng quyền mặc định trong firestore.rules lệch với quyenLogic.ts")
for (const ma of rules.match(/coQuyen\('([a-z]+)'\)/g) ?? []) assert.ok(MA_QUYEN.includes(ma.slice(9, -2)), `rules dùng mã quyền lạ ${ma}`)
console.log("quyenLogic: OK")
