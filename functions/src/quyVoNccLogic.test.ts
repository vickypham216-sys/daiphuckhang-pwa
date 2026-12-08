import assert from "node:assert/strict"
import { docYeuCauQuyVo, tinhQuyVo } from "./quyVoNccLogic"

assert.deepEqual(docYeuCauQuyVo({ NCCId: "n1", DonGia: 30000, SoVoNCC: -3, Ngay: "2026-12-31", GhiChu: "  T12 " }), { NCCId: "n1", DonGia: 30000, SoVoNCC: -3, Ngay: "2026-12-31", GhiChu: "T12" })
assert.equal(typeof docYeuCauQuyVo({ NCCId: "n1", DonGia: 0, Ngay: "2026-12-31" }), "string")
assert.equal(typeof docYeuCauQuyVo({ NCCId: "", DonGia: 1, SoVoNCC: 1, Ngay: "2026-12-31" }), "string")
assert.equal(typeof docYeuCauQuyVo({ NCCId: "n1", DonGia: 1.5, SoVoNCC: 1, Ngay: "2026-12-31" }), "string")
assert.equal(typeof docYeuCauQuyVo({ NCCId: "n1", DonGia: 1, Ngay: "2026-12-31" }), "string") // thiếu số NCC
// khớp: thiếu 10 vỏ → mình nợ thêm 300.000
assert.deepEqual(tinhQuyVo(10, 10, 30000), { SoVo: 10, SoVoNCC: 10, Lech: 0, TienVo: 300000 })
// trả dư 4 vỏ → NCC trả lại 120.000 (trừ nợ)
assert.deepEqual(tinhQuyVo(-4, -4, 30000), { SoVo: -4, SoVoNCC: -4, Lech: 0, TienVo: -120000 })
// lệch: app 10, NCC tính 12 → tiền theo NCC, lệch +2
assert.deepEqual(tinhQuyVo(10, 12, 30000), { SoVo: 10, SoVoNCC: 12, Lech: 2, TienVo: 360000 })
// app 0 nhưng NCC tính 3 → vẫn quy được (đối chiếu bắt lỗi)
assert.deepEqual(tinhQuyVo(0, 3, 1000), { SoVo: 0, SoVoNCC: 3, Lech: 3, TienVo: 3000 })
assert.equal(typeof tinhQuyVo(0, 0, 30000), "string")
console.log("quyVoNccLogic: OK")
