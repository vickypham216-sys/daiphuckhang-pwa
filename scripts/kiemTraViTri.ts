import assert from 'node:assert/strict'
import { coToaDo, docToaDo, doiDiaChi, gomDiemGiao, linkDuongToaDo, maDiemGiao, type ViTriKhach } from '../src/lib/viTri'

const d = { Lat: 10.9412, Lng: 107.2431 }
for (const s of [
  '10.9412, 107.2431', '(10.9412,107.2431)', '10.9412 107.2431', '107.2431, 10.9412',
  'https://www.google.com/maps?q=10.9412,107.2431', 'https://www.google.com/maps/search/?api=1&query=10.9412%2C107.2431',
  'https://www.google.com/maps/search/10.9412,+107.2431?entry=tts',
  'https://www.google.com/maps/place/ABC/@10.1,107.9,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d10.9412!4d107.2431',
  'https://www.google.com/maps/@10.9412,107.2431,17z',
]) assert.deepEqual(docToaDo(s), d, s)
const dms = docToaDo(`10°56'28.3"N 107°14'35.2"E`)
assert.ok(typeof dms !== 'string' && Math.abs(dms.Lat - 10.941194) < 1e-5 && Math.abs(dms.Lng - 107.243111) < 1e-5)
for (const s of ['', 'abc', '10', '48.85, 2.35', 'https://maps.app.goo.gl/abc123']) assert.equal(typeof docToaDo(s), 'string', s)
assert.match(docToaDo('https://maps.app.goo.gl/abc123') as string, /rút gọn/)
assert.equal(coToaDo({ Lat: null, Lng: null }), false); assert.equal(coToaDo(d), true); assert.equal(coToaDo(null), false)
assert.equal(linkDuongToaDo(d), 'https://www.google.com/maps/dir/?api=1&destination=10.9412,107.2431')
assert.equal(doiDiaChi({ DiaChi: 'An Viễn ' } as ViTriKhach, 'an viễn'), false)
assert.equal(doiDiaChi({ DiaChi: 'An Viễn' } as ViTriKhach, 'Bắc Sơn'), true)
const m1 = maDiemGiao('k6', { Ten: 'Quán cà phê Mai', DiaChi: 'Số 5, Bắc Sơn' })
assert.match(m1, /^k6__[0-9a-f]{16}$/)
assert.equal(m1, maDiemGiao('k6', { Ten: 'QUÁN CÀ PHÊ MAI ', DiaChi: 'số 5 Bắc Sơn' }))
assert.notEqual(m1, maDiemGiao('k7', { Ten: 'Quán cà phê Mai', DiaChi: 'Số 5, Bắc Sơn' }))
assert.notEqual(m1, maDiemGiao('k6', { Ten: 'Quán cà phê Mai', DiaChi: 'Số 6, Bắc Sơn' }))
assert.equal(new Set(Array.from({ length: 20000 }, (_, i) => maDiemGiao('k', { Ten: 'Khách ' + i, DiaChi: 'Ấp ' + (i % 50) }))).size, 20000)
const p = (Ten: string, DiaChi: string, SoDienThoai: string | null = null) => ({ Ten, DiaChi, SoDienThoai, Hang: '3 bình' })
const g = gomDiemGiao('k6', [
  { NgayGiao: '2026-12-01', TrangThai: 'DaGiao', DiemGiao: [p('quan mai', 'so 5 Bắc Sơn', '0901'), p('Cô Tư', 'Ấp 3')] },
  { NgayGiao: '2026-12-10', TrangThai: 'DaGiao', DiemGiao: [p('Quán Mai', 'Số 5, Bắc Sơn')] },
  { NgayGiao: '2026-12-20', TrangThai: 'Huy', DiemGiao: [p('Gõ nhầm', 'x')] },
  { NgayGiao: '2026-12-05', TrangThai: 'DaGiao', GiaoHo: p('Bản cũ', 'Ấp 1') },
])
assert.deepEqual(g.map((x) => [x.Ten, x.soLan, x.lanCuoi, x.SoDienThoai]), [['Quán Mai', 2, '2026-12-10', '0901'], ['Bản cũ', 1, '2026-12-05', null], ['Cô Tư', 1, '2026-12-01', null]])
console.log('kiemTraViTri: OK')
