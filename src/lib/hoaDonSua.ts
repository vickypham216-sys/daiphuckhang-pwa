// Lịch sử sửa / huỷ hoá đơn (PhieuGiaoSua, máy chủ ghi — 17/12/2026).
// Dùng cho thẻ "Cần xử lý" ở Tổng quan và mục soát ở Kế toán.
import { Timestamp } from 'firebase/firestore'

interface TienTT { GhiNo: number; TienMat?: number; ChuyenKhoan?: number }
export interface BanSua {
  PhieuId: string
  Loai: 'Sua' | 'Huy'
  DaChot: boolean
  TraVeKho?: boolean
  /** Sửa tiền đã thu (suaTienThu, 23/12/2026); LaPhieuThu = phiếu thu nợ, không phải hoá đơn. */
  LaTienThu?: boolean
  LaPhieuThu?: boolean
  NoTienThem?: number
  Truoc: { TenKhach?: string; BienSo?: string; SoChuyen?: number; Ngay?: string; PhaiThu?: number; TT?: TienTT }
  Sau: { Ngay?: string; PhaiThu?: number; TT?: TienTT } | null
  CongNo?: { NoTien: number; NoVo: number }
  TraKho?: number
  LyDo: string
  TenNguoi: string
  Boi?: string
  ChoSoat?: boolean
  DaSoat?: boolean
  TenNguoiSoat?: string
  SoatLuc?: Timestamp
  GhiChuSoat?: string | null
  Luc?: Timestamp
}

/** [đầu ngày, đầu ngày hôm sau) theo giờ Việt Nam, ngày dạng YYYY-MM-DD. */
export function khoangNgay(ngay: string): [Timestamp, Timestamp] {
  const dau = new Date(`${ngay}T00:00:00+07:00`)
  return [Timestamp.fromDate(dau), Timestamp.fromDate(new Date(dau.getTime() + 86_400_000))]
}

/** Chênh lệch công nợ tiền của một lần sửa / huỷ (dương = khách nợ thêm). */
export function chenhNo(b: BanSua): number {
  if (b.Loai === 'Huy') return b.CongNo?.NoTien ?? -(b.Truoc.PhaiThu ?? 0)
  if (b.NoTienThem !== undefined) return b.NoTienThem
  return (b.Sau?.TT?.GhiNo ?? 0) - (b.Truoc.TT?.GhiNo ?? 0)
}
