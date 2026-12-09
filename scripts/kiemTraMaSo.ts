import assert from 'node:assert/strict'
import { dinhMa, soTiepTheo } from '../src/lib/maSoLogic'

assert.equal(dinhMa('DonHang', 15825), 'DH015825')
assert.equal(dinhMa('KhachHang', 1), 'KH000001')
assert.equal(soTiepTheo('KhachHang', 0, new Set()), 1)
// Mã gõ tay (chép từ KiotViet) đã chiếm → nhảy qua.
assert.equal(soTiepTheo('KhachHang', 2, new Set(['KH000003', 'KH000004', 'KH000006'])), 5)
console.log('kiemTraMaSo: OK')
