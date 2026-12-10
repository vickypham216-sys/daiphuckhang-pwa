// Thanh toán THEO TỪNG HOÁ ĐƠN của một khách (10/12/2026). Hàm thuần — test ở
// scripts/kiemTraPhanBoNo.ts.
//
// App không lưu "phiếu thu này trả cho hoá đơn nào". Ở đây TÍNH RA theo quy tắc
// KiotViet mặc định: tiền thu nợ trừ vào khoản nợ CŨ NHẤT trước (nợ đầu kỳ, rồi
// hoá đơn theo ngày). Chỉ để xem — không đổi số nợ trên máy chủ.

export interface HDVao {
  id: string; ma: string; ngay: string; thuTu?: number
  /** Tổng khách phải trả trên hoá đơn (tiền mặt + CK + ghi nợ). */
  tong: number
  /** Đã trả lúc giao (tiền mặt + CK, trừ CK kế toán báo "không thấy"). */
  traNgay: number
  choChot?: boolean
}
export interface PTVao { id: string; ma: string; ngay: string; thuTu?: number; soTien: number }

export interface TraSau { ma: string; id: string; ngay: string; soTien: number }
export type TinhTrangHD = 'xong' | 'motphan' | 'chua'
export interface HDRa extends HDVao { traSau: TraSau[]; daTra: number; conNo: number; tinhTrang: TinhTrangHD }
export interface PTRa extends PTVao { vao: { ma: string; id: string; soTien: number }[]; du: number }

export const MA_DAU_KY = 'Nợ đầu kỳ'
export const TEN_TINH_TRANG: Record<TinhTrangHD, string> = { xong: 'Đã trả đủ', motphan: 'Trả một phần', chua: 'Chưa trả' }

const xep = <T extends { ngay: string; thuTu?: number; ma: string }>(a: T, b: T) =>
  a.ngay.localeCompare(b.ngay) || (a.thuTu ?? 0) - (b.thuTu ?? 0) || a.ma.localeCompare(b.ma)

/**
 * Phân bổ phiếu thu vào hoá đơn: cũ nhất trước. Nợ đầu kỳ (> 0) đứng đầu như
 * một "hoá đơn" id ''. Phiếu thu dư (khách trả trước / trả quá) để ở `du`.
 */
export function phanBoNo(dauKy: number, hd: HDVao[], pt: PTVao[]) {
  const ds: HDRa[] = [
    ...(dauKy > 0 ? [{ id: '', ma: MA_DAU_KY, ngay: '', tong: dauKy, traNgay: 0 }] : []),
    ...[...hd].sort(xep),
  ].map((h) => ({ ...h, traSau: [], daTra: h.traNgay, conNo: Math.max(0, h.tong - h.traNgay), tinhTrang: 'chua' as TinhTrangHD }))
  const ra: PTRa[] = []
  for (const p of [...pt].sort(xep)) {
    let con = p.soTien
    const vao: PTRa['vao'] = []
    for (const h of ds) {
      if (con <= 0) break
      if (h.conNo <= 0) continue
      const n = Math.min(con, h.conNo)
      h.conNo -= n
      h.daTra += n
      h.traSau.push({ ma: p.ma, id: p.id, ngay: p.ngay, soTien: n })
      vao.push({ ma: h.ma, id: h.id, soTien: n })
      con -= n
    }
    ra.push({ ...p, vao, du: con })
  }
  for (const h of ds) h.tinhTrang = h.conNo <= 0 ? 'xong' : h.daTra > 0 ? 'motphan' : 'chua'
  return {
    hoaDon: ds,
    phieu: ra,
    tongConNo: ds.reduce((t, h) => t + h.conNo, 0),
    traTruoc: ra.reduce((t, p) => t + p.du, 0),
  }
}
