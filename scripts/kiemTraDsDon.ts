import assert from 'node:assert/strict'
import { daTraTheoDon, gopDon, locDon, quaHan } from '../src/lib/dsDon'

const H = '2026-12-09'
const d = (id: string, NgayGiao: string, TrangThai: string, TenKhach = id, TenNguoiTao = 'Lan') => ({ id, NgayGiao, TrangThai, TenKhach, TenNguoiTao, SoDienThoai: '0909' + id })
const ds = [d('cu', '2026-11-01', 'Moi'), d('qua', '2026-12-08', 'DaGan'), d('nay', H, 'Moi'), d('mai', '2026-12-10', 'Moi', 'Ánh'),
  d('giao', '2026-12-08', 'DaGiao'), d('huy', '2026-12-09', 'Huy'), d('xa', '2026-10-01', 'DaGiao')]
const tatCa = ['Moi', 'DaGan', 'DaGiao', 'KhongGiao', 'Huy']

// Lỗi Vicky báo: đơn chưa giao ngày cũ phải hiện; đơn quá hạn lên đầu.
const gan = locDon(ds, { tu: '2026-11-09', den: '9999-12-31', giuChuaGiao: true, trangThai: tatCa, tim: '', nguoiTao: '' }, H)
assert.deepEqual(gan.map((x) => x.id), ['cu', 'qua', 'giao', 'huy', 'nay', 'mai'])
assert.ok(quaHan(ds[0], H) && !quaHan(ds[2], H) && !quaHan(ds[4], H))
// Chọn hẳn "Hôm nay": chỉ ngày giao hôm nay.
assert.deepEqual(locDon(ds, { tu: H, den: H, giuChuaGiao: false, trangThai: tatCa, tim: '', nguoiTao: '' }, H).map((x) => x.id), ['huy', 'nay'])
// Lọc trạng thái + tìm không dấu.
assert.deepEqual(locDon(ds, { tu: '2026-11-09', den: '9999-12-31', giuChuaGiao: true, trangThai: ['Moi'], tim: 'anh', nguoiTao: '' }, H).map((x) => x.id), ['mai'])
assert.equal(locDon(ds, { tu: '2026-11-09', den: '9999-12-31', giuChuaGiao: true, trangThai: tatCa, tim: '', nguoiTao: 'Hoa' }, H).length, 0)
assert.deepEqual(gopDon([{ id: 'a', v: 1 }], [{ id: 'a', v: 2 }, { id: 'b', v: 3 }]).map((x) => x.v), [2, 3])
assert.deepEqual(daTraTheoDon([{ DonId: 'a', TT: { TienMat: 10, ChuyenKhoan: 5 } }, { DonId: null, TT: { TienMat: 9, ChuyenKhoan: 0 } }]), { a: 15 })
console.log('kiemTraDsDon: OK')
