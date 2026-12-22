// SAO CHÉP HOÁ ĐƠN CŨ → ĐƠN ĐẶT HÀNG MỚI (22/12/2026, Vicky). Phần tính thuần để test.
import { diemGiaoCua, type DonHang, type DongDon } from './donHang'
import type { HoaDon } from './hoaDon'

/** Khung đơn mới lấy từ hoá đơn: khách, hàng, số lượng đã giao, giá đã bán.
 *  Không chép tiền, vỏ, xe, ngày, ghi chú. Hoá đơn "không giao được" → lấy số đã đặt. */
export function donTuHoaDon(h: HoaDon, ma: string, kh?: Record<string, unknown>): DonHang & { id: string } {
  const gop = new Map<string, DongDon>()
  for (const d of h.Dong) {
    const n = h.KhongGiao ? d.SoLuongDon : d.SoLuong
    if (!(n > 0)) continue
    const cu = gop.get(d.SanPhamId)
    if (cu) cu.SoLuong += n
    else gop.set(d.SanPhamId, { SanPhamId: d.SanPhamId, Ten: d.Ten, DonVi: d.DonVi, CoVo: (d as { CoVo?: boolean }).CoVo === true, SoLuong: n, DonGia: h.KhongGiao ? d.GiaDon : d.DonGia })
  }
  return {
    id: '', MaDon: ma, KhachHangId: h.KhachHangId ?? '',
    TenKhach: String(kh?.Ten ?? h.TenKhach), DiaChi: String(kh?.DiaChi ?? h.DiaChi ?? ''),
    SoDienThoai: (kh?.SoDienThoai as string) ?? null, GhiChuKhach: (kh?.GhiChu as string) ?? null,
    NgayGiao: h.Ngay, Dong: [...gop.values()], GhiChu: null, TrangThai: 'Moi', ChuyenId: null,
    DiemGiao: diemGiaoCua(h), TaoBoi: '', TenNguoiTao: '',
  }
}

/** So đơn chép với danh mục hiện tại: hàng nào khác giá bán, hàng nào đã ngưng. */
export function soVoiHienTai(dong: DongDon[], sp: { id: string; GiaBan?: unknown }[]) {
  const m = new Map(sp.map((x) => [x.id, Number(x.GiaBan ?? 0)]))
  return {
    ngung: dong.filter((d) => !m.has(d.SanPhamId)),
    lechGia: dong.filter((d) => (m.get(d.SanPhamId) ?? 0) > 0 && m.get(d.SanPhamId) !== d.DonGia).map((d) => ({ ...d, giaMoi: m.get(d.SanPhamId)! })),
  }
}

// Chuyển từ màn Hoá đơn / Khách hàng sang màn Đặt hàng: để tạm trong bộ nhớ rồi đổi địa chỉ mục.
let cho: (DonHang & { id: string }) | null = null
export function moDonChep(d: DonHang & { id: string }) {
  cho = d
  location.hash = '#m=' + encodeURIComponent('Đặt hàng')
  window.scrollTo(0, 0)
}
export const xemDonChep = () => cho
export const xoaDonChep = () => { cho = null }
