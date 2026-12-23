// NHẬN TIỀN TÀI XẾ — ĐẾM TRƯỚC, SỐ SAU (23/12/2026, Vicky). Kế toán đếm tiền thật và
// nhập trước, app mới hiện số phải nộp. Lần đếm đầu được giữ lại dù đếm lại bao nhiêu
// lần. Hàm thuần — test: nhanTienLogic.test.ts.
import type { NopTien } from "./suaThuLogic"

export interface DemTien { LanDau: number; Gan: number; SoLan: number }
const hopLe = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 1_000_000_000

/** Bước 1: ghi số vừa đếm. */
export function ghiDem(nt: NopTien | null | undefined, so: unknown): DemTien | string {
  if (nt?.TrangThai !== "ChoNop") return "Chuyến này không còn chờ nộp tiền (có thể đã nhận rồi)."
  if (!hopLe(so)) return "Nhập số tiền đếm được."
  const cu = nt.Dem as DemTien | undefined
  return { LanDau: cu?.LanDau ?? so, Gan: so, SoLan: (cu?.SoLan ?? 0) + 1 }
}

/** Bước 2: nhận theo số đếm gần nhất. `thayPhaiNop` = số phải nộp người bấm đang nhìn thấy. */
export function nhanTien(nt: NopTien | null | undefined, thayPhaiNop: unknown, lyDo: string): { SoNhan: number; ChenhLech: number; LyDoLech: string | null } | string {
  if (nt?.TrangThai !== "ChoNop") return "Chuyến này không còn chờ nộp tiền (có thể đã nhận rồi)."
  const dem = nt.Dem as DemTien | undefined
  if (!dem) return "Chưa đếm tiền."
  if (thayPhaiNop !== nt.PhaiNop) return "Số phải nộp vừa thay đổi (có người sửa phiếu thu) — xem lại rồi bấm nhận."
  const lech = dem.Gan - nt.PhaiNop
  if (lech !== 0 && !lyDo) return "Tiền lệch — cần ghi lý do."
  return { SoNhan: dem.Gan, ChenhLech: lech, LyDoLech: lech ? lyDo : null }
}
