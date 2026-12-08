import assert from "node:assert/strict"
import { docYeuCauQuyVo, tinhQuyVo } from "./quyVoNccLogic"

assert.deepEqual(docYeuCauQuyVo({ NCCId: "n1", DonGia: 30000, Ngay: "2026-12-31", GhiChu: "  T12 " }), { NCCId: "n1", DonGia: 30000, Ngay: "2026-12-31", GhiChu: "T12" })
assert.equal(typeof docYeuCauQuyVo({ NCCId: "n1", DonGia: 0, Ngay: "2026-12-31" }), "string")
assert.equal(typeof docYeuCauQuyVo({ NCCId: "", DonGia: 1, Ngay: "2026-12-31" }), "string")
assert.equal(typeof docYeuCauQuyVo({ NCCId: "n1", DonGia: 1.5, Ngay: "2026-12-31" }), "string")
// thiếu 10 vỏ → mình nợ thêm 300.000
assert.deepEqual(tinhQuyVo(10, 30000), { SoVo: 10, TienVo: 300000 })
// trả dư 4 vỏ → NCC trả lại 120.000 (trừ nợ)
assert.deepEqual(tinhQuyVo(-4, 30000), { SoVo: -4, TienVo: -120000 })
assert.equal(typeof tinhQuyVo(0, 30000), "string")
console.log("quyVoNccLogic: OK")
