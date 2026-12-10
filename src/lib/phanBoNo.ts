// Thanh toán THEO TỪNG HOÁ ĐƠN của một khách (10/12/2026). Hàm thuần — test ở
// scripts/kiemTraPhanBoNo.ts.
//
// Từ 10/12/2026 người thu CHỌN hoá đơn khi lập phiếu (PhieuThu.PhanBo, như KiotViet).
// Phiếu cũ / phần chưa phân bổ: trừ vào khoản nợ CŨ NHẤT trước (nợ đầu kỳ, rồi hoá
// đơn theo ngày). Chỉ để xem — không đổi số nợ trên máy chủ (NoTien là tổng).

export interface HDVao {
  id: string; ma: string; ngay: string; thuTu?: number
  /** Tổng khách phải trả trên hoá đơn (tiền mặt + CK + ghi nợ). */
  tong: number
  /** Đã trả lúc giao (tiền mặt + CK, trừ CK kế toán báo "không thấy"). */
  traNgay: number
  choChot?: boolean
}
/** `phanBo`: người thu chọn (HoaDonId '' = nợ đầu kỳ). Không có → tự trừ cũ trước. */
export interface PTVao { id: string; ma: string; ngay: string; thuTu?: number; soTien: number; phanBo?: { HoaDonId: string; SoTien: number }[] }

export interface TraSau { ma: string; id: string; ngay: string; soTien: number; tu: boolean }
export type TinhTrangHD = 'xong' | 'motphan' | 'chua'
export interface HDRa extends HDVao { traSau: TraSau[]; daTra: number; conNo: number; tinhTrang: TinhTrangHD }
/** `tu` = phần app tự trừ (cũ trước), không phải người thu chọn. */
export interface PTRa extends PTVao { vao: { ma: string; id: string; soTien: number; tu: boolean }[]; du: number }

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
  const theoId = new Map(ds.map((h) => [h.id, h]))
  const dsPt = [...pt].sort(xep)
  const ra: PTRa[] = dsPt.map((p) => ({ ...p, vao: [], du: p.soTien }))
  const ghi = (h: HDRa, p: PTRa, n: number, tu: boolean) => {
    h.conNo -= n
    h.daTra += n
    h.traSau.push({ ma: p.ma, id: p.id, ngay: p.ngay, soTien: n, tu })
    p.vao.push({ ma: h.ma, id: h.id, soTien: n, tu })
    p.du -= n
  }
  // 1) Phần người thu đã chọn (không vượt còn nợ của hoá đơn / tiền của phiếu).
  for (const p of ra)
    for (const x of p.phanBo ?? []) {
      const h = theoId.get(x.HoaDonId)
      const n = h ? Math.min(x.SoTien, h.conNo, p.du) : 0
      if (n > 0) ghi(h!, p, n, false)
    }
  // 2) Phần còn lại: cũ nhất trước.
  for (const p of ra)
    for (const h of ds) {
      if (p.du <= 0) break
      if (h.conNo > 0) ghi(h, p, Math.min(p.du, h.conNo), true)
    }
  for (const h of ds) h.tinhTrang = h.conNo <= 0 ? 'xong' : h.daTra > 0 ? 'motphan' : 'chua'
  return {
    hoaDon: ds,
    phieu: ra,
    tongConNo: ds.reduce((t, h) => t + h.conNo, 0),
    traTruoc: ra.reduce((t, p) => t + p.du, 0),
  }
}

/** Điền sẵn tiền thu vào các hoá đơn còn nợ, cũ nhất trước (form thu nợ). */
export function tuPhanBo(tong: number, ds: { id: string; conNo: number }[]): Record<string, number> {
  const kq: Record<string, number> = {}
  let con = Math.max(0, tong)
  for (const h of ds) {
    if (con <= 0) break
    const n = Math.min(con, h.conNo)
    if (n > 0) { kq[h.id] = n; con -= n }
  }
  return kq
}
