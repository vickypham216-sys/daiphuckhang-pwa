import assert from 'node:assert/strict'
import { linkChrome, nhanMay } from '../src/lib/caiDat'
const iS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const aC = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
assert.deepEqual(nhanMay(iS, 5), { hdh: 'ios', trongApp: false, safari: true })
assert.deepEqual(nhanMay(iS.replace('Version/17.5', 'CriOS/130.0'), 5), { hdh: 'ios', trongApp: false, safari: false })
assert.equal(nhanMay(iS.replace(' Safari/604.1', ' Zalo iOS/600'), 5).trongApp, true)
assert.equal(nhanMay(iS.replace(' Version/17.5 Mobile/15E148 Safari/604.1', ' Mobile/15E148'), 5).trongApp, true)
assert.deepEqual(nhanMay(aC, 5), { hdh: 'android', trongApp: false, safari: false })
assert.equal(nhanMay(aC.replace('SM-A155F)', 'SM-A155F; wv)') + ' Zalo android/1200', 5).trongApp, true)
assert.equal(nhanMay(mac, 0).hdh, 'maytinh'); assert.equal(nhanMay(mac, 5).hdh, 'ios')
assert.match(linkChrome('https://a.b/c'), /^intent:\/\/a\.b\/c#Intent;scheme=https;package=com\.android\.chrome;/)
console.log('kiemTraCaiDat: OK')
