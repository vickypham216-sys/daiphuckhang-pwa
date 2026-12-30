import assert from "node:assert/strict"
import { apDauKy, docBang, docSoExcel, tieuDe, timKhach } from "./dauKyLogic"

assert.deepEqual(tieuDe(), ["Tên khách", "SĐT", "Địa chỉ", "Nợ tiền", "Nợ vỏ"])
assert.equal(docSoExcel("1.250.000"), 1250000)
assert.equal(docSoExcel("1,250,000đ"), 1250000)
assert.equal(docSoExcel(""), 0)
assert.ok(Number.isNaN(docSoExcel("abc")))

const bang = [
  "Tên khách\tSĐT\tĐịa chỉ\tNợ tiền\tNợ vỏ",
  "Tạp hoá A\t912345678\t1 Lê Lợi\t1.200.000\t5",
  "Quán B\t0901 111 222\t\t\t",
  "",
  "Lỗi C\tabc\t\t1\t",
  "Lỗi D\t\t\txyz\t",
  "\t0909\t",
  "Lỗi E\t\t\t\tba",
].join("\n")
const r = docBang(bang)
assert.deepEqual(r.dong, [
  { Ten: "Tạp hoá A", SoDienThoai: "0912345678", DiaChi: "1 Lê Lợi", NoTien: 1200000, NoVo: { VO: 5 }, CocVo: {}, TienCoc: 0 },
  { Ten: "Quán B", SoDienThoai: "0901111222", DiaChi: null, NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 },
])
assert.deepEqual(r.loi.map((x) => x.so), [5, 6, 7, 8])
assert.match(r.loi[1].loi, /Nợ tiền/)
assert.match(r.loi[3].loi, /Nợ vỏ/)

// Đầu kỳ cộng vào phần đã phát sinh; sửa đầu kỳ không mất phát sinh. Dữ liệu cũ theo sản phẩm gộp về VO.
const dk1 = { NoTien: 1000, NoVo: { b: 5 }, CocVo: {}, TienCoc: 0 }
const sau1 = apDauKy({ NoTien: 200, NoVo: { b: 1, c: 2 }, CocVo: {}, TienCoc: 0 }, undefined, dk1)
assert.deepEqual(sau1, { NoTien: 1200, NoVo: { VO: 8 }, CocVo: {}, TienCoc: 0 })
const dk2 = { NoTien: 500, NoVo: { VO: 1 }, CocVo: {}, TienCoc: 0 }
assert.deepEqual(apDauKy(sau1, dk1, dk2), { NoTien: 700, NoVo: { VO: 4 }, CocVo: {}, TienCoc: 0 })

const ds = [{ id: "1", Ten: "Tạp hoá A", SoDienThoai: "0912345678" }, { id: "2", Ten: "Quán B" }, { id: "3", Ten: "Quán B" }, { id: "4", Ten: "Cty C" }]
assert.deepEqual(timKhach({ Ten: "Khác", SoDienThoai: "0912345678" }, ds), { id: "1" })
assert.deepEqual(timKhach({ Ten: " cty c ", SoDienThoai: null }, ds), { id: "4" })
assert.deepEqual(timKhach({ Ten: "Quán B", SoDienThoai: null }, ds), { nhieu: true })
assert.equal(timKhach({ Ten: "Mới", SoDienThoai: null }, ds), null)
assert.deepEqual(timKhach({ Ten: "Duy", SoDienThoai: null }, [{ id: "1", Ten: "DUY" }, { id: "2", Ten: "Duy", GopVao: "1" }]), { id: "1" })
console.log("dauKyLogic: OK")
