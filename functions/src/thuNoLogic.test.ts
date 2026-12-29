import assert from "node:assert/strict"
import { apPhieuThu, docNgayThu, docPhanBo, kiemTraPhieuThu, tacDongChuyen, tienHoanCoc, type CongNo, type PhieuThuSo } from "./thuNoLogic"

const no: CongNo = { NoTien: 500000, NoVo: { b: 4 }, CocVo: { b: 2 }, TienCoc: 100000 }
const gia = { b: 50000 }
const p = (x: Partial<PhieuThuSo>): PhieuThuSo => ({ TienMat: 0, ChuyenKhoan: 0, TraVo: {}, HoanCocVo: {}, TienHoanCoc: 0, ...x })

assert.equal(kiemTraPhieuThu(p({ TienMat: 300000, ChuyenKhoan: 200000 }), no, gia), null)
assert.match(kiemTraPhieuThu(p({ TienMat: 600000 }), no, gia)!, /chỉ đang nợ 500\.000/)
assert.match(kiemTraPhieuThu(p({}), no, gia)!, /chưa có gì/)
assert.equal(kiemTraPhieuThu(p({ TraVo: { b: 4 } }), no, gia), null)
assert.match(kiemTraPhieuThu(p({ TraVo: { b: 5 } }), no, gia)!, /4 vỏ/)
assert.equal(kiemTraPhieuThu(p({ HoanCocVo: { b: 1 }, TienHoanCoc: 50000 }), no, gia), null)
assert.match(kiemTraPhieuThu(p({ HoanCocVo: { b: 1 }, TienHoanCoc: 40000 }), no, gia)!, /50\.000/)
assert.match(kiemTraPhieuThu(p({ HoanCocVo: { b: 3 }, TienHoanCoc: 100000 }), no, gia)!, /2 vỏ đang cọc/)
assert.match(kiemTraPhieuThu(p({ TienMat: 1.5 }), no, gia)!, /nguyên/)
// Giá cọc tăng sau khi khách cọc: hoàn không vượt số đang giữ.
assert.equal(tienHoanCoc({ b: 2 }, { b: 70000 }, 100000), 100000)

assert.deepEqual(apPhieuThu(no, p({ TienMat: 200000, ChuyenKhoan: 100000, TraVo: { b: 4 }, HoanCocVo: { b: 1 }, TienHoanCoc: 50000 })),
  { NoTien: 200000, NoVo: {}, CocVo: { VO: 1 }, TienCoc: 50000 })
assert.deepEqual(tacDongChuyen(p({ TienMat: 200000, TraVo: { b: 3 }, HoanCocVo: { b: 1 }, TienHoanCoc: 50000 })), { TienMat: 150000, VoRong: { VO: 4 } })

// VỎ CHUNG: nợ cũ theo 2 sản phẩm {a: 3, b: 4} = 7 vỏ; khách trả 6 vỏ (khoá VO) được, 8 thì không.
const no2: CongNo = { NoTien: 0, NoVo: { a: 3, b: 4 }, CocVo: {}, TienCoc: 0 }
assert.equal(kiemTraPhieuThu(p({ TraVo: { VO: 6 } }), no2, {}), null)
assert.match(kiemTraPhieuThu(p({ TraVo: { VO: 8 } }), no2, {})!, /chỉ đang nợ 7 vỏ/)
assert.deepEqual(apPhieuThu(no2, p({ TraVo: { VO: 6 } })).NoVo, { VO: 1 })
// Sổ cọc âm (28/12/2026: khách nợ 79 vỏ, cọc −28): vẫn thu tiền / thu vỏ được, chỉ chặn hoàn cọc.
const am: CongNo = { NoTien: 4876000, NoVo: { VO: 79 }, CocVo: { VO: -28 }, TienCoc: -1400000 }
assert.equal(kiemTraPhieuThu(p({ ChuyenKhoan: 4876000 }), am, {}), null)
assert.equal(kiemTraPhieuThu(p({ TraVo: { VO: 79 } }), am, {}), null)
assert.match(kiemTraPhieuThu(p({ HoanCocVo: { VO: 1 } }), am, {})!, /0 vỏ đang cọc/)
assert.deepEqual(apPhieuThu(am, p({ ChuyenKhoan: 4876000 })), { NoTien: 0, NoVo: { VO: 79 }, CocVo: { VO: -28 }, TienCoc: -1400000 })
// Phân bổ vào hoá đơn (người thu chọn).
assert.deepEqual(docPhanBo(null, 100), [])
assert.deepEqual(docPhanBo([{ HoaDonId: "h1", Ma: "HD1", SoTien: 60 }, { HoaDonId: "", Ma: "Nợ đầu kỳ", SoTien: 40 }, { HoaDonId: "h3", SoTien: 0 }], 100),
  [{ HoaDonId: "h1", Ma: "HD1", SoTien: 60 }, { HoaDonId: "", Ma: "Nợ đầu kỳ", SoTien: 40 }])
assert.match(docPhanBo([{ HoaDonId: "h1", SoTien: 101 }], 100) as string, /nhiều hơn tiền thu/)
assert.match(docPhanBo([{ HoaDonId: "h1", SoTien: 10 }, { HoaDonId: "h1", SoTien: 10 }], 100) as string, /hai lần/)
assert.match(docPhanBo([{ HoaDonId: "h1", SoTien: -5 }], 100) as string, /không hợp lệ/)
assert.match(docPhanBo("x", 100) as string, /không hợp lệ/)
// Ngày thanh toán.
const H = "2026-12-24"
assert.deepEqual(docNgayThu(undefined, H, H), { ngay: H }); assert.deepEqual(docNgayThu("", H, "2026-12-20"), { ngay: "2026-12-20" })
assert.deepEqual(docNgayThu("2026-12-21", H, H), { ngay: "2026-12-21" }); assert.deepEqual(docNgayThu(H, H, H), { ngay: H })
for (const [v, re] of [["2026-12-25", /sau hôm nay/], ["2026-02-30", /không hợp lệ/], ["21/12/2026", /không hợp lệ/], [5, /không hợp lệ/], ["2025-12-21", /một năm/]] as const)
  assert.match((docNgayThu(v, H, H) as { loi: string }).loi, re)
console.log("thuNoLogic: OK")
