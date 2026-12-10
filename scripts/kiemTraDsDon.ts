import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KENH_MAC_DINH, dsKenhBan, ptttHienThi, ptttTheoDon, daTraTheoDon, giaoTheoDon, gopDon, khopTra, locDon, quaHan, soNgayCho } from '../src/lib/dsDon'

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
// Tìm theo mã đơn / mã KH.
assert.deepEqual(locDon([{ ...d('m', H, 'Moi'), MaDon: 'DH000123', MaKH: 'KH002239' }, d('n', H, 'Moi')], { tu: H, den: H, giuChuaGiao: false, trangThai: tatCa, tim: 'dh000123', nguoiTao: '' }, H).map((x) => x.id), ['m'])
assert.equal(locDon([{ ...d('m', H, 'Moi'), MaKH: 'KH002239' }], { tu: H, den: H, giuChuaGiao: false, trangThai: tatCa, tim: 'kh002239', nguoiTao: '' }, H).length, 1)
assert.deepEqual(giaoTheoDon([
  { DonId: 'a', Dong: [{ SanPhamId: 'x', SoLuong: 3 }, { SanPhamId: 'y', SoLuong: 1 }] },
  { DonId: 'a', Dong: [{ SanPhamId: 'x', SoLuong: 2 }] },
  { DonId: 'b', KhongGiao: true, Dong: [{ SanPhamId: 'x', SoLuong: 9 }] },
  { DonId: null, Dong: [{ SanPhamId: 'x', SoLuong: 9 }] },
]), { a: { x: 5, y: 1 } })
assert.equal(soNgayCho('2026-12-01', 'Moi', H), 8)
assert.equal(soNgayCho('2026-12-01', 'DaGiao', H), null)
assert.equal(soNgayCho(null, 'Moi', H), null)
assert.equal(khopTra(100, undefined, 'chua'), true)
assert.equal(khopTra(100, 0, 'chua'), true)
assert.equal(khopTra(100, 40, 'thieu'), true)
assert.equal(khopTra(100, 40, 'du'), false)
assert.equal(khopTra(100, 100, 'du'), true)
assert.equal(khopTra(100, 120, 'thieu'), false)
assert.equal(khopTra(100, 40, ''), true)
assert.equal(dsKenhBan([]).length, 5)
const kenh = dsKenhBan([{ id: 'zalo', Ten: 'Zalo OA' }, { id: 'facebook', Ten: 'Facebook', TrangThai: 'Inactive' }, { id: 'x1', Ten: 'Shopee' }])
assert.deepEqual(kenh.map((k) => k.Ten), ['Điện thoại', 'Zalo OA', 'Khách đến cửa hàng', 'Tài xế nhận', 'Shopee'])
assert.equal(dsKenhBan([{ id: 'facebook', Ten: 'Facebook', TrangThai: 'Inactive' }], false).length, 5)
assert.deepEqual(ptttTheoDon([
  { DonId: 'a', TT: { TienMat: 0, ChuyenKhoan: 100, GhiNo: 50 } },
  { DonId: 'a', TT: { TienMat: 10, ChuyenKhoan: 0 } },
  { DonId: null, TT: { TienMat: 10, ChuyenKhoan: 0 } },
]), { a: ['TienMat', 'ChuyenKhoan', 'GhiNo'] })
assert.deepEqual(ptttHienThi(['TienMat'], 'ChuyenKhoan'), { ds: ['TienMat'], duKien: false })
assert.deepEqual(ptttHienThi(undefined, 'ChuyenKhoan'), { ds: ['ChuyenKhoan'], duKien: true })
assert.deepEqual(ptttHienThi([], null), { ds: [], duKien: true })
// Kênh có sẵn phải khớp danh sách trong firestore.rules (kenhHopLe)
{
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')
  const m = /d\.KenhBanId in \[([^\]]+)\]/.exec(rules)
  assert.ok(m, 'rules thiếu danh sách kênh có sẵn')
  assert.deepEqual(m![1].split(',').map((x) => x.trim().replace(/'/g, '')), KENH_MAC_DINH.map((k) => k.id))
}
console.log('kiemTraDsDon: OK')
