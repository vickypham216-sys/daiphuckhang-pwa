import assert from 'node:assert/strict'
import { canhBaoLenDon, conChoDon, dongTon, hangDonCho, hangTheoXe, hangTrenXe, chuoiChuyen, nguonChuyen, khopTinhTrang, tomTheoDonVi } from '../src/lib/tonKho'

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

// Từng xe: x1 +5, x2 −5 → tổng 0 nhưng vẫn thấy hai xe lệch.
assert.deepEqual(hangTheoXe([{ id: 'x1', Hang: { b: 5 } }, { id: 'x2', Hang: { km: -5 } }], [], [], { km: 'b' }), { x1: { b: 5 }, x2: { b: -5 } })

// Nguồn số trên xe: lùi tới chuyến khởi hành lúc xe còn 0.
const X = (id: string, luc: number, sl: number, dau: number) => ({ id, luc, Ngay: '2026-12-20', SoChuyen: 1, Dong: [{ SanPhamId: 'b', SoLuong: sl }], DauChuyen: { Hang: { b: dau } } })
assert.deepEqual(chuoiChuyen([X('a', 1, 5, 3), X('b', 2, 20, 0), X('c', 3, 8, -10)], 'b').map((x) => x.id), ['c', 'b'])
// Xuất 20 theo đơn; sau khi xe đi đơn A sửa 10 → 20 và giao đủ 20: âm 10, lý do "đơn sửa tăng".
const am10 = nguonChuyen(X('b', 2, 20, 0), [
  { id: 'A', ChuyenId: 'b', TenKhach: 'A', TrangThai: 'DaGiao', Dong: [{ SanPhamId: 'b', SoLuong: 20 }] },
  { id: 'B', ChuyenId: 'b', TenKhach: 'B', TrangThai: 'DaGiao', Dong: [{ SanPhamId: 'b', SoLuong: 10 }] },
  { id: 'H', ChuyenId: 'b', TenKhach: 'H', TrangThai: 'Huy', suaLuc: 1, Dong: [{ SanPhamId: 'b', SoLuong: 7 }] },
], [{ id: 'A', ChuyenId: 'b', DonId: 'A', TenKhach: 'A', Dong: [{ SanPhamId: 'b', SoLuong: 20 }] }, { id: 'B', ChuyenId: 'b', DonId: 'B', TenKhach: 'B', Dong: [{ SanPhamId: 'b', SoLuong: 10 }] }], 'b')
assert.equal(am10.lech, -10); assert.equal(am10.ngoaiDon, -10); assert.equal(am10.don.length, 2)
// Giao thiếu 1, một đơn huỷ sau khi xe đi: hàng nằm lại xe.
const du = nguonChuyen(X('b', 2, 15, 0), [
  { id: 'A', ChuyenId: 'b', TenKhach: 'A', TrangThai: 'DaGiao', Dong: [{ SanPhamId: 'b', SoLuong: 10 }] },
  { id: 'H', ChuyenId: 'b', TenKhach: 'H', TrangThai: 'Huy', suaLuc: 5, Dong: [{ SanPhamId: 'b', SoLuong: 5 }] },
], [{ id: 'A', ChuyenId: 'b', DonId: 'A', TenKhach: 'A', Dong: [{ SanPhamId: 'b', SoLuong: 9 }] }], 'b')
// Đơn A sửa 11 → 10 và đơn C bỏ hẳn mặt hàng sau khi xe đi (giờ 5 > giờ xuất 2); đơn B sửa trước khi xe đi.
const sua = nguonChuyen(X('b', 2, 24, 0), [
  { id: 'A', ChuyenId: 'b', TenKhach: 'A', TrangThai: 'DaGiao', SoLanSua: 1, suaDonLuc: 5, Dong: [{ SanPhamId: 'b', SoLuong: 10 }], DongBanDau: [{ SanPhamId: 'b', SoLuong: 11 }] },
  { id: 'B', ChuyenId: 'b', TenKhach: 'B', TrangThai: 'DaGiao', SoLanSua: 1, suaDonLuc: 1, Dong: [{ SanPhamId: 'b', SoLuong: 10 }] },
  // Sửa sau khi xe đi nhưng sửa mặt hàng khác: không đổ cho mặt hàng này.
  { id: 'D', ChuyenId: 'b', TenKhach: 'D', TrangThai: 'DaGan', SoLanSua: 1, suaDonLuc: 5, Dong: [{ SanPhamId: 'b', SoLuong: 2 }], DongBanDau: [{ SanPhamId: 'b', SoLuong: 2 }, { SanPhamId: 't', SoLuong: 1 }] },
  { id: 'C', ChuyenId: 'b', TenKhach: 'C', TrangThai: 'DaGan', SoLanSua: 1, suaDonLuc: 5, Dong: [], DongBanDau: [{ SanPhamId: 'b', SoLuong: 3 }] },
], ['A', 'B'].map((id) => ({ id, ChuyenId: 'b', DonId: id, TenKhach: id, Dong: [{ SanPhamId: 'b', SoLuong: 10 }] })), 'b')
assert.equal(sua.ngoaiDon, 2)
assert.deepEqual(sua.don.map((x) => [x.donId, x.dat, x.vi]), [['A', 10, 'đơn sửa sau khi xe đi'], ['B', 10, ''], ['D', 2, 'chưa giao'], ['C', 0, 'chưa giao, đơn sửa sau khi xe đi']])
assert.equal(du.lech, 6); assert.equal(du.ngoaiDon, 0); assert.deepEqual(du.don.map((x) => x.vi), ['giao thiếu', 'đơn huỷ sau khi xe đi'])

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
