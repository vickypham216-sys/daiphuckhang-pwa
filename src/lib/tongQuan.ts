// Tổng quan — hàm thuần (scripts/kiemTraTongQuan.ts).

/** Giờ ghi phiếu: giờ trên máy tài xế (GioMay, đúng cả khi ghi lúc mất sóng), không có thì giờ máy chủ. */
export function gioPhieu(p: { GioMay?: number | null; TaoLuc?: { toMillis(): number } | null }): number | null {
  if (typeof p.GioMay === 'number' && p.GioMay > 0) return p.GioMay
  return p.TaoLuc ? p.TaoLuc.toMillis() : null
}

/**
 * Phiếu hôm qua ghi TRƯỚC cùng giờ hiện tại (giờ VN). So cả ngày hôm qua thì
 * buổi sáng lúc nào cũng "giảm" — MIA đã dẫm (BOI_CANH MIA 06/10/2026).
 * Phiếu không có giờ → tính (thà dư còn hơn thiếu một phiếu hôm qua).
 */
export function cungGioHomQua<T extends { GioMay?: number | null; TaoLuc?: { toMillis(): number } | null }>(ds: T[], bayGio: number): T[] {
  const moc = bayGio - 86_400_000
  return ds.filter((p) => {
    const g = gioPhieu(p)
    return g == null || g <= moc
  })
}

/** Tiến độ chuyến: số đơn đã có phiếu giao / tổng đơn. */
export function tienDo(donIds: string[], phieuDonIds: Set<string>): { xong: number; tong: number } {
  return { xong: donIds.filter((id) => phieuDonIds.has(id)).length, tong: donIds.length }
}

/** Phiếu ghi trước mốc giờ `moc` (ms). Phiếu không có giờ → tính. */
export function truocGio<T extends { GioMay?: number | null; TaoLuc?: { toMillis(): number } | null }>(ds: T[], moc: number): T[] {
  return ds.filter((p) => {
    const g = gioPhieu(p)
    return g == null || g <= moc
  })
}

/** Cùng ngày tháng trước (31/03 → 28 hoặc 29/02). Trả kèm số ngày lùi để lọc cùng giờ. */
export function cungKyThangTruoc(homNay: string): { ngay: string; lui: number } {
  const [y, m, d] = homNay.split('-').map(Number)
  const cuoiThangTruoc = new Date(Date.UTC(y, m - 1, 0)).getUTCDate()
  const ngay = new Date(Date.UTC(y, m - 2, Math.min(d, cuoiThangTruoc))).toISOString().slice(0, 10)
  const lui = Math.round((Date.parse(homNay + 'T00:00:00Z') - Date.parse(ngay + 'T00:00:00Z')) / 86_400_000)
  return { ngay, lui }
}

interface PhieuGio { GioMay?: number | null; TaoLuc?: { toMillis(): number } | null; Ngay: string; KhongGiao?: boolean; Dong: { SoLuong: number; DonGia: number }[] }
const dt = (p: PhieuGio) => p.Dong.reduce((s, d) => s + d.SoLuong * d.DonGia, 0)

/** Doanh thu theo giờ trong ngày (giờ VN). Chỉ trả các giờ từ giờ sớm nhất → muộn nhất có phiếu (ít nhất 7h–18h). */
export function theoGio(ds: PhieuGio[]): { nhan: string; giaTri: number; luot: number }[] {
  const o = Array.from({ length: 24 }, () => ({ giaTri: 0, luot: 0 }))
  for (const p of ds) {
    if (p.KhongGiao) continue
    const g = gioPhieu(p)
    if (g == null) continue
    const h = new Date(g + 7 * 3600_000).getUTCHours()
    o[h].giaTri += dt(p)
    o[h].luot++
  }
  const co = o.map((x, i) => (x.luot ? i : -1)).filter((i) => i >= 0)
  const tu = Math.min(7, ...co), den = Math.max(18, ...co)
  return o.slice(tu, den + 1).map((x, i) => ({ nhan: `${tu + i}h`, ...x }))
}

export const TEN_THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
/** Doanh thu theo thứ trong tuần (theo ngày giao), T2 → CN. */
export function theoThu(ds: PhieuGio[]): { nhan: string; giaTri: number; luot: number }[] {
  const o = TEN_THU.map((nhan) => ({ nhan, giaTri: 0, luot: 0 }))
  for (const p of ds) {
    if (p.KhongGiao) continue
    const [y, m, d] = p.Ngay.split('-').map(Number)
    const i = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
    o[i].giaTri += dt(p)
    o[i].luot++
  }
  return o
}

/**
 * Chuyến "Về kho" chưa chốt (15/12/2026): chuyến của NGÀY TRƯỚC là trễ; nếu xe
 * đó có chuyến hôm nay chưa chạy: `chan` (từ 17/12 không còn chặn — máy chủ
 * chuyển hàng sang chuyến sau; giữ để thống kê).
 */
export function chuyenChuaChot<T extends { id: string; XeId: string; BienSo: string; SoChuyen: number; Ngay: string; TrangThai: string }>(veKho: T[], chuyenHomNay: T[], homNay: string) {
  const choChay = new Set(chuyenHomNay.filter((c) => c.TrangThai === 'LapKeHoach').map((c) => c.XeId))
  const tre = veKho.filter((c) => c.Ngay < homNay).sort((a, b) => a.Ngay.localeCompare(b.Ngay) || a.BienSo.localeCompare(b.BienSo))
  return {
    tre,
    chan: tre.filter((c) => choChay.has(c.XeId)),
    homNay: veKho.filter((c) => c.Ngay >= homNay),
  }
}
