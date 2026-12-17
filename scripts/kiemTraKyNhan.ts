import assert from 'node:assert/strict'
import { kiemTraKy, CHU_KY_TOI_DA } from '../src/lib/kyNhan'
const anh = 'data:image/png;base64,AAAA'
assert.equal(kiemTraKy({ khongGiao: true, batBuoc: true, anh: null }), null)
assert.equal(kiemTraKy({ khongGiao: false, batBuoc: true, anh }), null)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: true, anh: null })!, /bắt buộc/)
assert.equal(kiemTraKy({ khongGiao: false, batBuoc: false, anh: null }), null)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: false, anh: 'data:image/jpeg;base64,x' })!, /không hợp lệ/)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: false, anh: anh + 'A'.repeat(CHU_KY_TOI_DA) })!, /quá lớn/)
console.log('kiemTraKyNhan: OK')
