// Sổ công nợ tiền của MỘT khách (màn chi tiết khách, 10/12/2026). Hàm thuần để test
// (scripts/kiemTraSoNoKhach.ts).
//
// Công nợ trên máy chủ (CongNoKhach.NoTien) = đầu kỳ + ghi nợ trên hoá đơn (khi chốt
// chuyến) + CK kế toán báo "không thấy" − thu nợ (văn phòng ngay; tài xế khi chốt
// chuyến) + đền vỏ khi tất toán. Ở đây dựng lại từng dòng để khách / kế toán xem;
// phần nào app không đọc được (tất toán vỏ, sửa đầu kỳ) lộ ra ở "lech".

export type LoaiNo = 'ghino' | 'ckhong' | 'thu'
export interface SuKienNo {
  ngay: string // YYYY-MM-DD
  thuTu?: number // giờ máy (ms) để xếp trong ngày
  loai: LoaiNo
  ma: string
  tang: number // làm nợ tăng
  giam: number // làm nợ giảm
  /** Chưa vào sổ: hoá đơn / phiếu thu của chuyến chưa chốt. */
  choChot: boolean
  ghiChu?: string
}
export type DongSo = SuKienNo & { du: number }

export const TEN_LOAI_NO: Record<LoaiNo, string> = { ghino: 'Ghi nợ hoá đơn', ckhong: 'CK không thấy tiền', thu: 'Thu nợ' }

const xep = (a: SuKienNo, b: SuKienNo) => a.ngay.localeCompare(b.ngay) || (a.thuTu ?? 0) - (b.thuTu ?? 0) || a.ma.localeCompare(b.ma)

/**
 * Dòng đã vào sổ, dư nợ luỹ kế từ đầu kỳ (cũ → mới). Phiếu chờ chốt để riêng.
 * `lech` = nợ máy chủ − dư cuối (≠ 0: có tất toán vỏ / sửa đầu kỳ / chứng từ app không đọc được).
 */
export function soCaiNo(dauKy: number, sk: SuKienNo[], noHienTai: number | null) {
  let du = dauKy
  const dong: DongSo[] = []
  for (const s of sk.filter((x) => !x.choChot).sort(xep)) {
    du += s.tang - s.giam
    dong.push({ ...s, du })
  }
  const choChot = sk.filter((x) => x.choChot).sort(xep)
  const tongCho = choChot.reduce((t, s) => t + s.tang - s.giam, 0)
  return { dong, choChot, duCuoi: du, tongCho, lech: noHienTai == null ? 0 : noHienTai - du }
}

/** Sự kiện nợ từ một hoá đơn (PhieuGiao). Ghi nợ chỉ vào sổ khi chuyến đã chốt; CK "không thấy" vào ngay. */
export function suKienTuHoaDon(h: {
  id: string; Ngay: string; GioMay?: number; ma: string
  TT: { TienMat: number; ChuyenKhoan: number; GhiNo: number }
  CK?: { TrangThai: string } | null
}, chuyenDaChot: boolean): SuKienNo[] {
  const kq: SuKienNo[] = []
  if (h.TT.GhiNo > 0) kq.push({ ngay: h.Ngay, thuTu: h.GioMay, loai: 'ghino', ma: h.ma, tang: h.TT.GhiNo, giam: 0, choChot: !chuyenDaChot })
  if (h.CK?.TrangThai === 'KhongThay' && h.TT.ChuyenKhoan > 0)
    kq.push({ ngay: h.Ngay, thuTu: (h.GioMay ?? 0) + 1, loai: 'ckhong', ma: h.ma, tang: h.TT.ChuyenKhoan, giam: 0, choChot: false })
  return kq
}

/** Sự kiện từ phiếu thu nợ: trừ tiền mặt + CK; CK "không thấy" thì cộng lại. */
export function suKienTuPhieuThu(t: {
  id: string; Ngay?: string | null; GioMay?: number; TienMat: number; ChuyenKhoan: number
  DaGhiSo?: boolean; CK?: { TrangThai: string } | null; GhiChu?: string | null
}, ngayDuPhong: string): SuKienNo[] {
  const ngay = t.Ngay ?? ngayDuPhong
  const ma = 'PT-' + t.id.slice(0, 6).toUpperCase()
  const kq: SuKienNo[] = [{ ngay, thuTu: t.GioMay, loai: 'thu', ma, tang: 0, giam: t.TienMat + t.ChuyenKhoan, choChot: t.DaGhiSo !== true, ghiChu: t.GhiChu ?? undefined }]
  if (t.CK?.TrangThai === 'KhongThay' && t.ChuyenKhoan > 0)
    kq.push({ ngay, thuTu: (t.GioMay ?? 0) + 1, loai: 'ckhong', ma, tang: t.ChuyenKhoan, giam: 0, choChot: false })
  return kq.filter((s) => s.tang + s.giam > 0)
}
