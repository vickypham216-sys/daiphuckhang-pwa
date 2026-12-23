// Danh sách khách kiểu KiotViet (15/12/2026) — hàm thuần, test ở scripts/kiemTraDsKhach.ts.
//   Tổng bán / giao dịch cuối: cộng phiếu giao trong khoảng đã đọc.
//   Số ngày nợ: nợ hiện tại (CongNoKhach.NoTien) trả theo "nợ cũ trước" → phần
//   còn lại nằm ở các hoá đơn ghi nợ GẦN NHẤT. Đi lùi từ hoá đơn mới nhất tới
//   khi đủ số nợ: ngày của hoá đơn đó = ngày nợ cũ nhất chưa trả. Hoá đơn người thu đã
//   TICK khi lập phiếu (PhieuThu.PhanBo) thì trừ thẳng vào đơn đó trước (23/12/2026).
import { soNgay } from './baoCao'

export interface PhieuKH {
  id?: string; KhachHangId: string | null; Ngay: string; GioMay?: number; ChuyenId?: string
  KhongGiao?: boolean; TienHang?: number
  TT?: { TienMat: number; ChuyenKhoan: number; GhiNo: number }
  CK?: { TrangThai: string } | null
}

/** Tiền ghi nợ thật của một phiếu: ghi nợ + chuyển khoản kế toán báo không thấy. */
export const noCuaPhieu = (p: PhieuKH) =>
  !p.TT ? 0 : p.TT.GhiNo + (p.CK?.TrangThai === 'KhongThay' ? p.TT.ChuyenKhoan : 0)

export interface TongBanKH { tongBan: number; soLan: number; lanCuoi: string | null }

export function tongBanTheoKhach(phieu: PhieuKH[]): Map<string, TongBanKH> {
  const m = new Map<string, TongBanKH>()
  for (const p of phieu) {
    if (!p.KhachHangId || p.KhongGiao) continue
    const x = m.get(p.KhachHangId) ?? { tongBan: 0, soLan: 0, lanCuoi: null }
    x.tongBan += p.TienHang ?? 0
    x.soLan += 1
    if (!x.lanCuoi || x.lanCuoi < p.Ngay) x.lanCuoi = p.Ngay
    m.set(p.KhachHangId, x)
  }
  return m
}

export interface TuoiNo {
  /** Ngày hoá đơn nợ cũ nhất còn chưa trả (YYYY-MM-DD), null = không xác định. */
  tuNgay: string | null
  /** Số ngày từ hôm đó tới hôm nay (0 = nợ từ hôm nay). */
  soNgay: number | null
  /** true = còn nợ đầu kỳ chưa trả (các hoá đơn trong app chưa đủ số nợ). */
  dauKy: boolean
}

/** Phiếu thu nợ — chỉ cần phần đã chọn hoá đơn. */
export interface ThuKH { TienMat: number; ChuyenKhoan: number; CK?: { TrangThai: string } | null; DaGhiSo?: boolean; PhanBo?: { HoaDonId: string; SoTien: number }[] | null }

/** Tiền đã thu đích danh từng hoá đơn (phiếu đã vào sổ; CK không thấy tiền thì không tính). */
export function thuTheoHoaDon(thu: ThuKH[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const p of thu) {
    if (p.DaGhiSo !== true) continue
    let con = p.TienMat + (p.CK?.TrangThai === 'KhongThay' ? 0 : p.ChuyenKhoan)
    for (const x of p.PhanBo ?? []) {
      const n = Math.min(con, x.SoTien)
      if (x.HoaDonId && n > 0) m.set(x.HoaDonId, (m.get(x.HoaDonId) ?? 0) + n)
      con -= n
    }
  }
  return m
}

/** Nợ đầu kỳ nhập từ sổ cũ không có ngày hoá đơn → coi như nợ từ ngày này (Vicky, 22/12/2026). */
export const NGAY_NO_DAU_KY = '2026-11-01'

