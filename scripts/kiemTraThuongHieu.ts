import assert from 'node:assert/strict'
import { chuanThuongHieu, dsThuongHieu, thuongHieuTheoSp } from '../src/lib/thuongHieu'

assert.equal(chuanThuongHieu('  laVIE '), 'Lavie')
assert.equal(chuanThuongHieu('vĩnh  hảo'), 'Vĩnh Hảo')
assert.equal(chuanThuongHieu(''), null)
const m = thuongHieuTheoSp([
  { id: 'a', Ten: 'Hàng Khuyến Mãi (Lavie Kiểm Vòi 18,5L)' },
  { id: 'b', Ten: 'IL19' },
  { id: 'c', Ten: 'Viva vòi 18,5L' },
  { id: 'd', Ten: 'Nước Thùng Biwase 250ml' },
  { id: 'e', Ten: 'IL19 vòi', ThuongHieu: 'ion life' },
  { id: 'f', Ten: 'Bình Ion Life 19L' },
  { id: 'g', Ten: 'Lavieee' },
  { id: 'h', Ten: 'Chai Sapuwa', ThuongHieu: 'Sapuwa' },
  { id: 'i', Ten: 'Thùng sapuwa 500ml' },
])
assert.deepEqual(m.get('a'), { ten: 'Lavie', doan: true })
assert.deepEqual(m.get('b'), { ten: 'Khác', doan: false })
assert.deepEqual(m.get('c'), { ten: 'Viva', doan: true })
assert.equal(m.get('d')!.ten, 'Biwase')
assert.deepEqual(m.get('e'), { ten: 'Ion Life', doan: false })
assert.equal(m.get('f')!.ten, 'Ion Life')
assert.equal(m.get('g')!.ten, 'Khác') // không khớp nửa chữ
assert.equal(m.get('i')!.ten, 'Sapuwa') // thương hiệu đã khai ở sản phẩm khác
assert.deepEqual(dsThuongHieu(m), ['Biwase', 'Ion Life', 'Lavie', 'Sapuwa', 'Viva', 'Khác'])
console.log('kiemTraThuongHieu: OK')
