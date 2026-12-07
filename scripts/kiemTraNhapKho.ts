import assert from 'node:assert/strict'
import { tomTatNhap, type DongNhapTT } from '../src/lib/nhapKho'

const binh: DongNhapTT = { SanPhamId: 'b', Ten: 'Bình 20L', DonVi: 'Bình', CoVo: true, SoLuong: 100, DonGia: 12000, VoTra: 88 }
const ton = new Map([['b', { Day: 20, VoRong: 90 }]])
const gan = [
  { id: 'p1', Ngay: '2026-12-01', Dong: [{ SanPhamId: 'b', SoLuong: 100, DonGia: 11000 }] },
  { id: 'p2', Ngay: '2026-12-05', Dong: [{ SanPhamId: 'b', SoLuong: 80, DonGia: 12000 }] },
]

// Bình thường: không cảnh báo; nợ vỏ +12; kho sau 120 đầy / 2 vỏ.
const [a] = tomTatNhap([binh], ton, gan)
assert.deepEqual(a.canhBao, [])
assert.equal(a.noVo, 12)
assert.deepEqual(a.sau, { Day: 120, VoRong: 2 })
assert.equal(a.thanhTien, 1_200_000)

// Dư số 0: 1000 ≥ 3 × 100 → cảnh báo.
assert.match(tomTatNhap([{ ...binh, SoLuong: 1000 }], ton, gan)[0].canhBao.join(), /gấp 10 lần.*dư số 0/)
// Giá lấy lần GẦN NHẤT (12.000, không phải 11.000): 15.000 lệch > 20%; 13.000 thì không.
assert.match(tomTatNhap([{ ...binh, DonGia: 15000 }], ton, gan)[0].canhBao.join(), /Giá khác lần nhập trước \(12\.000đ\)/)
assert.deepEqual(tomTatNhap([{ ...binh, DonGia: 13000 }], ton, gan)[0].canhBao, [])
// Chưa giá, không trả vỏ.
const c = tomTatNhap([{ ...binh, DonGia: null, VoTra: 0 }], ton, gan)[0].canhBao.join()
assert.match(c, /Chưa có giá/)
assert.match(c, /Không trả vỏ/)
// Sản phẩm mới chưa từng nhập: không cảnh báo số lượng.
assert.deepEqual(tomTatNhap([{ ...binh, SanPhamId: 'moi' }], ton, gan)[0].canhBao, [])

// Đang sửa phiếu p2 (80/70 → 90/80): kho sau trừ phiếu cũ; bỏ p2 khỏi lịch sử.
const [s] = tomTatNhap([{ ...binh, SoLuong: 90, VoTra: 80 }], ton, gan, { id: 'p2', Dong: [{ ...binh, SoLuong: 80, VoTra: 70 }] })
assert.deepEqual(s.sau, { Day: 30, VoRong: 80 })
assert.deepEqual(s.canhBao, []) // giá so với p1 (11.000): lệch 9% → không cảnh báo

console.log('kiemTraNhapKho: OK')
