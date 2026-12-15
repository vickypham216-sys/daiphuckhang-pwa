import assert from 'node:assert/strict'
import { chuyenChuaChot, cungGioHomQua, cungKyThangTruoc, gioPhieu, theoGio, theoThu, tienDo, truocGio } from '../src/lib/tongQuan'

const ts = (ms: number) => ({ toMillis: () => ms })
const bayGio = Date.parse('2026-11-23T03:00:00Z') // 10:00 sáng VN
const homQua = (h: number) => Date.parse('2026-11-22T00:00:00Z') + h * 3600_000 // h giờ UTC hôm qua
assert.equal(gioPhieu({ GioMay: 5, TaoLuc: ts(9) }), 5)
assert.equal(gioPhieu({ GioMay: 0, TaoLuc: ts(9) }), 9)
assert.equal(gioPhieu({}), null)
const ds = [{ id: 'sang', GioMay: homQua(2) }, { id: 'dung', GioMay: homQua(3) }, { id: 'chieu', GioMay: homQua(8) }, { id: 'server', TaoLuc: ts(homQua(9)) }, { id: 'khong' }]
assert.deepEqual(cungGioHomQua(ds, bayGio).map((x) => x.id), ['sang', 'dung', 'khong'])
assert.deepEqual(tienDo(['a', 'b', 'c'], new Set(['a', 'c', 'x'])), { xong: 2, tong: 3 })
assert.deepEqual(truocGio(ds, homQua(3)).map((x) => x.id), ['sang', 'dung', 'khong'])
assert.deepEqual(cungKyThangTruoc('2026-12-09'), { ngay: '2026-11-09', lui: 30 })
assert.deepEqual(cungKyThangTruoc('2026-03-31'), { ngay: '2026-02-28', lui: 31 })
assert.deepEqual(cungKyThangTruoc('2028-03-30'), { ngay: '2028-02-29', lui: 30 })
assert.deepEqual(cungKyThangTruoc('2026-01-15'), { ngay: '2025-12-15', lui: 31 })
const pg = (Ngay: string, gioUTC: number, tien: number, KhongGiao = false) => ({ Ngay, KhongGiao, GioMay: Date.parse(Ngay + 'T00:00:00Z') + gioUTC * 3600_000, Dong: [{ SoLuong: 1, DonGia: tien }] })
const g = theoGio([pg('2026-12-07', 1, 100), pg('2026-12-08', 1, 50), pg('2026-12-08', 13, 30), pg('2026-12-08', 2, 999, true)])
assert.equal(g[0].nhan, '7h'); assert.equal(g[1].giaTri, 150); assert.equal(g.at(-1)!.nhan, '20h'); assert.equal(g.at(-1)!.giaTri, 30)
const t = theoThu([pg('2026-12-07', 1, 100), pg('2026-12-13', 1, 20), pg('2026-12-14', 1, 5)])
assert.equal(t[0].giaTri, 105); assert.equal(t[6].giaTri, 20); assert.equal(t[0].luot, 2)
{
  const c = (id: string, XeId: string, Ngay: string, TrangThai: string, SoChuyen = 1) => ({ id, XeId, BienSo: XeId.toUpperCase(), SoChuyen, Ngay, TrangThai })
  const ve = [c('a', 'x1', '2026-12-14', 'VeKho'), c('b', 'x2', '2026-12-13', 'VeKho'), c('d', 'x3', '2026-12-15', 'VeKho')]
  const hn = [c('e', 'x1', '2026-12-15', 'LapKeHoach', 1), c('f', 'x2', '2026-12-15', 'DangGiao', 1)]
  const k = chuyenChuaChot(ve, hn, '2026-12-15')
  assert.deepEqual(k.tre.map((x) => x.id), ['b', 'a'])
  assert.deepEqual(k.chan.map((x) => x.id), ['a'])
  assert.deepEqual(k.homNay.map((x) => x.id), ['d'])
}
console.log('kiemTraTongQuan: OK')
