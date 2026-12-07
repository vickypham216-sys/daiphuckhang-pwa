// TẤT TOÁN VỎ (07/12/2026) — khách nghỉ mua, đóng sổ vỏ với họ. Dùng chung app + máy chủ.
//
// Khách còn mua đều thì nợ vỏ tự tiêu ở lần giao sau. Khách bỏ hẳn thì khoản
// nợ đó nằm lại mãi. Màn này: khách trả lại bao nhiêu vỏ (vào kho), phần còn
// lại là VỎ MẤT, xử lý MỘT trong hai cách — người làm chọn tại chỗ, app không
// tự quyết giá:
//   - Đền: số vỏ mất × đơn giá đền (người làm nhập) → cộng vào NỢ TIỀN của
//     khách, thu như mọi khoản nợ khác (Thu nợ).
//   - Xoá nợ: không đền — bắt buộc ghi lý do.
// Sau tất toán: nợ vỏ = 0. Có thể ngưng khách luôn.

export type XuLyVoMat = "Den" | "XoaNo"

export interface YeuCauTatToan {
  KhachHangId: string
  VoTra: number
  XuLy: XuLyVoMat
  DonGiaDen: number
  NgungKhach: boolean
  GhiChu: string
}

export interface KetQuaTatToan { VoTra: number; VoMat: number; TienDen: number }

const nguyen = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0

export function docYeuCau(x: Record<string, unknown> | null | undefined): YeuCauTatToan | string {
  if (!x || typeof x.KhachHangId !== "string" || !x.KhachHangId) return "Chưa chọn khách."
  if (!nguyen(x.VoTra) || x.VoTra > 100_000) return "Số vỏ khách trả không hợp lệ."
  if (x.XuLy !== "Den" && x.XuLy !== "XoaNo") return "Chọn cách xử lý vỏ mất: đền hoặc xoá nợ."
  const gia = x.XuLy === "Den" ? x.DonGiaDen : 0
  if (!nguyen(gia) || gia > 10_000_000) return "Đơn giá đền không hợp lệ."
  const ghiChu = typeof x.GhiChu === "string" ? x.GhiChu.trim().slice(0, 300) : ""
  return { KhachHangId: x.KhachHangId, VoTra: x.VoTra, XuLy: x.XuLy, DonGiaDen: gia, NgungKhach: x.NgungKhach === true, GhiChu: ghiChu }
}

/** `noVo` = số vỏ khách đang nợ (tổng, vỏ chung). */
export function tinhTatToan(noVo: number, y: YeuCauTatToan): KetQuaTatToan | string {
  if (noVo <= 0) return "Khách không còn nợ vỏ — không cần tất toán."
  if (y.VoTra > noVo) return `Khách chỉ đang nợ ${noVo} vỏ.`
  const voMat = noVo - y.VoTra
  if (voMat > 0 && y.XuLy === "Den" && y.DonGiaDen <= 0) return "Nhập đơn giá đền mỗi vỏ (hoặc chọn xoá nợ)."
  if (voMat > 0 && y.XuLy === "XoaNo" && !y.GhiChu) return "Xoá nợ vỏ mất cần ghi lý do."
  return { VoTra: y.VoTra, VoMat: voMat, TienDen: y.XuLy === "Den" ? voMat * y.DonGiaDen : 0 }
}
