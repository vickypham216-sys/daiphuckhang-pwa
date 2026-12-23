// Hỏi lại khi gõ thiếu số 0 (23/12/2026): 540 thay vì 540.000.
import assert from 'node:assert/strict'
import { hoiTienLa } from '../src/lib/so'
assert.match(hoiTienLa(540, 540000)!, /540\.000đ \(thiếu 3 số 0\)/)
assert.match(hoiTienLa(540)!, /540\.000đ/)
assert.doesNotMatch(hoiTienLa(540, 100000)!, /thiếu 3 số 0/)
assert.ok(hoiTienLa(54001, 540000))
for (const [n, c] of [[0, 1000], [540000, 540000], [500000, 540000], [12500, 50000], [1234, 1234]] as const) assert.equal(hoiTienLa(n, c), null)
console.log('kiemTraTienLa OK')
