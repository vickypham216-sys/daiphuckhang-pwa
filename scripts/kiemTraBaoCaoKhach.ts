import assert from 'node:assert/strict'
import { tinhKhachNgu, tinhKhachNo } from '../src/lib/baoCaoKhach'

const kh = [
  { id: 'a', Ten: 'A' }, { id: 'b', Ten: 'B', SoDienThoai: '09' }, { id: 'c', Ten: 'C' }, { id: 'd', Ten: 'D', TrangThai: 'Inactive' }, { id: 'e', Ten: 'E' },
]
const pg = [
  { KhachHangId: 'a', Ngay: '2026-12-06', TienHang: 100 },               // nghỉ 1 ngày
  { KhachHangId: 'b', Ngay: '2026-10-01', TienHang: 500 },               // nghỉ 67
  { KhachHangId: 'b', Ngay: '2026-11-01', TienHang: 300 },               // lần cuối b: nghỉ 36
  { KhachHangId: 'c', Ngay: '2026-11-20', TienHang: 50 },
  { KhachHangId: 'c', Ngay: '2026-12-05', KhongGiao: true },             // không giao: không tính
  { KhachHangId: null, Ngay: '2026-12-07', TienHang: 9 },
]
const r30 = tinhKhachNgu(kh, pg, '2026-12-07', 30)
assert.deepEqual(r30.map((k) => [k.id, k.nghi, k.lan90, k.tien90]), [['b', 36, 2, 800], ['e', null, 0, 0]])
const r15 = tinhKhachNgu(kh, pg, '2026-12-07', 15)
assert.deepEqual(r15.map((k) => k.id), ['b', 'c', 'e']) // c nghỉ 17
assert.equal(r15.find((k) => k.id === 'c')!.lanCuoi, '2026-11-20')

assert.deepEqual(tinhKhachNo([
  { id: 'x', TenKhach: 'X', NoVo: { sp1: 3, VO: 2 }, NoTien: 0 }, { id: 'y', TenKhach: 'Y', NoVo: {}, NoTien: 5000 },
  { id: 'z', TenKhach: 'Z', NoVo: { VO: -1 }, NoTien: -10 },
]), [{ id: 'x', ten: 'X', noVo: 5, noTien: 0 }, { id: 'y', ten: 'Y', noVo: 0, noTien: 5000 }])
console.log('kiemTraBaoCaoKhach: OK')
