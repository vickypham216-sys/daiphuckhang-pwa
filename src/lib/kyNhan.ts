// Ký nhận khi giao (Vicky 15/12/2026): mặc định không bắt buộc; khách có cờ
// BatBuocKy thì phải ký mới lưu được. Bỏ ô "lý do không ký" (17/12/2026) —
// tài xế ghi vào "Ghi chú giao hàng" nếu cần.
// Không giao được → không cần ký.

/** Ảnh chữ ký tối đa (ký tự data URL) — khớp firestore.rules ChuKy. */
export const CHU_KY_TOI_DA = 150000

/** Không ký: hợp lệ (bỏ bắt chọn lý do 17/12/2026) — trừ khách bắt buộc ký. */
export function kiemTraKy(o: { khongGiao: boolean; batBuoc: boolean; anh: string | null }): string | null {
  if (o.khongGiao) return null
  if (o.anh) {
    if (!o.anh.startsWith('data:image/png;base64,')) return 'Chữ ký không hợp lệ — ký lại.'
    if (o.anh.length > CHU_KY_TOI_DA) return 'Chữ ký quá lớn — bấm "Ký lại" rồi ký gọn hơn.'
    return null
  }
  if (o.batBuoc) return 'Khách này bắt buộc ký nhận — nhờ khách ký vào khung.'
  return null
}
