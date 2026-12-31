// Đơn ngày trước chưa giao được → tự hiện ở Điều phối ngày sau (31/12/2026, Vicky). Hàm thuần.
// Gồm: đơn còn chờ gán xe, và đơn tài xế bấm "Không giao được" trong SO_NGAY_GIAO_LAI ngày.
// Chỉ HIỆN; ngày giao chỉ đổi khi điều phối gán vào chuyến (máy chủ donSangNgay).
import { soNgayLui, type DonHang } from './donHang'

export const SO_NGAY_GIAO_LAI = 7
export function donCuChuaGiao<T extends Pick<DonHang, 'TrangThai' | 'NgayGiao' | 'DiaChi' | 'KhongGiaoLai' | 'GiaoLaiDon'>>(ds: T[], ngay: string, homNay: string): T[] {
  if (ngay < homNay) return [] // xem lại ngày cũ: để nguyên
  return ds.filter((d) => d.NgayGiao < ngay
    && (d.TrangThai === 'Moi' || (d.TrangThai === 'KhongGiao' && !d.KhongGiaoLai && !d.GiaoLaiDon && soNgayLui(d.NgayGiao, homNay) <= SO_NGAY_GIAO_LAI)))
    .sort((a, b) => a.NgayGiao.localeCompare(b.NgayGiao) || a.DiaChi.localeCompare(b.DiaChi, 'vi'))
}
