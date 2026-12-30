import assert from 'node:assert/strict'
import { cacThang, khachTheoThang, tenThang } from '../src/lib/khachTheoThang'

assert.deepEqual(cacThang('2027-01-15', 3), ['2026-11', '2026-12', '2027-01'])
assert.equal(tenThang('2026-02'), 'T2/2026')
const d = (sp: string, SoLuong: number, DonGia = 10) => ({ SanPhamId: sp, Ten: sp, DonVi: sp === 't' ? 'Thùng' : 'Bình', SoLuong, DonGia, GiaDon: DonGia })
const kh = new Map([['a', { Ten: 'A MỚI' }], ['b', { Ten: 'B', GopVao: 'a' }], ['c', { Ten: 'C' }]])
const ds = [
  { Ngay: '2026-10-31', KhachHangId: 'c', TenKhach: 'C', Dong: [d('x', 99)] }, // ngoài 2 tháng
  { Ngay: '2026-11-05', KhachHangId: 'a', TenKhach: 'A cũ', Dong: [d('x', 5), d('t', 2, 100)] },
  { Ngay: '2026-11-25', KhachHangId: 'a', TenKhach: 'A cũ', Dong: [d('x', 7)] },
  { Ngay: '2026-12-02', KhachHangId: 'b', TenKhach: 'B', Dong: [d('x', 4)] }, // đã gộp vào A
  { Ngay: '2026-12-03', KhachHangId: 'c', TenKhach: 'C', Dong: [d('x', 0)], KhongGiao: true },
  { Ngay: '2026-12-04', KhachHangId: null, TenKhach: 'Chú Bảy', Dong: [d('x', 1)] },
]
const r = khachTheoThang(ds, kh, '2026-12-10', 2)
assert.deepEqual(r.thang, ['2026-11', '2026-12'])
assert.deepEqual(r.khach.map((k) => [k.ten, k.thang, k.tong, k.chenh]), [
  ['A MỚI', { '2026-11': 14, '2026-12': 4 }, 18, -3], // 4 − (5+2), không tính ngày 25/11
  ['Chú Bảy (khách lẻ)', { '2026-12': 1 }, 1, 1],
])
assert.deepEqual(r.soKhach, { '2026-11': 1, '2026-12': 2 })
assert.deepEqual(r.khach[0].hang.map((h) => [h.ten, h.tong]), [['x', 16], ['t', 2]])
assert.deepEqual(khachTheoThang(ds, kh, '2026-12-10', 2, { donVi: 'Thùng' }).khach.map((k) => k.tong), [2])
assert.deepEqual(khachTheoThang(ds, kh, '2026-12-10', 2, { sanPham: 't', tien: true }).khach.map((k) => k.tong), [200])
// Tháng đầu chưa có hoá đơn thì bỏ cột; tháng giữa trống vẫn giữ.
assert.deepEqual(khachTheoThang(ds, kh, '2027-01-10', 12).thang, ['2026-10', '2026-11', '2026-12', '2027-01'])
assert.deepEqual(khachTheoThang([], kh, '2026-12-10', 6).thang, ['2026-12'])
console.log('kiemTraKhachTheoThang OK')
