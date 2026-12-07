import assert from 'node:assert/strict'
import { kiemTraChiPhi, tongChiPhi, type ChiPhi } from '../src/lib/chiPhi'

const c: ChiPhi = { Ngay: '2026-12-07', Nhom: 'Xang', SoTien: 500000, XeId: 'x1', BienSo: '51C', NhanVienId: null, TenNhanVien: null, GhiChu: null }
const H = '2026-12-07'
assert.equal(kiemTraChiPhi(c, H), null)
assert.equal(kiemTraChiPhi({ ...c, Ngay: '2026-12-08' }, H), 'Không ghi chi phí cho ngày trong tương lai.')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'An' as never }, H), 'Chọn nhóm chi phí.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 0 }, H), 'Số tiền phải lớn hơn 0.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 1.5 }, H), 'Số tiền phải lớn hơn 0.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 10_000_000_000 }, H), 'Số tiền quá lớn — gõ dư số 0?')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'Luong' }, H), 'Lương không gắn với xe.')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'Luong', XeId: null, BienSo: null, NhanVienId: 'u1', TenNhanVien: 'Tư' }, H), null)
assert.equal(kiemTraChiPhi({ ...c, NhanVienId: 'u1' }, H), 'Xăng không gắn với nhân viên.')
const k = { ...c, Nhom: 'Khac' as const, XeId: null, BienSo: null }
assert.equal(kiemTraChiPhi(k, H), 'Chi phí "Khác" — ghi rõ là khoản gì.')
assert.equal(kiemTraChiPhi({ ...k, GhiChu: '  ' }, H), 'Chi phí "Khác" — ghi rõ là khoản gì.')
assert.equal(kiemTraChiPhi({ ...k, GhiChu: 'tiền điện' }, H), null)
assert.equal(kiemTraChiPhi({ ...k, GhiChu: 'x', XeId: 'x1' }, H), 'Khác không gắn với xe.')
assert.equal(kiemTraChiPhi({ ...k, GhiChu: 'x', NhanVienId: 'u1' }, H), 'Khác không gắn với nhân viên.')

assert.deepEqual(tongChiPhi([
  { Nhom: 'Xang', SoTien: 100, BienSo: 'A' }, { Nhom: 'SuaXe', SoTien: 50, BienSo: 'A' }, { Nhom: 'Xang', SoTien: 30, BienSo: null }, { Nhom: 'Luong', SoTien: 1000, BienSo: null },
]), { nhom: { Xang: 130, SuaXe: 50, Luong: 1000 }, xe: { A: 150, Chung: 30 }, tong: 1180 })
console.log('kiemTraChiPhi: OK')
