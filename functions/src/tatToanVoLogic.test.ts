import assert from "node:assert/strict"
import { docYeuCau, tinhTatToan, type YeuCauTatToan } from "./tatToanVoLogic"

const y = (x: Partial<YeuCauTatToan>) => ({ KhachHangId: "k", VoTra: 0, XuLy: "Den" as const, DonGiaDen: 50000, NgungKhach: false, GhiChu: "", ...x })
assert.equal(docYeuCau({ VoTra: 1 }), "Chưa chọn khách.")
assert.equal(docYeuCau({ KhachHangId: "k", VoTra: -1, XuLy: "Den" }), "Số vỏ khách trả không hợp lệ.")
assert.equal(docYeuCau({ KhachHangId: "k", VoTra: 1, XuLy: "?" }), "Chọn cách xử lý vỏ mất: đền hoặc xoá nợ.")
// Xoá nợ: đơn giá bị bỏ qua (luôn 0)
assert.deepEqual(docYeuCau({ KhachHangId: "k", VoTra: 2, XuLy: "XoaNo", DonGiaDen: 9, GhiChu: " khách chuyển nhà " }),
  { KhachHangId: "k", VoTra: 2, XuLy: "XoaNo", DonGiaDen: 0, NgungKhach: false, GhiChu: "khách chuyển nhà" })
assert.equal(tinhTatToan(0, y({})), "Khách không còn nợ vỏ — không cần tất toán.")
assert.equal(tinhTatToan(5, y({ VoTra: 6 })), "Khách chỉ đang nợ 5 vỏ.")
assert.deepEqual(tinhTatToan(5, y({ VoTra: 3 })), { VoTra: 3, VoMat: 2, TienDen: 100000 })
assert.deepEqual(tinhTatToan(5, y({ VoTra: 5, DonGiaDen: 0 })), { VoTra: 5, VoMat: 0, TienDen: 0 })
assert.equal(tinhTatToan(5, y({ VoTra: 3, DonGiaDen: 0 })), "Nhập đơn giá đền mỗi vỏ (hoặc chọn xoá nợ).")
assert.equal(tinhTatToan(5, y({ VoTra: 3, XuLy: "XoaNo", DonGiaDen: 0 })), "Xoá nợ vỏ mất cần ghi lý do.")
assert.deepEqual(tinhTatToan(5, y({ VoTra: 0, XuLy: "XoaNo", DonGiaDen: 0, GhiChu: "mất liên lạc" })), { VoTra: 0, VoMat: 5, TienDen: 0 })
console.log("tatToanVoLogic: OK")
