import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { taoXlsx } from '../src/lib/xuatExcel'
import { docXlsx, soCot } from '../src/lib/docExcel'
import { chuanBiNhap, chuanSdt, doanCot, duLieuKhach, khoaTen, timDauBang } from '../src/lib/nhapKhach'

assert.equal(soCot('A1'), 0); assert.equal(soCot('AB12'), 27)
// Đọc lại file do chính app tạo (inlineStr + số), ô trống giữ chỗ.
const s = docXlsx(taoXlsx('Khách', ['', 'Tên đại lý', 'SĐT', 'Địa chỉ'], [
  [null, 'Tạp hoá <An> & "Bé"', 912345678, null],
  [null, '  gas   Ánh Hồng ', '0937.79.09.44', 'Ấp 1, Bình Minh'],
  [null, 'Gas ánh hồng', null, null],
  [null, 'Tổng cộng', null, null],
  [null, null, null, null],
  [null, 'Nhà hàng Biển Xanh', null, null],
  [null, 'Công ty LDG', null, null],
]))
assert.equal(s.length, 1); assert.equal(s[0].ten, 'Khách')
const d = s[0].dong
assert.deepEqual(d[0], [null, 'Tên đại lý', 'SĐT', 'Địa chỉ'])
assert.equal(d[1][1], 'Tạp hoá <An> & "Bé"'); assert.equal(d[1][2], 912345678)
const dau = timDauBang(d); assert.equal(dau, 0)
const cot = doanCot(d[dau]); assert.deepEqual(cot, { ten: 1, sdt: 2, diaChi: 3 })
assert.equal(chuanSdt(912345678), '0912345678'); assert.equal(chuanSdt('0937.79.09.44 / 0792070891'), '0937790944'); assert.equal(chuanSdt('abc'), null)
const ds = chuanBiNhap(d, dau, cot, [{ Ten: 'Nhà Hàng  Biển Xanh', MaKH: 'KH000003' }], { diaChi: 'Chưa cập nhật', nhom: 'Đại lý' })
assert.deepEqual(ds.map((x) => [x.Ten, x.tt]), [['Tạp hoá <An> & "Bé"', 'moi'], ['gas Ánh Hồng', 'moi'], ['Gas ánh hồng', 'trungFile'], ['Nhà hàng Biển Xanh', 'daCo'], ['Công ty LDG', 'moi']])
assert.equal(ds[3].trungVoi, 'KH000003')
assert.equal(ds[0].DiaChi, 'Chưa cập nhật'); assert.equal(ds[1].DiaChi, 'Ấp 1, Bình Minh')
assert.deepEqual(duLieuKhach(ds[1]), { Ten: 'gas Ánh Hồng', DiaChi: 'Ấp 1, Bình Minh', SoDienThoai: '0937790944', Nhom: 'Đại lý' })
assert.equal(khoaTen('Đly  Gas-Ánh Sáng'), 'dly gas anh sang')
assert.deepEqual(chuanBiNhap(d, dau, {}, [], { diaChi: 'x', nhom: '' }), [])

// File thật (nếu có trên máy chạy test) — không bắt buộc.
const that = process.env.FILE_KHACH
if (that && existsSync(that)) {
  const sh = docXlsx(new Uint8Array(readFileSync(that))).find((x) => /dai ly|khach/.test(khoaTen(x.ten)))!
  const dd = timDauBang(sh.dong); const kq = chuanBiNhap(sh.dong, dd, doanCot(sh.dong[dd]), [], { diaChi: 'Chưa cập nhật', nhom: 'Đại lý' })
  console.log('file thật:', sh.ten, 'dòng', kq.length, 'mới', kq.filter((x) => x.tt === 'moi').length, 'trùng file', kq.filter((x) => x.tt === 'trungFile').map((x) => x.Ten))
}
console.log('nhapKhach: OK')
