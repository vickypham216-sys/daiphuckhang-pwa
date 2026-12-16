import assert from 'node:assert/strict'
import { canhBaoLenDon, conChoDon, dongTon, hangDonCho, hangTrenXe, khopTinhTrang, tomTheoDonVi } from '../src/lib/tonKho'

const chuyen = [
  { id: 'c1', XeId: 'x1', TrangThai: 'DangGiao' },
  { id: 'c2', XeId: 'x2', TrangThai: 'LapKeHoach' },
  { id: 'c0', XeId: 'x2', TrangThai: 'HoanThanh' },
]
// Trên xe: x1 xuất 30 bình, đã giao 9 + 15 → còn 6. Phiếu giao của chuyến đã chốt không trừ nữa.
assert.deepEqual(
  hangTrenXe([{ id: 'x1', Hang: { b: 30, t: 3 } }, { id: 'x2', Hang: {} }], chuyen,
    [{ ChuyenId: 'c1', Dong: [{ SanPhamId: 'b', SoLuong: 9 }, { SanPhamId: 't', SoLuong: 2 }] },
      { ChuyenId: 'c1', Dong: [{ SanPhamId: 'b', SoLuong: 15 }] },
      { ChuyenId: 'c0', Dong: [{ SanPhamId: 'b', SoLuong: 50 }] }]),
  { b: 6, t: 1 })

// Đơn chờ: đơn Mới + đơn gán vào chuyến còn lập kế hoạch; đơn đã lên xe / đã giao thì không.
assert.deepEqual(
  hangDonCho([
    { TrangThai: 'Moi', ChuyenId: null, Dong: [{ SanPhamId: 'b', SoLuong: 8 }] },
    { TrangThai: 'DaGan', ChuyenId: 'c2', Dong: [{ SanPhamId: 'b', SoLuong: 5 }, { SanPhamId: 't', SoLuong: 1 }] },
    { TrangThai: 'DaGan', ChuyenId: 'c1', Dong: [{ SanPhamId: 'b', SoLuong: 99 }] },
    { TrangThai: 'DaGiao', ChuyenId: 'c1', Dong: [{ SanPhamId: 'b', SoLuong: 99 }] },
  ], chuyen),
  { b: 13, t: 1 })

const d = dongTon('b', 10, { b: 6 }, { b: 13 })
assert.deepEqual(d, { id: 'b', ton: 10, xe: 6, cho: 13, coTheBan: -3 })
assert.ok(khopTinhTrang(d, 'vuot') && khopTinhTrang(d, 'con') && !khopTinhTrang(d, 'het'))
assert.ok(khopTinhTrang(dongTon('x', -2, {}, {}), 'am'))
assert.ok(khopTinhTrang(dongTon('x', 0, {}, {}), 'het'))

assert.equal(tomTheoDonVi([{ so: 855, dvt: 'Bình' }, { so: 190, dvt: 'thùng' }, { so: 5, dvt: 'bình' }, { so: 0, dvt: 'Lốc' }]), '860 bình · 190 thùng')
assert.equal(tomTheoDonVi([]), '0')
console.log('kiemTraTonKho: OK')
assert.equal(conChoDon(-3, 5), 2) // sửa đơn: phần của chính đơn được cộng lại
assert.equal(canhBaoLenDon(2, 2, 'bình'), null)
assert.equal(canhBaoLenDon(0, -5, 'bình'), null)
assert.match(canhBaoLenDon(5, 2, 'bình')!, /Vượt 3 bình — chỉ còn 2/)
assert.match(canhBaoLenDon(1, 0, 'bình')!, /hết hàng có thể bán/)
console.log('kiemTraTonKho (lên đơn): OK')

// Hàng KM tồn chung (17/12/2026): quy về mã gốc.
{
  const bang = { km: 'lv' }
  const xe = hangTrenXe([{ id: 'x1', Hang: { lv: 33, km: 2 } }], [{ id: 'c1', XeId: 'x1', TrangThai: 'DangGiao' }],
    [{ ChuyenId: 'c1', Dong: [{ SanPhamId: 'lv', SoLuong: 30 }, { SanPhamId: 'km', SoLuong: 3 }] }], bang)
  assert.deepEqual(xe, { lv: 2 })
  const cho = hangDonCho([{ TrangThai: 'Moi', Dong: [{ SanPhamId: 'lv', SoLuong: 30 }, { SanPhamId: 'km', SoLuong: 3 }] }], [], bang)
  assert.deepEqual(cho, { lv: 33 })
  console.log('kiemTraTonKho (tồn chung KM): OK')
}
