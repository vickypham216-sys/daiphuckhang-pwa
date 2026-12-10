// Thông tin xuất hoá đơn của khách (tab "Thông tin xuất hoá đơn", mẫu KiotViet — 10/12/2026).
// Chỉ lưu trên KhachHang; app chưa phát hành HĐĐT, kế toán dùng để lập hoá đơn bên phần mềm HĐĐT.

/** Người mua cá nhân hay tổ chức. */
export type LoaiNguoiMua = 'CaNhan' | 'CongTy'
export const TEN_LOAI_NGUOI_MUA: Record<LoaiNguoiMua, string> = { CaNhan: 'Cá nhân', CongTy: 'Công ty / hộ kinh doanh' }

/**
 * MST: 10 số (doanh nghiệp), 10 số + "-" + 3 số (chi nhánh), hoặc 12 số (cá nhân dùng số CCCD).
 * Bỏ khoảng trắng / dấu chấm; "0101234567 001" → "0101234567-001". Sai → null.
 */
export function chuanMST(s: string): string | null {
  const t = s.replace(/[\s.]/g, '')
  if (/^\d{10}$/.test(t) || /^\d{12}$/.test(t)) return t
  const m = t.replace(/_/g, '-').match(/^(\d{10})-?(\d{3})$/)
  return m ? `${m[1]}-${m[2]}` : null
}

export interface XuatHD {
  LoaiNguoiMua?: unknown
  TenXuatHD?: unknown
  MaSoThue?: unknown
  DiaChiXuatHD?: unknown
  EmailNhanHD?: unknown
  CCCD?: unknown
  NganHang?: unknown
  SoTaiKhoan?: unknown
}

const co = (v: unknown) => v != null && String(v).trim() !== ''

/** Kiểm & chuẩn hoá tại chỗ. Trả lỗi tiếng Việt hoặc null. */
export function kiemTraXuatHD(d: XuatHD): string | null {
  if (co(d.MaSoThue)) {
    const m = chuanMST(String(d.MaSoThue))
    if (!m) return `Mã số thuế "${String(d.MaSoThue)}" không hợp lệ (10 số, 10 số-3 số chi nhánh, hoặc 12 số CCCD).`
    d.MaSoThue = m
  }
  if (co(d.CCCD)) {
    const c = String(d.CCCD).replace(/\s/g, '')
    if (!/^\d{12}$/.test(c)) return `Số CCCD "${String(d.CCCD)}" không hợp lệ (cần 12 số).`
    d.CCCD = c
  }
  if (co(d.EmailNhanHD) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.EmailNhanHD).trim()))
    return `Email nhận hoá đơn "${String(d.EmailNhanHD)}" không hợp lệ.`
  if (co(d.SoTaiKhoan)) {
    const t = String(d.SoTaiKhoan).replace(/[\s.-]/g, '')
    if (!/^\d{6,20}$/.test(t)) return `Số tài khoản "${String(d.SoTaiKhoan)}" không hợp lệ (6–20 chữ số).`
    d.SoTaiKhoan = t
  }
  if (d.LoaiNguoiMua === 'CongTy') {
    if (!co(d.TenXuatHD)) return 'Xuất hoá đơn cho công ty: thiếu tên đơn vị.'
    if (!co(d.MaSoThue)) return 'Xuất hoá đơn cho công ty: thiếu mã số thuế.'
    if (!co(d.DiaChiXuatHD)) return 'Xuất hoá đơn cho công ty: thiếu địa chỉ xuất hoá đơn.'
  }
  return null
}

/** Một dòng tóm tắt để kế toán chép sang phần mềm HĐĐT; null nếu khách chưa khai gì. */
export function tomTatXuatHD(d: XuatHD): string | null {
  const ds = [d.TenXuatHD, co(d.MaSoThue) ? `MST ${String(d.MaSoThue)}` : null, d.DiaChiXuatHD, d.EmailNhanHD,
    co(d.CCCD) ? `CCCD ${String(d.CCCD)}` : null].filter(co).map(String)
  return ds.length ? ds.join(' · ') : null
}
