import assert from "node:assert/strict"
import { docPhieuHuy, tinhHuy, voDoiTuHuy } from "./huyLogic"

const b = { SanPhamId: "b", Ten: "Bình 20L", DonVi: "Bình", CoVo: true }
const t = { SanPhamId: "t", Ten: "Thùng", DonVi: "Thùng", CoVo: false }

// Đọc phiếu
assert.equal(docPhieuHuy({ Dong: [], VoHong: 0, LyDo: "Vỡ" }), "Phiếu huỷ chưa có gì.")
assert.equal(docPhieuHuy({ Dong: [{ ...b, SoLuong: 2 }], LyDo: "abc" }), "Chọn lý do huỷ.")
assert.equal(docPhieuHuy({ Dong: [{ ...b, SoLuong: 2 }], LyDo: "Khác", GhiChu: " " }), "Lý do \"Khác\" — ghi rõ chuyện gì.")
assert.equal(docPhieuHuy({ Dong: [{ ...b, SoLuong: 0 }], LyDo: "Vỡ" }), "Bình 20L: số huỷ phải là số nguyên lớn hơn 0.")
assert.equal(docPhieuHuy({ Dong: [{ ...b, SoLuong: 1 }, { ...b, SoLuong: 1 }], LyDo: "Vỡ" }), "Bình 20L bị lặp hai dòng.")
assert.equal(docPhieuHuy({ Dong: [], VoHong: -1, LyDo: "Vỡ" }), "Số vỏ rỗng hỏng không hợp lệ.")
const p = docPhieuHuy({ Dong: [{ ...b, SoLuong: 3, GiuVo: true }, { ...t, SoLuong: 2 }], VoHong: 4, LyDo: "Hết hạn", GhiChu: "lô tháng 6" })
assert.ok(typeof p !== "string")
assert.equal(p.Dong[1].GiuVo, false)

// Kho: b 10 đầy, t 5, vỏ 2. Huỷ 3 b giữ vỏ (+3 vỏ), 2 t, 4 vỏ hỏng → vỏ 2 + 3 − 4 = 1.
assert.deepEqual(tinhHuy(p, { Day: { b: 10, t: 5 }, Vo: 2 }), { Day: { b: 7, t: 3 }, Vo: 1 })
assert.equal(voDoiTuHuy(p), -1)
// Vỡ cả bình (không giữ vỏ): vỏ không đổi.
assert.deepEqual(tinhHuy({ Dong: [{ ...b, SoLuong: 2, GiuVo: false }], VoHong: 0 }, { Day: { b: 2 }, Vo: 0 }), { Day: { b: 0 }, Vo: 0 })
// GiuVo với hàng không vỏ: bỏ qua.
assert.deepEqual(tinhHuy({ Dong: [{ ...t, SoLuong: 1, GiuVo: true }], VoHong: 0 }, { Day: { t: 1 }, Vo: 0 }), { Day: { t: 0 }, Vo: 0 })
// Không cho âm
assert.equal(tinhHuy({ Dong: [{ ...b, SoLuong: 11, GiuVo: false }], VoHong: 0 }, { Day: { b: 10 }, Vo: 0 }), "Bình 20L: kho chỉ có 10 hàng đầy, không huỷ được 11.")
assert.equal(tinhHuy({ Dong: [], VoHong: 3 }, { Day: {}, Vo: 2 }), "Kho chỉ có 2 vỏ rỗng, không huỷ được 3 vỏ.")
console.log("huyLogic: OK")
