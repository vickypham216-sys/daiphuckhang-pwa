// Ký nhận khi giao (Vicky 15/12/2026): mặc định không bắt buộc, nhưng không ký
// thì phải chọn lý do; khách có cờ BatBuocKy thì phải ký mới lưu được.
// Không giao được → không cần ký.
export const LY_DO_KHONG_KY = ['Gửi bảo vệ / lễ tân', 'Gửi người nhà / nhân viên', 'Khách vắng, để hàng tại chỗ', 'Khách không chịu ký'] as const

/** Ảnh chữ ký tối đa (ký tự data URL) — khớp firestore.rules ChuKy. */
export const CHU_KY_TOI_DA = 150000

export function kiemTraKy(o: { khongGiao: boolean; batBuoc: boolean; anh: string | null; lyDo: string }): string | null {
  if (o.khongGiao) return null
  if (o.anh) {
    if (!o.anh.startsWith('data:image/png;base64,')) return 'Chữ ký không hợp lệ — ký lại.'
    if (o.anh.length > CHU_KY_TOI_DA) return 'Chữ ký quá lớn — bấm "Ký lại" rồi ký gọn hơn.'
    return null
  }
  if (o.batBuoc) return 'Khách này bắt buộc ký nhận — nhờ khách ký vào khung.'
  if (!o.lyDo.trim()) return 'Khách chưa ký — chọn lý do không ký.'
  return null
}