/**
 * Tuổi nợ từng khách. `phieuNo` = phiếu có ghi nợ (mọi thời gian), `chuaChot` =
 * chuyến chưa chốt (nợ của chúng chưa vào CongNoKhach nên bỏ qua).
 */
export function tuoiNoTheoKhach(
  noTien: Map<string, number>,
  phieuNo: PhieuKH[],
  chuaChot: Set<string>,
  homNay: string,
  thu: ThuKH[] = [],
): Map<string, TuoiNo> {
  const daThu = thuTheoHoaDon(thu)
  const con = (p: PhieuKH) => noCuaPhieu(p) - (daThu.get(p.id ?? '') ?? 0)
  const theoKhach = new Map<string, PhieuKH[]>()
  for (const p of phieuNo) {
    if (!p.KhachHangId || p.KhongGiao || con(p) <= 0) continue
    if (p.ChuyenId && chuaChot.has(p.ChuyenId)) continue
    const ds = theoKhach.get(p.KhachHangId) ?? []
    ds.push(p)
    theoKhach.set(p.KhachHangId, ds)
  }
  const kq = new Map<string, TuoiNo>()
  for (const [id, no] of noTien) {
    if (no <= 0) continue
    const ds = (theoKhach.get(id) ?? []).sort((a, b) => b.Ngay.localeCompare(a.Ngay) || (b.GioMay ?? 0) - (a.GioMay ?? 0))
    let cong = 0
    let tuNgay: string | null = null
    for (const p of ds) {
      cong += con(p)
      tuNgay = p.Ngay
      if (cong >= no) break
    }
    const dauKy = cong < no
    if (dauKy && (!tuNgay || tuNgay > NGAY_NO_DAU_KY)) tuNgay = NGAY_NO_DAU_KY
    // soNgay tính cả hai đầu → trừ 1 (nợ hôm nay = 0 ngày).
    kq.set(id, { tuNgay, soNgay: tuNgay ? soNgay(tuNgay, homNay) - 1 : null, dauKy })
  }
  return kq
}

/** Số ngày cho nợ khi văn phòng chưa đặt (CaiDat/HanNo.SoNgay). */
export const HAN_NO_MAC_DINH = 30
/** Chữ hiện cạnh số nợ + có quá hạn không. Quá hạn = nợ cũ nhất đã HƠN `han` ngày. */
export function tinhTrangNo(t: TuoiNo | undefined, han: number): { chu: string; qua: boolean } {
  if (!t || t.soNgay == null) return { chu: '', qua: false }
  const qua = t.soNgay > han
  const ngay = t.soNgay <= 0 ? 'nợ hôm nay' : `${t.soNgay} ngày`
  return { chu: ngay + (qua ? ' · quá hạn' : ''), qua }
}

/** Khoảng số "Từ … Tới …" (ô trống = không giới hạn). */
export const trongKhoang = (v: number | null | undefined, tu: number | null, toi: number | null) =>
  (tu == null || (v ?? 0) >= tu) && (toi == null || (v ?? 0) <= toi)

/** Sinh nhật trong N ngày tới (tính cả hôm nay). ngaySinh dạng YYYY-MM-DD. */
export function sinhNhatSap(ngaySinh: string | null | undefined, homNay: string, n: number): boolean {
  if (!ngaySinh || !/^\d{4}-\d{2}-\d{2}$/.test(ngaySinh)) return false
  const [y] = homNay.split('-').map(Number)
  for (const nam of [y, y + 1]) {
    const md = ngaySinh.slice(5)
    // 29/2 năm không nhuận → 28/2.
    const ngay = md === '02-29' && !(nam % 4 === 0 && (nam % 100 !== 0 || nam % 400 === 0)) ? `${nam}-02-28` : `${nam}-${md}`
    if (ngay < homNay) continue
    return soNgay(homNay, ngay) - 1 < n
  }
  return false
}
