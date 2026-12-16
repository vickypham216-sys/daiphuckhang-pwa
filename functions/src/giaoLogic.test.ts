import assert from "node:assert/strict"
import { chiaVo, coGiamGia, coTangGia, kiemTraPhieuGiao, phaiThu, tienCoc, tienHang, voThieu, type DongGiao, type VoGiao } from "./giaoLogic"

const binh: DongGiao = { SanPhamId: "b", Ten: "Bình 20L", DonVi: "Bình", CoVo: true, SoLuongDon: 10, SoLuong: 10, GiaDon: 25000, DonGia: 25000 }
const thung: DongGiao = { SanPhamId: "t", Ten: "Thùng", DonVi: "Thùng", CoVo: false, SoLuongDon: 2, SoLuong: 2, GiaDon: 90000, DonGia: 90000 }
const vo = (x: Partial<VoGiao> = {}): VoGiao => ({ SanPhamId: "b", Ten: "Bình 20L", VoThu: 10, NoVo: 0, CocVo: 0, GiaCocVo: 50000, ...x })
const p = (x: Partial<Parameters<typeof kiemTraPhieuGiao>[0]> = {}) => ({
  Dong: [binh, thung], Vo: [vo()], TT: { TienMat: 430000, ChuyenKhoan: 0, GhiNo: 0 },
  LyDoGiaoThieu: null, LyDoGiamGia: null, KhongGiao: false, taiCho: false, ...x,
})

assert.equal(tienHang([binh, thung]), 430000)
assert.equal(voThieu(10, 7), 3)
assert.equal(voThieu(10, 12), 0)
assert.equal(tienCoc([vo({ CocVo: 2 })]), 100000)
assert.equal(phaiThu([binh], [vo({ CocVo: 2 })]), 350000)

