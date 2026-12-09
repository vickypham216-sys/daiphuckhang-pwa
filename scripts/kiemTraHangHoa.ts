import assert from 'node:assert/strict'
import { banTrungBinh, duKienHet, giaNhapGanNhat } from '../src/lib/hangHoa'

assert.deepEqual(giaNhapGanNhat([
  { Ngay: '2026-12-01', Dong: [{ SanPhamId: 'a', DonGia: 10 }, { SanPhamId: 'b', DonGia: null }] },
  { Ngay: '2026-12-05', Dong: [{ SanPhamId: 'a', DonGia: 12 }, { SanPhamId: 'b', DonGia: null }] },
  { Ngay: '2026-11-20', Dong: [{ SanPhamId: 'a', DonGia: 9 }, { SanPhamId: 'b', DonGia: 7 }] },
]), { a: { gia: 12, ngay: '2026-12-05' }, b: { gia: 7, ngay: '2026-11-20' } })

assert.deepEqual(banTrungBinh([
  { Ngay: '2026-12-01', Dong: [{ SanPhamId: 'a', SoLuong: 20 }] },
  { Ngay: '2026-12-02', Dong: [{ SanPhamId: 'a', SoLuong: 10 }, { SanPhamId: 'b', SoLuong: 0 }] },
  { Ngay: '2026-12-03', KhongGiao: true, Dong: [{ SanPhamId: 'a', SoLuong: 99 }] },
], 30), { a: 1 })

assert.deepEqual(duKienHet(0, 5, '2026-12-09'), { loai: 'het' })
assert.deepEqual(duKienHet(-3, 5, '2026-12-09'), { loai: 'het' })
assert.deepEqual(duKienHet(10, 0, '2026-12-09'), { loai: 'khongban' })
assert.deepEqual(duKienHet(10, 3, '2026-12-30'), { loai: 'ngay', soNgay: 3, ngay: '2027-01-02' })
console.log('kiemTraHangHoa: OK')
