import assert from 'node:assert/strict'
import { donCuChuaGiao } from '../src/lib/donCu'
const d = (id: string, NgayGiao: string, TrangThai: string, them = {}) => ({ id, NgayGiao, TrangThai, DiaChi: id, ...them }) as never as { id: string } & Parameters<typeof donCuChuaGiao>[0][number]
const ds = [d('b', '2026-12-30', 'Moi'), d('a', '2026-12-30', 'KhongGiao'), d('cu', '2026-12-01', 'Moi'), d('cuKG', '2026-12-01', 'KhongGiao'), d('gan', '2026-12-30', 'DaGan'),
  d('nay', '2026-12-31', 'Moi'), d('bo', '2026-12-30', 'KhongGiao', { KhongGiaoLai: true }), d('daLai', '2026-12-30', 'KhongGiao', { GiaoLaiDon: 'x' }), d('huy', '2026-12-30', 'Huy')]
const t = (ngay: string) => donCuChuaGiao(ds, ngay, '2026-12-31').map((x) => (x as { id: string }).id)
assert.deepEqual(t('2026-12-31'), ['cu', 'a', 'b'])
assert.deepEqual(t('2027-01-01'), ['cu', 'a', 'b', 'nay']) // xếp trước cho ngày mai: thấy cả đơn hôm nay còn chờ
assert.deepEqual(t('2026-12-30'), [])
console.log('kiemTraDonCu OK')
