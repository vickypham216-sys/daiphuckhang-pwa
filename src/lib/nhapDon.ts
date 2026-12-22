// NHÁP ĐƠN (14/12/2026, Vicky: "đang lên đơn mà vào mục khác thì mất hết").
// Form đơn MỚI tự lưu vào máy (localStorage, theo tài khoản) mỗi lần đổi;
// mở lại "+ Đặt hàng" là tiếp tục. Tạo đơn xong hoặc bấm Huỷ thì xoá nháp.
// Chỉ nằm trên máy này — không đồng bộ giữa điện thoại và máy tính.
export interface NhapDon {
  kh: { id: string; Ten: string; DiaChi: string; SoDienThoai: string | null; GhiChu: string | null } | null
  ngay: string
  sl: Record<string, string>
  gia: Record<string, number>
  daChon: string[]
  ghiChu: string
  pttt: string
  xeChon: string
  /** Điểm giao hộ đang nhập (22/12/2026; nháp cũ không có). */
  diem?: { Ten: string; SoDienThoai: string; DiaChi: string; Hang: string }[]
  luc: number
}
const khoa = (uid: string) => `dpk-nhap-don-${uid}`

export function docNhap(uid: string): NhapDon | null {
  try {
    const s = localStorage.getItem(khoa(uid))
    if (!s) return null
    const d = JSON.parse(s) as NhapDon
    return d && Array.isArray(d.daChon) && typeof d.luc === 'number' ? d : null
  } catch { return null }
}
export function ghiNhap(uid: string, d: NhapDon) {
  try { localStorage.setItem(khoa(uid), JSON.stringify(d)) } catch { /* hết chỗ / chế độ riêng tư: bỏ qua */ }
}
export function xoaNhap(uid: string) {
  try { localStorage.removeItem(khoa(uid)) } catch { /* bỏ qua */ }
}
/** Nháp có gì đáng giữ không (đã chọn khách hoặc có hàng). */
export const coNoiDung = (d: Pick<NhapDon, 'kh' | 'daChon'> | null) => !!d && (!!d.kh || d.daChon.length > 0)
