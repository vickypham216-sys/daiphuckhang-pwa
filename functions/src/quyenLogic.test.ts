import assert from "node:assert/strict"
import { BO_CUC_QUYEN, MAC_DINH, MA_QUYEN, chuanQuyen, thayDoiQuyen, tinhQuyen } from "./quyenLogic"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const ds = (x: { ds: Set<string> }) => [...x.ds].sort()
// Admin luôn đủ; ngưng = không gì
assert.equal(tinhQuyen({ VaiTro: "Admin" }, ["x"]).ds.size, MA_QUYEN.length)
assert.equal(tinhQuyen({ VaiTro: "Admin", TrangThai: "Inactive" }, null).nguon, "khong")
// Ba tầng
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales" }, null)), ["donhang", "huydon", "khach", "ngungkhach", "suadon", "suakhach"])
assert.equal(tinhQuyen({ VaiTro: "Sales" }, null).nguon, "macdinh")
// Mảng lưu trước ngày tách: mã cũ kéo theo mã mới; lưu sau (có dấu) thì đúng như tick
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales" }, ["donhang"])), ["donhang", "huydon", "suadon"])
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales" }, ["donhang", "tachquyen"])), ["donhang"])
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales", Quyen: ["khach", "kho"] }, null)), ["khach", "kho", "ngungkhach", "suakhach"])
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales", Quyen: ["khach", "suakhach", "tachquyen"] }, null)), ["khach", "suakhach"])
assert.deepEqual(ds(tinhQuyen({ VaiTro: "Sales", Quyen: ["kho"] }, ["donhang"])), ["kho"])
assert.equal(tinhQuyen({ VaiTro: "Sales", Quyen: [] }, ["donhang"]).ds.size, 0)
assert.equal(tinhQuyen({ VaiTro: "Sales", Quyen: null }, ["donhang"]).nguon, "vaitro")
assert.equal(tinhQuyen({ VaiTro: "La" }, null).nguon, "khong")
assert.deepEqual(chuanQuyen(["xe", "donhang", "bay", "xe"]), ["donhang", "xe", "tachquyen"])
assert.deepEqual(thayDoiQuyen(["donhang", "suadon", "khach", "tachquyen"], ["donhang", "kho", "tachquyen"]), [{ Truong: "Thêm quyền", Cu: "", Moi: "Xem kho" }, { Truong: "Bỏ quyền", Cu: "Sửa đơn, Thêm khách", Moi: "" }])
// Lưu lần đầu sau ngày tách mà không đổi gì → không ra dòng nhật ký giả
assert.deepEqual(thayDoiQuyen(["donhang"], chuanQuyen(["donhang", "suadon", "huydon"])), [])

// Bản sao bảng mặc định trong firestore.rules phải khớp từng chữ
const rules = readFileSync(join(__dirname, "../../firestore.rules"), "utf8")
const m = rules.match(/function macDinhQuyen\(vt\) \{\s*return (\{[\s\S]*?\})\.get\(vt, \[\]\);/)
assert.ok(m, "Không thấy macDinhQuyen trong firestore.rules")
const banRules = JSON.parse(m[1].replace(/'/g, '"'))
assert.deepEqual(banRules, MAC_DINH, "Bảng quyền mặc định trong firestore.rules lệch với quyenLogic.ts")
for (const ma of rules.match(/coQuyen\('([a-z]+)'\)/g) ?? []) assert.ok(MA_QUYEN.includes(ma.slice(9, -2)), `rules dùng mã quyền lạ ${ma}`)
console.log("quyenLogic: OK")

// Bố cục màn Phân quyền: mỗi mã đúng một ô.
{
  const o = BO_CUC_QUYEN.flatMap((p) => p.nhom.flatMap((n) => n.o.map((x) => x.ma)))
  assert.deepEqual([...o].sort(), [...MA_QUYEN].sort(), "BO_CUC_QUYEN phải có đủ mọi mã quyền")
  assert.equal(new Set(o).size, o.length, "BO_CUC_QUYEN có mã lặp")
}
