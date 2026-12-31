import assert from "node:assert/strict"
import { chuanSoVAT, docCanVAT, docNgayBan, docBanKho, doiKhoKhiSua, lapBanKho, nopTienQuay, tinhHuyBanKho, type BanKhoVao } from "./banKhoLogic"

const sp = { b: { Ten: "Bình", DonVi: "Bình", CoVo: true, GiaBan: 50000 }, t: { Ten: "Thùng", DonVi: "Thùng", CoVo: false, GiaBan: 90000 } }
const o = { sp, khachId: "k", dangNoVo: 0, giaCoc: 50000, duocTangGia: false }
const vao = (x: Partial<BanKhoVao>): BanKhoVao => ({ Dong: [{ SanPhamId: "b", SoLuong: 4, DonGia: 50000 }], VoThu: 4, KhachNoVo: false, TT: { TienMat: 200000, ChuyenKhoan: 0, GhiNo: 0 }, LyDoGiamGia: null, ...x })
const lap = (x: Partial<BanKhoVao>, y: Partial<typeof o> | { khachId: null } = {}) => { const r = lapBanKho(vao(x), { ...o, ...y }); assert.ok(typeof r !== "string", String(r)); return r }

// Ngày bán: trống = hôm nay, lùi tối đa 31 ngày, không tương lai
for (const [v, kq] of [[undefined, "2027-01-01"], [null, "2027-01-01"], ["2027-01-01", "2027-01-01"], ["2026-12-30", "2026-12-30"], ["2026-12-01", "2026-12-01"], ["2026-11-30", null], ["2027-01-02", null], ["2026-02-30", null], ["30/12/2026", null], [5, null]] as const)
  assert.equal(docNgayBan(v, "2027-01-01"), kq)
// Đọc dữ liệu vào
assert.equal(typeof docBanKho({ Dong: [] }), "string")
assert.equal(typeof docBanKho({ ...vao({}), Dong: [{ SanPhamId: "b", SoLuong: 0, DonGia: 1 }] }), "string")
assert.equal(typeof docBanKho({ ...vao({}), Dong: [{ SanPhamId: "b", SoLuong: 1, DonGia: 1 }, { SanPhamId: "b", SoLuong: 1, DonGia: 1 }] }), "string")
assert.equal(typeof docBanKho({ ...vao({}), VoThu: -1 }), "string")
assert.deepEqual(docBanKho(vao({})), vao({}))

// Đủ vỏ, tiền mặt đủ
const a = lap({}); assert.equal(a.PhaiThu, 200000); assert.equal(a.Dong[0].GiaDon, 50000)
// Thiếu 2 vỏ → cọc 100k phải nằm trong tiền; sai tiền thì từ chối
assert.match(lapBanKho(vao({ VoThu: 2 }), o) as string, /300\.000/)
const c = lap({ VoThu: 2, TT: { TienMat: 300000, ChuyenKhoan: 0, GhiNo: 0 } }); assert.equal(c.TienCoc, 100000); assert.equal(c.Vo[0].CocVo, 2)
// Khách lẻ: không nợ tiền, không nợ vỏ
assert.match(lapBanKho(vao({ TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 200000 } }), { ...o, khachId: null }) as string, /Khách lẻ không ghi nợ/)
assert.match(lapBanKho(vao({ VoThu: 2, KhachNoVo: true }), { ...o, khachId: null }) as string, /Khách lẻ không nợ vỏ/)
// Giảm giá cần lý do, tăng giá cần quyền, sản phẩm lạ bị chặn
const giam = { Dong: [{ SanPhamId: "b", SoLuong: 4, DonGia: 45000 }], TT: { TienMat: 180000, ChuyenKhoan: 0, GhiNo: 0 } }
assert.match(lapBanKho(vao(giam), o) as string, /lý do/); assert.equal(lap({ ...giam, LyDoGiamGia: "quen" }).CoGiamGia, true)
assert.match(lapBanKho(vao({ Dong: [{ SanPhamId: "b", SoLuong: 4, DonGia: 60000 }], TT: { TienMat: 240000, ChuyenKhoan: 0, GhiNo: 0 }, LyDoGiamGia: "x" }), o) as string, /cao hơn/)
assert.match(lapBanKho(vao({ Dong: [{ SanPhamId: "z", SoLuong: 1, DonGia: 1 }] }), o) as string, /danh mục/)

assert.deepEqual(nopTienQuay(5), { TrangThai: "ChoNop", PhaiNop: 5 }); assert.equal(nopTienQuay(0).TrangThai, "KhongCo")
assert.deepEqual(doiKhoKhiSua([{ SanPhamId: "b", SoLuong: 4 }, { SanPhamId: "t", SoLuong: 1 }], [{ SanPhamId: "b", SoLuong: 6 }, { SanPhamId: "t", SoLuong: 1 }]), { b: -2 })

// Huỷ: chưa nộp → trả tiền mặt từ quầy, công nợ chỉ đảo phần đã ghi
const no = { KhachHangId: "k", TenKhach: "K", ...lap({ VoThu: 2, KhachNoVo: true, TT: { TienMat: 50000, ChuyenKhoan: 0, GhiNo: 150000 } }), CK: null }
assert.deepEqual(tinhHuyBanKho(no, false), { NoTien: -150000, NoVo: -2, CocVo: 0, TienCoc: 0, TraKho: { b: 4 }, VoTra: 2, TraTienMat: 50000 })
// Đã nộp → công ty nợ khách; khách lẻ thì không huỷ được
const dn = tinhHuyBanKho(no, true); assert.ok(typeof dn !== "string"); assert.equal(dn.NoTien, -200000); assert.equal(dn.TraTienMat, 0)
assert.equal(typeof tinhHuyBanKho({ ...no, ...lap({}, { khachId: null }), KhachHangId: null }, true), "string")
// CK chờ xác nhận: không đụng nợ; đã xác nhận: trừ vào nợ
const ck = { KhachHangId: "k", TenKhach: "K", ...lap({ TT: { TienMat: 0, ChuyenKhoan: 200000, GhiNo: 0 } }) }
const c1 = tinhHuyBanKho({ ...ck, CK: { TrangThai: "ChoXacNhan" } }, false), c2 = tinhHuyBanKho({ ...ck, CK: { TrangThai: "DaXacNhan" } }, false)
assert.ok(typeof c1 !== "string" && typeof c2 !== "string"); assert.equal(c1.NoTien, 0); assert.equal(c2.NoTien, -200000)

assert.equal(chuanSoVAT(" 1c26tdp 00000123 "), "1C26TDP 00000123"); assert.equal(chuanSoVAT(""), ""); assert.equal(chuanSoVAT("<b>"), null); assert.equal(chuanSoVAT(5), null)
assert.deepEqual(docCanVAT(true, " CTY A "), { CanVAT: true, TTVat: "CTY A" }); assert.deepEqual(docCanVAT(true, "  "), { CanVAT: true, TTVat: null })
assert.deepEqual(docCanVAT(false, "CTY A"), { CanVAT: false, TTVat: null }); assert.deepEqual(docCanVAT("x", 5), { CanVAT: false, TTVat: null })
assert.equal(docCanVAT(true, "a".repeat(400)).TTVat?.length, 300)
console.log("banKhoLogic: OK")
