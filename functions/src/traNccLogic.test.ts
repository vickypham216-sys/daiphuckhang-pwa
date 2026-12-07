import assert from "node:assert/strict"
import { docTraTien, loiHuyCoTien } from "./traNccLogic"

assert.deepEqual(docTraTien(undefined, false), { TraTienMat: 0, TraChuyenKhoan: 0 })
assert.deepEqual(docTraTien({ TraTienMat: 0, TraChuyenKhoan: 0 }, false), { TraTienMat: 0, TraChuyenKhoan: 0 })
assert.equal(docTraTien({ TraTienMat: 1000 }, false), "Tài khoản này chưa được giao quyền trả tiền NCC.")
assert.deepEqual(docTraTien({ TraTienMat: 1000, TraChuyenKhoan: 500 }, true), { TraTienMat: 1000, TraChuyenKhoan: 500 })
assert.equal(docTraTien({ TraTienMat: -1 }, true), "Số tiền trả NCC không hợp lệ.")
assert.equal(docTraTien({ TraChuyenKhoan: 1.5 }, true), "Số tiền trả NCC không hợp lệ.")
assert.equal(docTraTien({ TraTienMat: "100" }, true), "Số tiền trả NCC không hợp lệ.")
assert.equal(loiHuyCoTien({}), null)
assert.equal(loiHuyCoTien({ TraTienMat: 0, TraChuyenKhoan: 0 }), null)
assert.match(loiHuyCoTien({ TraTienMat: 500000 })!, /Admin sửa số đã trả về 0/)
console.log("traNccLogic: OK")
