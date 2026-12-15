import assert from 'node:assert/strict'
import { kiemTraKy, CHU_KY_TOI_DA } from '../src/lib/kyNhan'
const anh = 'data:image/png;base64,AAAA'
assert.equal(kiemTraKy({ khongGiao: true, batBuoc: true, anh: null, lyDo: '' }), null)
assert.equal(kiemTraKy({ khongGiao: false, batBuoc: true, anh, lyDo: '' }), null)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: true, anh: null, lyDo: 'Gửi bảo vệ' })!, /bắt buộc/)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: false, anh: null, lyDo: ' ' })!, /lý do/)
assert.equal(kiemTraKy({ khongGiao: false, batBuoc: false, anh: null, lyDo: 'Gửi bảo vệ' }), null)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: false, anh: 'data:image/jpeg;base64,x', lyDo: '' })!, /không hợp lệ/)
assert.match(kiemTraKy({ khongGiao: false, batBuoc: false, anh: anh + 'A'.repeat(CHU_KY_TOI_DA), lyDo: '' })!, /quá lớn/)
console.log('kiemTraKyNhan: OK')
