// TIỀN TÀI XẾ CÒN THIẾU & NỘP BÙ (23/12/2026, Vicky). Thiếu của một chuyến = phải nộp −
// kế toán đã nhận − đã nộp bù (Chuyen.NopTien.DaBu). Mỗi lần nộp bù là một phiếu NopBu,
// trừ chuyến thiếu cũ nhất trước. Không tự lấy tiền dư chuyến này bù thiếu chuyến kia.
// Hàm thuần, dùng chung app + máy chủ — test: nopBuLogic.test.ts.
export interface NopTienBu { TrangThai: string; PhaiNop: number; SoNhan?: number; DaBu?: number }
export interface ChuyenThieu { id: string; Ngay: string; SoChuyen: number; NopTien?: NopTienBu }
export interface PhanBu { ChuyenId: string; SoTien: number }

export const conThieu = (nt: NopTienBu | null | undefined): number =>
  nt?.TrangThai === "DaNop" ? Math.max(0, nt.PhaiNop - (nt.SoNhan ?? 0) - (nt.DaBu ?? 0)) : 0

/** Chuyến còn thiếu, cũ trước. */
export const dsThieu = <T extends ChuyenThieu>(ds: T[]): T[] =>
  ds.filter((c) => conThieu(c.NopTien) > 0).sort((a, b) => a.Ngay.localeCompare(b.Ngay) || a.SoChuyen - b.SoChuyen || a.id.localeCompare(b.id))

/** Chia tiền nộp bù vào các chuyến thiếu. `thayThieu` = tổng thiếu người bấm đang nhìn thấy. */
export function chiaNopBu(ds: ChuyenThieu[], so: unknown, thayThieu: unknown): PhanBu[] | string {
  if (typeof so !== "number" || !Number.isInteger(so) || so <= 0) return "Nhập số tiền nộp bù."
  const thieu = dsThieu(ds)
  const tong = thieu.reduce((t, c) => t + conThieu(c.NopTien), 0)
  if (tong !== thayThieu) return "Số còn thiếu vừa thay đổi — xem lại rồi ghi."
  if (so > tong) return `Chỉ còn thiếu ${tong.toLocaleString("vi-VN")}đ — không nộp bù nhiều hơn được.`
  let con = so
  const kq: PhanBu[] = []
  for (const c of thieu) {
    const n = Math.min(con, conThieu(c.NopTien))
    if (n > 0) { kq.push({ ChuyenId: c.id, SoTien: n }); con -= n }
  }
  return kq
}
