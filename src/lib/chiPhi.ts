// Chi phí (Vicky chốt 07/12/2026: 3 nhóm Xăng · Sửa xe · Lương; CHỈ Admin
// nhập). Hàm thuần — scripts/kiemTraChiPhi.ts. Rules kiểm lại ở firestore.rules
// (chiPhiHopLe) — đổi nhóm thì sửa CẢ HAI chỗ.

export const NHOM_CHI_PHI = [
  { ma: 'Xang', ten: 'Xăng', theoXe: true },
  { ma: 'SuaXe', ten: 'Sửa xe', theoXe: true },
  { ma: 'Luong', ten: 'Lương', theoXe: false },
  // "Khác" (07/12/2026): điện, thuê kho, phí ngân hàng… — BẮT BUỘC ghi chú,
  // không gắn xe / nhân viên. Thấy một khoản "Khác" lặp lại đều thì nên tách nhóm riêng.
  { ma: 'Khac', ten: 'Khác', theoXe: false },
] as const
export type NhomChiPhi = (typeof NHOM_CHI_PHI)[number]['ma']
export const tenNhom = (m: string) => NHOM_CHI_PHI.find((n) => n.ma === m)?.ten ?? m
export const theoXe = (m: string) => NHOM_CHI_PHI.find((n) => n.ma === m)?.theoXe === true

export interface ChiPhi {
  Ngay: string; Nhom: NhomChiPhi; SoTien: number
  /** Xăng / sửa xe: xe nào (null = chung). */
  XeId: string | null; BienSo: string | null
  /** Lương: trả cho ai (null = nhiều người / chung). */
  NhanVienId: string | null; TenNhanVien: string | null
  GhiChu: string | null
}

export function kiemTraChiPhi(c: ChiPhi, homNay: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.Ngay)) return 'Ngày không hợp lệ.'
  if (c.Ngay > homNay) return 'Không ghi chi phí cho ngày trong tương lai.'
  if (!NHOM_CHI_PHI.some((n) => n.ma === c.Nhom)) return 'Chọn nhóm chi phí.'
  if (!Number.isInteger(c.SoTien) || c.SoTien <= 0) return 'Số tiền phải lớn hơn 0.'
  if (c.SoTien >= 10_000_000_000) return 'Số tiền quá lớn — gõ dư số 0?'
  if (!theoXe(c.Nhom) && c.XeId) return `${tenNhom(c.Nhom)} không gắn với xe.`
  if (c.Nhom !== 'Luong' && c.NhanVienId) return `${tenNhom(c.Nhom)} không gắn với nhân viên.`
  if (c.Nhom === 'Khac' && !(c.GhiChu ?? '').trim()) return 'Chi phí "Khác" — ghi rõ là khoản gì.'
  if ((c.GhiChu ?? '').length > 300) return 'Ghi chú tối đa 300 ký tự.'
  return null
}

/** Tổng theo nhóm, theo xe (chỉ nhóm theo xe) và tổng cộng. */
export function tongChiPhi(ds: Pick<ChiPhi, 'Nhom' | 'SoTien' | 'BienSo'>[]) {
  const nhom: Record<string, number> = {}, xe: Record<string, number> = {}
  let tong = 0
  for (const c of ds) {
    nhom[c.Nhom] = (nhom[c.Nhom] ?? 0) + c.SoTien
    if (theoXe(c.Nhom)) { const k = c.BienSo ?? 'Chung'; xe[k] = (xe[k] ?? 0) + c.SoTien }
    tong += c.SoTien
  }
  return { nhom, xe, tong }
}