assert.equal(kiemTraPhieuGiao(p()), null)
// Trả tiền chia 3 cách
assert.equal(kiemTraPhieuGiao(p({ TT: { TienMat: 100000, ChuyenKhoan: 230000, GhiNo: 100000 } })), null)
assert.match(kiemTraPhieuGiao(p({ TT: { TienMat: 400000, ChuyenKhoan: 0, GhiNo: 0 } }))!, /phải bằng 430\.000/)
// Giao thiếu
const thieu = { ...binh, SoLuong: 8 }
assert.match(kiemTraPhieuGiao(p({ Dong: [thieu, thung], Vo: [vo({ VoThu: 8 })], TT: { TienMat: 380000, ChuyenKhoan: 0, GhiNo: 0 } }))!, /lý do/)
assert.equal(kiemTraPhieuGiao(p({ Dong: [thieu, thung], Vo: [vo({ VoThu: 8 })], TT: { TienMat: 380000, ChuyenKhoan: 0, GhiNo: 0 }, LyDoGiaoThieu: "Khách hết chỗ" })), null)
// Giảm giá
const giam = { ...binh, DonGia: 23000 }
assert.equal(coGiamGia([giam]), true)
assert.match(kiemTraPhieuGiao(p({ Dong: [giam, thung], TT: { TienMat: 410000, ChuyenKhoan: 0, GhiNo: 0 } }))!, /giảm giá/)
assert.equal(kiemTraPhieuGiao(p({ Dong: [giam, thung], TT: { TienMat: 410000, ChuyenKhoan: 0, GhiNo: 0 }, LyDoGiamGia: "Khách quen" })), null)
assert.match(kiemTraPhieuGiao(p({ Dong: [{ ...binh, DonGia: 30000 }, thung] }))!, /cao hơn/)
// Tăng giá (17/12/2026): có quyền doigia + lý do mới được.
const tang = { ...binh, DonGia: 30000 }
assert.equal(coTangGia([tang]), true)
assert.equal(coTangGia([{ ...tang, SoLuong: 0 }]), false)
assert.match(kiemTraPhieuGiao(p({ Dong: [tang, thung], TT: { TienMat: 480000, ChuyenKhoan: 0, GhiNo: 0 }, LyDoGiamGia: "x" }))!, /Tăng giá khi giao/)
assert.match(kiemTraPhieuGiao(p({ Dong: [tang, thung], TT: { TienMat: 480000, ChuyenKhoan: 0, GhiNo: 0 }, duocTangGia: true }))!, /tăng giá — cần ghi lý do/)
assert.equal(kiemTraPhieuGiao(p({ Dong: [tang, thung], TT: { TienMat: 480000, ChuyenKhoan: 0, GhiNo: 0 }, duocTangGia: true, LyDoGiamGia: "Đơn ghi sai giá" })), null)
// Vỏ thiếu: 10 giao, thu 7 → thiếu 3: 1 nợ + 2 cọc
assert.match(kiemTraPhieuGiao(p({ Vo: [vo({ VoThu: 7 })] }))!, /thiếu 3 vỏ/)
assert.equal(kiemTraPhieuGiao(p({ Vo: [vo({ VoThu: 7, NoVo: 1, CocVo: 2 })], TT: { TienMat: 530000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
assert.match(kiemTraPhieuGiao(p({ Vo: [vo({ VoThu: 7, CocVo: 3, GiaCocVo: 0 })] }))!, /chưa có giá cọc/)
// Trả vỏ cũ: thu 12 khi giao 10 → không thiếu
assert.equal(kiemTraPhieuGiao(p({ Vo: [vo({ VoThu: 12 })] })), null)
assert.match(kiemTraPhieuGiao(p({ Vo: [{ ...vo(), SanPhamId: "t", Ten: "Thùng" }] }))!, /không có vỏ/)

// VỎ CHUNG: một dòng VO. Giao 10 bình (có vỏ) + 2 thùng: thu 7 → nợ 3.
const vc = (x: Partial<VoGiao> = {}): VoGiao => ({ SanPhamId: "VO", Ten: "Vỏ", VoThu: 7, NoVo: 3, CocVo: 0, GiaCocVo: 0, ...x })
assert.equal(kiemTraPhieuGiao(p({ Vo: [vc()] })), null)
assert.match(kiemTraPhieuGiao(p({ Vo: [vc({ NoVo: 2 })] }))!, /Thiếu 3 vỏ/)
assert.match(kiemTraPhieuGiao(p({ Vo: [vc({ NoVo: 0, CocVo: 3 })] }))!, /Không thu cọc/)
assert.match(kiemTraPhieuGiao(p({ Vo: [vc(), vo()] }))!, /một dòng vỏ/)
// Thu dư (trả nợ cũ), kể cả khi lần này không giao bình nào có vỏ.
assert.equal(kiemTraPhieuGiao(p({ Vo: [vc({ VoThu: 12, NoVo: 0 })] })), null)
assert.equal(kiemTraPhieuGiao(p({ Dong: [thung], Vo: [vc({ VoThu: 4, NoVo: 0 })], TT: { TienMat: 180000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
// Không giao được
const khong = { Dong: [{ ...binh, SoLuong: 0 }, { ...thung, SoLuong: 0 }], Vo: [vo({ VoThu: 0 })], TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 0 }, KhongGiao: true }
assert.match(kiemTraPhieuGiao(p(khong))!, /lý do không giao/)
assert.equal(kiemTraPhieuGiao(p({ ...khong, LyDoGiaoThieu: "Khách vắng nhà" })), null)
assert.match(kiemTraPhieuGiao(p({ ...khong, KhongGiao: false, LyDoGiaoThieu: "x" }))!, /Không giao được/)
// Đơn tại chỗ
const tc = { ...binh, SoLuongDon: 0, SoLuong: 3 }
assert.equal(kiemTraPhieuGiao(p({ taiCho: true, Dong: [tc], Vo: [vo({ VoThu: 3 })], TT: { TienMat: 75000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
// Khách báo đơn bị ghi sai
assert.match(kiemTraPhieuGiao(p({ KhachBaoSai: true }))!, /khách nói đã đặt gì/)
assert.equal(kiemTraPhieuGiao(p({ KhachBaoSai: true, KhachNoiDaDat: "Khách đặt 12 bình" })), null)
assert.match(kiemTraPhieuGiao(p({ KhachBaoSai: true, KhachNoiDaDat: "x", taiCho: true }))!, /tại chỗ/)

// CỌC NHƯ MIA (14/12/2026). chiaVo(giao, thu, đang nợ, tick nợ, giá cọc)
assert.deepEqual(chiaVo(10, 2, 0, false, 50000), { NoVo: 0, CocVo: 8, TraNoVo: 0, HoanCocVo: 0, GiaCocVo: 50000 })
assert.deepEqual(chiaVo(10, 2, 0, true, 50000), { NoVo: 8, CocVo: 0, TraNoVo: 0, HoanCocVo: 0, GiaCocVo: 50000 })
// Trả dư 5, đang nợ 2 → xoá 2 nợ, hoàn cọc 3; tick không tác dụng
assert.deepEqual(chiaVo(0, 5, 2, true, 50000), { NoVo: 0, CocVo: 0, TraNoVo: 2, HoanCocVo: 3, GiaCocVo: 50000 })
assert.deepEqual(chiaVo(0, 5, -4, false, 50000), { NoVo: 0, CocVo: 0, TraNoVo: 0, HoanCocVo: 5, GiaCocVo: 50000 })
// Chưa có giá cọc → như cũ
assert.deepEqual(chiaVo(10, 2, 0, false, 0), { NoVo: 8, CocVo: 0, TraNoVo: 0, HoanCocVo: 0, GiaCocVo: 0 })
assert.deepEqual(chiaVo(0, 5, 0, false, 0), { NoVo: 0, CocVo: 0, TraNoVo: 5, HoanCocVo: 0, GiaCocVo: 0 })
const vm = (x: Partial<VoGiao>): VoGiao => ({ SanPhamId: "VO", Ten: "Vỏ", VoThu: 10, NoVo: 0, CocVo: 0, GiaCocVo: 50000, TraNoVo: 0, HoanCocVo: 0, ...x })
// Thiếu 3 thu cọc: 430k + 150k
assert.equal(kiemTraPhieuGiao(p({ Vo: [vm({ VoThu: 7, CocVo: 3 })], TT: { TienMat: 580000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
assert.match(kiemTraPhieuGiao(p({ Vo: [vm({ VoThu: 7, CocVo: 3, GiaCocVo: 0 })] }))!, /giá cọc/)
// Dư 4 (thu 14): trừ nợ 1, hoàn 3 → 430k − 150k = 280k
assert.equal(tienCoc([vm({ VoThu: 14, TraNoVo: 1, HoanCocVo: 3 })]), -150000)
assert.equal(kiemTraPhieuGiao(p({ Vo: [vm({ VoThu: 14, TraNoVo: 1, HoanCocVo: 3 })], TT: { TienMat: 280000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
assert.match(kiemTraPhieuGiao(p({ Vo: [vm({ VoThu: 14, TraNoVo: 1, HoanCocVo: 2 })], TT: { TienMat: 330000, ChuyenKhoan: 0, GhiNo: 0 } }))!, /Dư 4 vỏ/)
// Chỉ thu vỏ, không mua gì có vỏ: 2 thùng 180k, trả 6 vỏ hoàn cọc 300k → trả lại khách 120k
const tra6 = { Dong: [thung], Vo: [vm({ VoThu: 6, HoanCocVo: 6 })] }
assert.equal(kiemTraPhieuGiao(p({ ...tra6, TT: { TienMat: -120000, ChuyenKhoan: 0, GhiNo: 0 } })), null)
assert.equal(kiemTraPhieuGiao(p({ ...tra6, TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: -120000 } })), null)
assert.match(kiemTraPhieuGiao(p({ ...tra6, TT: { TienMat: -100000, ChuyenKhoan: 0, GhiNo: -20000 } }))!, /trả lại khách 120\.000/)
assert.match(kiemTraPhieuGiao(p({ TT: { TienMat: -10, ChuyenKhoan: 0, GhiNo: 430010 } }))!, /không âm/)

console.log("giaoLogic: OK")
