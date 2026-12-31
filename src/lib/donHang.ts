// Đơn hàng — kiểu dữ liệu và phép tính thuần (không đụng Firebase) để test.
//
// Quy trình (Vicky chốt 20/11/2026): Sales nhận đơn (điện thoại, Zalo) và
// nhập trong ngày; sáng hôm sau Điều phối gán đơn vào chuyến xe.
//
// Đơn CHỤP LẠI tên/địa chỉ khách và tên/giá sản phẩm lúc tạo: khách đổi địa
// chỉ, sản phẩm đổi giá về sau thì đơn cũ không được đổi theo.

export type TrangThaiDon = 'Moi' | 'DaGan' | 'DaGiao' | 'KhongGiao' | 'Huy'

export const TEN_TRANG_THAI_DON: Record<TrangThaiDon, string> = {
  Moi: 'Chờ gán xe',
  DaGan: 'Đã gán xe',
  DaGiao: 'Đã giao',
  KhongGiao: 'Không giao được',
  Huy: 'Đã huỷ',
}

export interface DongDon {
  SanPhamId: string
  Ten: string
  DonVi: string
  CoVo: boolean
  SoLuong: number
  DonGia: number
}

export interface DonHang {
  /** Mã đặt hàng DH000001 (từ 09/12/2026; đơn cũ / tạo lúc mất mạng: không có). */
  MaDon?: string | null
  /** Ngày tạo đơn theo nghiệp vụ (YYYY-MM-DD, sửa được — 17/12/2026). Không có = ngày của TaoLuc. */
  NgayTao?: string | null
  KhachHangId: string
  TenKhach: string
  DiaChi: string
  SoDienThoai: string | null
  GhiChuKhach: string | null
  NgayGiao: string // YYYY-MM-DD giờ Việt Nam
  Dong: DongDon[]
  GhiChu: string | null
  TrangThai: TrangThaiDon
  ChuyenId: string | null
  /** Nhãn chuyến khi đã gán, vd "51C-123.45 · C1" — để Sales thấy đơn đi xe nào. */
  XeGan?: string | null
  /** Xe người lên đơn chọn khi xe đó chưa có chuyến: khi điều phối tạo chuyến cho xe này, đơn tự vào chuyến. */
  XeDuKien?: { XeId: string; BienSo: string } | null
  TaoBoi: string
  TenNguoiTao: string
  LyDoHuy?: string
  /** Đơn ngày trước chưa giao được, đã dời sang ngày khác (31/12/2026): ngày giao ban đầu. */
  NgayGiaoGoc?: string | null
  /** Đơn "không giao được": id đơn mới thay nó / khách không lấy nữa. Đơn mới: đơn gốc. */
  GiaoLaiDon?: string | null
  KhongGiaoLai?: boolean
  GiaoLaiTu?: { Id: string; MaDon: string | null } | null
  /** Dòng hàng lúc mới tạo — để so với lúc giao (nhân viên có sửa đơn không). */
  DongBanDau?: DongDon[]
  /** Lần sửa nội dung đơn gần nhất (khác SuaLuc: SuaLuc đổi cả khi gán xe / giao). */
  SuaDonLuc?: unknown
  TenNguoiSua?: string
  SoLanSua?: number
  /** Kênh bán: id trong danh mục KenhBan (hoặc kênh có sẵn) + tên lúc lên đơn. Bắt buộc với đơn mới từ 10/12/2026. */
  KenhBanId?: string | null
  KenhBan?: string | null
  /** Người nhận đặt (nhân viên nhận đơn từ khách; có thể khác người nhập). */
  NguoiNhanDat?: string | null
  /** Giao nhiều điểm (17/12/2026, Vicky): đại lý đặt MỘT đơn tổng, nhờ giao tới
   *  các khách của đại lý. Đơn đứng tên đại lý — cả đơn (tiền, vỏ thu ở các điểm)
   *  tính công nợ cho đại lý; khách cuối nợ thì tài xế ghi phiếu tay riêng. */
  DiemGiao?: DiemGiao[] | null
  /** Bản đầu (một điểm, vài phút 17/12/2026) — chỉ còn để đọc. */
  GiaoHo?: DiemGiao | null
  /** Khách hẹn trả bằng gì — dự kiến; thực tế xem phiếu giao. */
  ThanhToanDuKien?: 'TienMat' | 'ChuyenKhoan' | 'GhiNo' | null
}

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. `cong` = số ngày cộng thêm. */
export function ngayVN(cong = 0, bayGio: Date = new Date()): string {
  const d = new Date(bayGio.getTime() + cong * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)
}

/** "2026-11-21" → "T7 21/11" */
export function hienNgay(ngay: string): string {
  const [y, m, d] = ngay.split('-').map(Number)
  const thu = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${thu === 0 ? 'CN' : 'T' + (thu + 1)} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export const tienDong = (d: DongDon) => d.SoLuong * d.DonGia
export const tongTien = (dong: DongDon[]) => dong.reduce((s, d) => s + tienDong(d), 0)

/** "Bình 20L × 5, Thùng 500ml × 2" */
export const tomTatDong = (dong: DongDon[]) => dong.map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ')

export const LUI_NGAY_TOI_DA = 31
/** Số ngày từ `ngay` tới `homNay` (YYYY-MM-DD). */
export const soNgayLui = (ngay: string, homNay: string) => Math.round((Date.parse(homNay + 'T00:00:00Z') - Date.parse(ngay + 'T00:00:00Z')) / 86_400_000)

/** Lỗi tiếng Việt, hoặc null khi đơn hợp lệ để lưu. */
export function kiemTraDon(d: Pick<DonHang, 'KhachHangId' | 'NgayGiao' | 'Dong'>, homNay: string): string | null {
  if (!d.KhachHangId) return 'Chưa chọn khách.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.NgayGiao)) return 'Ngày giao không hợp lệ.'
  // Cho lùi ngày (Vicky 15/12/2026: nhập đơn bổ sung cho ngày đã qua), tối đa LUI_NGAY_TOI_DA ngày — chặn gõ nhầm năm.
  if (d.NgayGiao < homNay && soNgayLui(d.NgayGiao, homNay) > LUI_NGAY_TOI_DA) return `Ngày giao đã qua quá ${LUI_NGAY_TOI_DA} ngày — kiểm tra lại ngày.`
  if (d.Dong.length === 0) return 'Chưa có sản phẩm nào (số lượng phải lớn hơn 0).'
  for (const x of d.Dong) {
    if (!Number.isInteger(x.SoLuong) || x.SoLuong <= 0) return `${x.Ten}: số lượng phải là số nguyên lớn hơn 0.`
    if (x.SoLuong > 10_000) return `${x.Ten}: số lượng ${x.SoLuong} quá lớn, kiểm tra lại.`
    if (!Number.isFinite(x.DonGia) || x.DonGia < 0) return `${x.Ten}: đơn giá không hợp lệ.`
  }
  return null
}

export interface DiemGiao { Ten: string; SoDienThoai: string | null; DiaChi: string; Hang?: string | null }
export const DIEM_GIAO_TOI_DA = 10
/** Các điểm giao hộ của đơn (đọc cả bản cũ GiaoHo). */
export const diemGiaoCua = (d: { DiemGiao?: DiemGiao[] | null; GiaoHo?: DiemGiao | null }): DiemGiao[] =>
  d.DiemGiao?.length ? d.DiemGiao : d.GiaoHo ? [d.GiaoHo] : []
