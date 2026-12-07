import assert from 'node:assert/strict'
import { NHOM_CO_SAN, kiemTraChiPhi, kiemTraNhomMoi, maTuTen, thongKeNhom, tongChiPhi, xepNhom, type ChiPhi, type NhomCP } from '../src/lib/chiPhi'

const N = Object.fromEntries(NHOM_CO_SAN.map((n) => [n.MaNhom, n])) as Record<string, NhomCP>
const c: ChiPhi = { Ngay: '2026-12-07', Nhom: 'Xang', SoTien: 500000, XeId: 'x1', BienSo: '51C', NhanVienId: null, TenNhanVien: null, GhiChu: null }
const H = '2026-12-07'
assert.equal(kiemTraChiPhi(c, H, N.Xang), null)
assert.equal(kiemTraChiPhi({ ...c, Ngay: '2026-12-08' }, H, N.Xang), 'Không ghi chi phí cho ngày trong tương lai.')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'An' }, H, undefined), 'Chọn nhóm chi phí.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 0 }, H, N.Xang), 'Số tiền phải lớn hơn 0.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 1.5 }, H, N.Xang), 'Số tiền phải lớn hơn 0.')
assert.equal(kiemTraChiPhi({ ...c, SoTien: 10_000_000_000 }, H, N.Xang), 'Số tiền quá lớn — gõ dư số 0?')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'Luong' }, H, N.Luong), 'Lương không gắn với xe.')
assert.equal(kiemTraChiPhi({ ...c, Nhom: 'Luong', XeId: null, BienSo: null, NhanVienId: 'u1', TenNhanVien: 'Tư' }, H, N.Luong), null)
assert.equal(kiemTraChiPhi({ ...c, NhanVienId: 'u1' }, H, N.Xang), 'Xăng không gắn với nhân viên.')
const k = { ...c, Nhom: 'Khac', XeId: null, BienSo: null }
assert.equal(kiemTraChiPhi(k, H, N.Khac), 'Chi phí "Khác" — ghi rõ là khoản gì.')
assert.equal(kiemTraChiPhi({ ...k, GhiChu: '  ' }, H, N.Khac), 'Chi phí "Khác" — ghi rõ là khoản gì.')
assert.equal(kiemTraChiPhi({ ...k, GhiChu: 'tiền điện' }, H, N.Khac), null)
assert.equal(kiemTraChiPhi({ ...k, GhiChu: 'x', XeId: 'x1' }, H, N.Khac), 'Khác không gắn với xe.')
// Nhóm đã ngưng: không ghi mới, nhưng sửa phiếu cũ (không đổi nhóm) vẫn được.
const ngung = { ...N.Xang, TrangThai: 'Inactive' as const }
assert.equal(kiemTraChiPhi(c, H, ngung), 'Nhóm "Xăng" đã ngưng dùng.')
assert.equal(kiemTraChiPhi(c, H, ngung, false), null)

// Mã từ tên + trùng
assert.equal(maTuTen('Phí ngân hàng'), 'PhiNganHang')
assert.equal(maTuTen('Điện / nước'), 'DienNuoc')
assert.equal(maTuTen('  !!  '), '')
assert.equal(kiemTraNhomMoi('', NHOM_CO_SAN), 'Nhập tên nhóm.')
assert.equal(kiemTraNhomMoi('xăng', NHOM_CO_SAN), 'Đã có nhóm "Xăng".')
assert.equal(kiemTraNhomMoi('Sửa  xe', NHOM_CO_SAN), 'Đã có nhóm "Sửa xe".')
assert.equal(kiemTraNhomMoi('!!', NHOM_CO_SAN), 'Tên nhóm phải có chữ hoặc số.')
assert.equal(kiemTraNhomMoi('Thuê kho', NHOM_CO_SAN), null)

assert.deepEqual(tongChiPhi([
  { Nhom: 'Xang', SoTien: 100, BienSo: 'A' }, { Nhom: 'SuaXe', SoTien: 50, BienSo: 'A' }, { Nhom: 'Xang', SoTien: 30, BienSo: null }, { Nhom: 'Luong', SoTien: 1000, BienSo: null },
], new Set(['Xang', 'SuaXe'])), { nhom: { Xang: 130, SuaXe: 50, Luong: 1000 }, xe: { A: 150, Chung: 30 }, tong: 1180 })

const tk = thongKeNhom([
  { Nhom: 'Xang', SoTien: 100, Ngay: '2026-12-02' }, { Nhom: 'Xang', SoTien: 50, Ngay: '2026-11-20' },
  { Nhom: 'Luong', SoTien: 999, Ngay: '2025-12-31' }, { Nhom: 'Khac', SoTien: 7, Ngay: '2026-03-01' },
], '2026-12-01', '2026-01-01')
assert.deepEqual(tk, { Xang: { thang: 100, nam: 150, soPhieu: 2, cuoi: '2026-12-02' }, Khac: { thang: 0, nam: 7, soPhieu: 1, cuoi: '2026-03-01' } })
assert.deepEqual(xepNhom([{ ...N.Luong, TrangThai: 'Inactive' }, N.Khac, N.Xang, N.SuaXe], tk).map((n) => n.MaNhom), ['Xang', 'Khac', 'SuaXe', 'Luong'])
console.log('kiemTraChiPhi: OK')
