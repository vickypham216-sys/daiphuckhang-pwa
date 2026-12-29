// Thu nợ khách — phiếu thu + áp vào công nợ. Dùng chung app + máy chủ.
//
// Một phiếu thu có thể gồm: thu tiền nợ (tiền mặt / chuyển khoản), thu vỏ
// khách đang nợ, hoàn cọc (khách trả vỏ đã cọc → công ty trả lại tiền cọc).
// Tài xế thu trên đường (ghi khi mất sóng được, áp vào sổ lúc chốt chuyến);
// kế toán thu ở văn phòng (áp ngay).

import { tongVo, voMap, type TheoSp } from './vo'
// VỎ CHUNG (07/12/2026): vỏ khách trả / nợ vỏ so sánh và ghi theo TỔNG (khoá
// VO). Không còn cọc vỏ trên app — phần hoàn cọc giữ cho dữ liệu cũ.
export type { TheoSp }

export interface PhieuThuSo {
  TienMat: number
  ChuyenKhoan: number
  /** Vỏ khách trả để giảm nợ vỏ. */
  TraVo: TheoSp
  /** Số vỏ đã cọc khách trả lại. */
  HoanCocVo: TheoSp
  /** Tiền cọc công ty trả lại khách (tiền mặt). */
  TienHoanCoc: number
}

export interface CongNo {
  NoTien: number
  NoVo: TheoSp
  CocVo: TheoSp
  TienCoc: number
}

const nguyen = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0
const tong = (m: TheoSp) => Object.values(m).reduce((s, n) => s + n, 0)

/** Lỗi tiếng Việt hoặc null. `no` = công nợ hiện tại của khách (để chặn thu quá). */
export function kiemTraPhieuThu(p: PhieuThuSo, no: CongNo | null, giaCoc: TheoSp): string | null {
  if (![p.TienMat, p.ChuyenKhoan, p.TienHoanCoc].every(nguyen)) return 'Số tiền phải là số nguyên không âm.'
  for (const m of [p.TraVo, p.HoanCocVo]) for (const v of Object.values(m)) if (!nguyen(v)) return 'Số vỏ phải là số nguyên không âm.'
  if (p.TienMat + p.ChuyenKhoan === 0 && tong(p.TraVo) === 0 && tong(p.HoanCocVo) === 0) return 'Phiếu thu chưa có gì.'
  const n = no ?? { NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 }
  if (p.TienMat + p.ChuyenKhoan > Math.max(0, n.NoTien)) return `Khách chỉ đang nợ ${Math.max(0, n.NoTien).toLocaleString('vi-VN')}đ.`
  const dangNo = Math.max(0, tongVo(n.NoVo))
  if (tong(p.TraVo) > dangNo) return `Khách chỉ đang nợ ${dangNo} vỏ.`
  // Sổ cọc có thể ÂM (đã hoàn cọc nhiều hơn số từng cọc) — không được chặn phiếu chỉ thu tiền.
  const dangCoc = Math.max(0, tongVo(n.CocVo))
  if (tong(p.HoanCocVo) > dangCoc) return `Khách chỉ có ${dangCoc} vỏ đang cọc.`
  // Hoàn cọc = số vỏ × giá cọc hiện hành, không vượt tổng tiền cọc đang giữ.
  const hoan = tienHoanCoc(p.HoanCocVo, giaCoc, n.TienCoc)
  if (p.TienHoanCoc !== hoan) return `Tiền hoàn cọc phải là ${hoan.toLocaleString('vi-VN')}đ.`
  return null
}

export function tienHoanCoc(hoanCocVo: TheoSp, giaCoc: TheoSp, dangGiu: number): number {
  return Math.min(Math.max(0, dangGiu), Object.entries(hoanCocVo).reduce((s, [sp, n]) => s + n * (giaCoc[sp] ?? 0), 0))
}

/** Công nợ sau khi áp phiếu thu. CK chưa xác nhận vẫn trừ — "Không thấy" thì cộng lại. */
export function apPhieuThu(no: Partial<CongNo> | undefined, p: PhieuThuSo): CongNo {
  return {
    NoTien: (no?.NoTien ?? 0) - p.TienMat - p.ChuyenKhoan,
    NoVo: voMap(tongVo(no?.NoVo) - tong(p.TraVo)),
    CocVo: voMap(tongVo(no?.CocVo) - tong(p.HoanCocVo)),
    TienCoc: (no?.TienCoc ?? 0) - p.TienHoanCoc,
  }
}

/** Tác động lên chuyến (tài xế thu): tiền mặt phải nộp thêm, vỏ rỗng trên xe thêm. */
export function tacDongChuyen(p: PhieuThuSo): { TienMat: number; VoRong: TheoSp } {
  return { TienMat: p.TienMat - p.TienHoanCoc, VoRong: voMap(tong(p.TraVo) + tong(p.HoanCocVo)) }
}

/** Một dòng "phân bổ vào hoá đơn" của phiếu thu (HoaDonId '' = nợ đầu kỳ). */
export interface DongPhanBo { HoaDonId: string; Ma: string; SoTien: number }

/** Ngày thanh toán người thu chọn (24/12/2026). Bỏ trống = `macDinh`. Trả ngày, hoặc null + câu lỗi. */
export function docNgayThu(v: unknown, homNay: string, macDinh: string): { ngay: string } | { loi: string } {
  if (v === undefined || v === null || v === '') return { ngay: macDinh }
  const t = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00Z') : null
  if (!t || Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== v) return { loi: 'Ngày thanh toán không hợp lệ.' }
  if (v > homNay) return { loi: 'Ngày thanh toán không được sau hôm nay.' }
  // Lùi quá một năm gần như chắc là gõ nhầm năm.
  if (Date.parse(homNay) - t.getTime() > 366 * 86_400_000) return { loi: 'Ngày thanh toán lùi quá một năm — xem lại năm.' }
  return { ngay: v as string }
}

/**
 * Đọc PhanBo gửi lên (người thu chọn hoá đơn, 10/12/2026). Chỉ để xem — không đổi
 * NoTien. Tổng không vượt tiền thu; mỗi hoá đơn một dòng. Sai → chuỗi lỗi.
 */
export function docPhanBo(v: unknown, tongThu: number): DongPhanBo[] | string {
  if (v == null) return []
  if (!Array.isArray(v) || v.length > 100) return 'Phân bổ hoá đơn không hợp lệ.'
  const kq: DongPhanBo[] = []
  const da = new Set<string>()
  for (const x of v as Record<string, unknown>[]) {
    if (!x || typeof x.HoaDonId !== 'string' || x.HoaDonId.length > 64 || typeof x.SoTien !== 'number' || !nguyen(x.SoTien))
      return 'Phân bổ hoá đơn không hợp lệ.'
    if (x.SoTien === 0) continue
    if (da.has(x.HoaDonId)) return 'Một hoá đơn bị phân bổ hai lần.'
    da.add(x.HoaDonId)
    kq.push({ HoaDonId: x.HoaDonId, Ma: typeof x.Ma === 'string' ? x.Ma.slice(0, 30) : '', SoTien: x.SoTien })
  }
  const tong = kq.reduce((t, x) => t + x.SoTien, 0)
  if (tong > tongThu) return `Tiền phân bổ vào hoá đơn (${tong.toLocaleString('vi-VN')}đ) nhiều hơn tiền thu (${tongThu.toLocaleString('vi-VN')}đ).`
  return kq
}
