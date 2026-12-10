import assert from 'node:assert/strict'
import { chuanMST, kiemTraXuatHD, tomTatXuatHD, type XuatHD } from '../src/lib/xuatHD'

assert.equal(chuanMST('0101234567'), '0101234567')
assert.equal(chuanMST('0101 234 567'), '0101234567')
assert.equal(chuanMST('0101234567-001'), '0101234567-001')
assert.equal(chuanMST('0101234567 001'), '0101234567-001')
assert.equal(chuanMST('0101234567001'), '0101234567-001')
assert.equal(chuanMST('079123456789'), '079123456789')
assert.equal(chuanMST('12345'), null)
assert.equal(chuanMST('01012345AB'), null)

// Không khai gì → hợp lệ, không tóm tắt.
assert.equal(kiemTraXuatHD({}), null)
assert.equal(tomTatXuatHD({}), null)
// Chuẩn hoá tại chỗ.
const a: XuatHD = { MaSoThue: '0101.234.567', CCCD: '079 123 456 789', SoTaiKhoan: '0071-000.123456' }
assert.equal(kiemTraXuatHD(a), null)
assert.equal(a.MaSoThue, '0101234567')
assert.equal(a.CCCD, '079123456789')
assert.equal(a.SoTaiKhoan, '0071000123456')
// Sai định dạng.
assert.match(kiemTraXuatHD({ MaSoThue: '123' })!, /Mã số thuế/)
assert.match(kiemTraXuatHD({ CCCD: '12345' })!, /CCCD/)
assert.match(kiemTraXuatHD({ EmailNhanHD: 'ke-toan@' })!, /Email/)
// Công ty: bắt buộc tên + MST + địa chỉ.
assert.match(kiemTraXuatHD({ LoaiNguoiMua: 'CongTy' })!, /tên đơn vị/)
assert.match(kiemTraXuatHD({ LoaiNguoiMua: 'CongTy', TenXuatHD: 'Cty A' })!, /mã số thuế/)
assert.match(kiemTraXuatHD({ LoaiNguoiMua: 'CongTy', TenXuatHD: 'Cty A', MaSoThue: '0101234567' })!, /địa chỉ/)
assert.equal(kiemTraXuatHD({ LoaiNguoiMua: 'CongTy', TenXuatHD: 'Cty A', MaSoThue: '0101234567', DiaChiXuatHD: '1 Lê Lợi' }), null)
// Cá nhân: không bắt buộc gì.
assert.equal(kiemTraXuatHD({ LoaiNguoiMua: 'CaNhan' }), null)
assert.equal(tomTatXuatHD({ TenXuatHD: 'Cty A', MaSoThue: '0101234567', EmailNhanHD: 'kt@a.vn' }), 'Cty A · MST 0101234567 · kt@a.vn')
console.log('kiemTraXuatHD: OK')
