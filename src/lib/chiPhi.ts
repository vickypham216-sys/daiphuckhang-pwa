// Chi phí — CHỈ Admin nhập (Vicky chốt 07/12/2026). Hàm thuần — test ở
// scripts/kiemTraChiPhi.ts; rules kiểm lại ở firestore.rules (chiPhiHopLe,
// danhMucChiPhiHopLe).
//
// DANH MỤC CHI PHÍ (07/12/2026, như Mia): nhóm nằm ở Firestore `DanhMucChiPhi/{MaNhom}`,
// Admin tự thêm / đổi tên / ngưng — không phải sửa mã rồi deploy.
//   - Màn nhập vẫn CHỌN từ danh mục, không gõ tay (tránh "Xăng" / "xăng" / "xang").
//   - Nhóm đã dùng: NGƯNG, không xoá (xoá thì phiếu cũ mất tên nhóm). Rules cấm xoá.
//   - Mã (doc id) không bao giờ đổi; đổi TÊN thoải mái — phiếu cũ vẫn gom đúng nhóm.
//   - GanVoi (xe | nhân viên | không) và BatBuocGhiChu KHOÁ sau khi tạo: đổi
//     GanVoi thì phiếu cũ đang gắn xe thành sai luật, sửa lại không được.

export type GanVoi = 'xe' | 'nhanvien' | 'khong'

export interface NhomCP {
  MaNhom: string
  Ten: string
  TrangThai: 'Active' | 'Inactive'
  GanVoi: GanVoi
  BatBuocGhiChu: boolean
}

/** Bốn nhóm có từ trước khi có danh mục — MÃ GIỮ Y HỆT để phiếu cũ không mất tên nhóm. */
export const NHOM_CO_SAN: NhomCP[] = [
  { MaNhom: 'Xang', Ten: 'Xăng', TrangThai: 'Active', GanVoi: 'xe', BatBuocGhiChu: false },
  { MaNhom: 'SuaXe', Ten: 'Sửa xe', TrangThai: 'Active', GanVoi: 'xe', BatBuocGhiChu: false },
  { MaNhom: 'Luong', Ten: 'Lương', TrangThai: 'Active', GanVoi: 'nhanvien', BatBuocGhiChu: false },
  { MaNhom: 'Khac', Ten: 'Khác', TrangThai: 'Active', GanVoi: 'khong', BatBuocGhiChu: true },
]

export const TEN_GAN_VOI: Record<GanVoi, string> = { xe: 'Gắn xe', nhanvien: 'Gắn nhân viên', khong: 'Không gắn' }

/** Mã từ tên: bỏ dấu, viết liền hoa đầu chữ ("Phí ngân hàng" → "PhiNganHang"). */
export function maTuTen(ten: string): string {
  return ten.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('').slice(0, 30)
}

/** Lỗi khi thêm nhóm mới, hoặc null. */
export function kiemTraNhomMoi(ten: string, ds: Pick<NhomCP, 'MaNhom' | 'Ten'>[]): string | null {
  const t = ten.trim()
  if (!t) return 'Nhập tên nhóm.'
  if (t.length > 40) return 'Tên nhóm tối đa 40 ký tự.'
  const ma = maTuTen(t)
  if (!ma) return 'Tên nhóm phải có chữ hoặc số.'
  const trung = ds.find((n) => n.MaNhom === ma || n.Ten.trim().toLowerCase() === t.toLowerCase())
  if (trung) return `Đã có nhóm "${trung.Ten}".`
  return null
}

export interface ChiPhi {
  Ngay: string; Nhom: string; SoTien: number
  /** Nhóm gắn xe: xe nào (null = chung). */
  XeId: string | null; BienSo: string | null
  /** Nhóm gắn nhân viên: trả cho ai (null = nhiều người / chung). */
  NhanVienId: string | null; TenNhanVien: string | null
  GhiChu: string | null
  /** Chi từ quỹ nào (sổ quỹ). Phiếu cũ không có = tiền mặt. */
  HinhThuc?: 'TienMat' | 'ChuyenKhoan'
}

/** `nhom` = nhóm trong danh mục (undefined nếu không có). `moi` = phiếu mới hoặc đổi sang nhóm này (nhóm phải đang dùng). */
export function kiemTraChiPhi(c: ChiPhi, homNay: string, nhom: NhomCP | undefined, moi = true): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.Ngay)) return 'Ngày không hợp lệ.'
  if (c.Ngay > homNay) return 'Không ghi chi phí cho ngày trong tương lai.'
  if (!nhom) return 'Chọn nhóm chi phí.'
  if (moi && nhom.TrangThai !== 'Active') return `Nhóm "${nhom.Ten}" đã ngưng dùng.`
  if (!Number.isInteger(c.SoTien) || c.SoTien <= 0) return 'Số tiền phải lớn hơn 0.'
  if (c.SoTien >= 10_000_000_000) return 'Số tiền quá lớn — gõ dư số 0?'
  if (nhom.GanVoi !== 'xe' && c.XeId) return `${nhom.Ten} không gắn với xe.`
  if (nhom.GanVoi !== 'nhanvien' && c.NhanVienId) return `${nhom.Ten} không gắn với nhân viên.`
  if (nhom.BatBuocGhiChu && !(c.GhiChu ?? '').trim()) return `Chi phí "${nhom.Ten}" — ghi rõ là khoản gì.`
  if ((c.GhiChu ?? '').length > 300) return 'Ghi chú tối đa 300 ký tự.'
  return null
}

/** Tổng theo nhóm, theo xe (chỉ phiếu thuộc nhóm gắn xe) và tổng cộng. */
export function tongChiPhi(ds: Pick<ChiPhi, 'Nhom' | 'SoTien' | 'BienSo'>[], nhomXe: Set<string>) {
  const nhom: Record<string, number> = {}, xe: Record<string, number> = {}
  let tong = 0
  for (const c of ds) {
    nhom[c.Nhom] = (nhom[c.Nhom] ?? 0) + c.SoTien
    if (nhomXe.has(c.Nhom)) { const k = c.BienSo ?? 'Chung'; xe[k] = (xe[k] ?? 0) + c.SoTien }
    tong += c.SoTien
  }
  return { nhom, xe, tong }
}

/** Thống kê từng nhóm cho màn danh mục: tháng này, từ đầu năm, số phiếu, ngày dùng cuối. */
export function thongKeNhom(ds: Pick<ChiPhi, 'Nhom' | 'SoTien' | 'Ngay'>[], dauThang: string, dauNam: string) {
  const tk: Record<string, { thang: number; nam: number; soPhieu: number; cuoi: string }> = {}
  for (const c of ds) {
    if (c.Ngay < dauNam) continue
    const t = (tk[c.Nhom] ??= { thang: 0, nam: 0, soPhieu: 0, cuoi: '' })
    t.nam += c.SoTien; t.soPhieu += 1
    if (c.Ngay >= dauThang) t.thang += c.SoTien
    if (c.Ngay > t.cuoi) t.cuoi = c.Ngay
  }
  return tk
}

/** Danh mục đang dùng trước, rồi theo tiền từ đầu năm giảm dần, rồi theo tên. */
export function xepNhom(ds: NhomCP[], tk: Record<string, { nam: number }>) {
  return [...ds].sort((a, b) => a.TrangThai !== b.TrangThai ? (a.TrangThai === 'Active' ? -1 : 1)
    : (tk[b.MaNhom]?.nam ?? 0) - (tk[a.MaNhom]?.nam ?? 0) || a.Ten.localeCompare(b.Ten, 'vi'))
}
