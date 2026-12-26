import assert from 'node:assert/strict'
import { tomTatNhap, type DongNhapTT } from '../src/lib/nhapKho'

const binh: DongNhapTT = { SanPhamId: 'b', Ten: 'Bình 20L', DonVi: 'Bình', CoVo: true, SoLuong: 100, DonGia: 12000, VoTra: 88 }
const thung: DongNhapTT = { SanPhamId: 't', Ten: 'Thùng', DonVi: 'Thùng', CoVo: false, SoLuong: 10, DonGia: 90000, VoTra: 0 }
const ton = new Map([['b', 20]])
const gan = [
  { id: 'p1', Ngay: '2026-12-01', Dong: [{ SanPhamId: 'b', SoLuong: 100, DonGia: 11000 }] },
  { id: 'p2', Ngay: '2026-12-05', Dong: [{ SanPhamId: 'b', SoLuong: 80, DonGia: 12000 }] },
]

// Bình thường: không cảnh báo; vỏ chung: nhận 100 bình có vỏ, trả 88 → nợ +12; kho vỏ 90 → 2; hàng đầy 120.
const a = tomTatNhap([binh, thung], ton, 90, gan)
assert.deepEqual(a.dong[0].canhBao, [])
assert.equal(a.dong[0].daySau, 120)
assert.equal(a.dong[0].thanhTien, 1_200_000)
assert.deepEqual(a.vo, { coVo: 100, tra: 88, noThem: 12, khoSau: 2, canhBao: [] })

// Dư số 0: 1000 ≥ 3 × 100 → cảnh báo.
assert.match(tomTatNhap([{ ...binh, SoLuong: 1000 }], ton, 90, gan).dong[0].canhBao.join(), /gấp 10 lần.*dư số 0/)
// Giá lấy lần GẦN NHẤT (12.000, không phải 11.000): 15.000 lệch > 20%; 13.000 thì không.
assert.match(tomTatNhap([{ ...binh, DonGia: 15000 }], ton, 90, gan).dong[0].canhBao.join(), /Giá khác lần nhập trước \(12\.000đ\)/)
assert.deepEqual(tomTatNhap([{ ...binh, DonGia: 13000 }], ton, 90, gan).dong[0].canhBao, [])
// Chưa giá; không trả vỏ (cảnh báo ở phần vỏ chung).
const c = tomTatNhap([{ ...binh, DonGia: null, VoTra: 0 }], ton, 90, gan)
assert.match(c.dong[0].canhBao.join(), /Chưa có giá/)
assert.match(c.vo.canhBao.join(), /Không trả vỏ/)
// Chỉ nhập hàng không vỏ: không cảnh báo vỏ.
assert.deepEqual(tomTatNhap([thung], ton, 90, gan).vo.canhBao, [])
// Sản phẩm mới chưa từng nhập: không cảnh báo số lượng.
assert.deepEqual(tomTatNhap([{ ...binh, SanPhamId: 'moi' }], ton, 90, gan).dong[0].canhBao, [])

// Đang sửa phiếu p2 (80/70 → 90/80): kho sau trừ phiếu cũ; bỏ p2 khỏi lịch sử.
const s = tomTatNhap([{ ...binh, SoLuong: 90, VoTra: 80 }], ton, 10, gan, { id: 'p2', Dong: [{ ...binh, SoLuong: 80, VoTra: 70 }] })
assert.equal(s.dong[0].daySau, 30)
assert.equal(s.vo.khoSau, 0)
assert.deepEqual(s.dong[0].canhBao, []) // giá so với p1 (11.000): lệch 9% → không cảnh báo

// Hàng mượn: không đòi giá, không tính vỏ.
const mu = tomTatNhap([{ ...binh, SoLuong: 50, DonGia: null, VoTra: 0, Muon: true }], ton, 90, gan)
assert.deepEqual([mu.dong[0].canhBao, mu.vo.canhBao, mu.vo.coVo, mu.vo.noThem], [[], [], 0, 0])
console.log('kiemTraNhapKho: OK')
