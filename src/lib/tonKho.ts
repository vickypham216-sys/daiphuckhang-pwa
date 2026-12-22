// Tồn kho hiện tại — hàm thuần (scripts/kiemTraTonKho.ts). Theo mẫu màn Tồn
// kho của Mia Water (Vicky 07/12/2026: "làm theo như vậy, không quá chi tiết").
//
// Mỗi sản phẩm một dòng:
//   Trong kho   = TonKho/{sp}.Day
//   Trên xe     = TrenXe.Hang (số lúc xuất kho) − đã giao của chuyến đang chạy
//                 (DaXuatKho / DangGiao / VeKho). Máy chủ chỉ trừ hàng đã giao
//                 lúc chốt chuyến, nên phải tự trừ ở đây.
//   Đơn chờ     = Σ đơn chưa xuất kho: đơn Mới + đơn đã gán vào chuyến còn
//                 "lập kế hoạch". Đơn đã xuất lên xe thì hàng đã rời kho.
//   Có thể bán  = Trong kho − Đơn chờ.

import { idTon, type BangTon } from '../../functions/src/tonTheo'

// Hàng KM tồn chung (tonTheo.ts): `bang` quy mã KM về mã gốc.
export type TheoSp = Record<string, number>
export const CHUYEN_DANG_CHAY = ['DaXuatKho', 'DangGiao', 'VeKho'] as const

const cong = (m: TheoSp, k: string, n: number) => { m[k] = (m[k] ?? 0) + n }

/** Hàng còn trên TỪNG xe (chưa giao) theo sản phẩm: { xeId: { sp: số } }. */
export function hangTheoXe(
  trenXe: { id: string; Hang?: TheoSp }[],
  chuyen: { id: string; XeId: string; TrangThai: string; HangDaChuyen?: boolean }[],
  phieuGiao: { ChuyenId: string; Dong: { SanPhamId: string; SoLuong: number }[] }[],
  bang: BangTon = {},
): Record<string, TheoSp> {
  // Chuyến đã chuyển hàng sang chuyến sau: phiếu giao của nó đã trừ sẵn trong TrenXe.
  const dangChay = new Map(chuyen.filter((c) => (CHUYEN_DANG_CHAY as readonly string[]).includes(c.TrangThai) && !c.HangDaChuyen).map((c) => [c.id, c.XeId]))
  const kq: Record<string, TheoSp> = {}
  for (const x of trenXe) for (const [sp, n] of Object.entries(x.Hang ?? {})) cong((kq[x.id] ??= {}), idTon(bang, sp), n)
  for (const p of phieuGiao) {
    const xe = dangChay.get(p.ChuyenId)
    if (!xe) continue
    for (const d of p.Dong) cong((kq[xe] ??= {}), idTon(bang, d.SanPhamId), -d.SoLuong)
  }
  return kq
}

/** Hàng còn trên xe (chưa giao) theo sản phẩm, cộng mọi xe. */
export function hangTrenXe(...a: Parameters<typeof hangTheoXe>): TheoSp {
  const kq: TheoSp = {}
  for (const h of Object.values(hangTheoXe(...a))) for (const [sp, n] of Object.entries(h)) cong(kq, sp, n)
  return kq
}

// ── SỐ TRÊN XE TỪ ĐÂU RA (22/12/2026, Vicky: "10 bình đó ở xe nào, đơn nào, ngày nào") ──
type DongSL = { SanPhamId: string; SoLuong: number }
export interface XuatXe { id: string; Ngay: string; SoChuyen: number; Dong: DongSL[]; DauChuyen?: { Hang?: TheoSp }; luc: number }
export interface DonXe { id: string; ChuyenId?: string | null; TenKhach: string; MaDon?: string; TrangThai: string; LyDoHuy?: string | null; Dong: DongSL[]; suaLuc?: number; DongBanDau?: DongSL[]; SoLanSua?: number; suaDonLuc?: number }
export interface GiaoXe { id: string; ChuyenId: string; DonId?: string | null; TenKhach: string; KhongGiao?: boolean; Dong: DongSL[] }
export interface DongNguon { ten: string; ma?: string; dat: number; giao: number; vi: string; donId?: string }
export interface ChuyenNguon { id: string; ngay: string; soChuyen: number; dau: number; xuat: number; giao: number; lech: number; ngoaiDon: number; don: DongNguon[] }

const slCua = (dong: DongSL[], sp: string, bang: BangTon) => dong.reduce((n, d) => n + (idTon(bang, d.SanPhamId) === sp ? d.SoLuong : 0), 0)
const dauCua = (x: XuatXe, sp: string, bang: BangTon) => Object.entries(x.DauChuyen?.Hang ?? {}).reduce((n, [k, v]) => n + (idTon(bang, k) === sp ? v : 0), 0)

/** Các chuyến (mới → cũ) làm nên số đang có: lùi tới chuyến lên đường khi xe còn 0 bình loại này. */
export function chuoiChuyen(xuat: XuatXe[], sp: string, bang: BangTon = {}): XuatXe[] {
  const kq: XuatXe[] = []
  for (const x of [...xuat].sort((a, b) => b.luc - a.luc)) {
    kq.push(x)
    if (dauCua(x, sp, bang) === 0) break
  }
  return kq
}

/** Một chuyến: đầu chuyến + xuất − giao, và từng đơn có mặt hàng này. */
export function nguonChuyen(x: XuatXe, don: DonXe[], giao: GiaoXe[], sp: string, bang: BangTon = {}): ChuyenNguon {
  const pg = giao.filter((p) => p.ChuyenId === x.id)
  const theoDon = new Map(pg.filter((p) => p.DonId).map((p) => [p.DonId!, p]))
  const dong: DongNguon[] = []
  for (const d of don.filter((k) => k.ChuyenId === x.id)) {
    const dat = slCua(d.Dong, sp, bang)
    const p = theoDon.get(d.id)
    if (p) theoDon.delete(d.id)
    let g = p && !p.KhongGiao ? slCua(p.Dong, sp, bang) : 0
    let vi = ''
    if (d.TrangThai === 'Huy' && !p) {
      if ((d.LyDoHuy ?? '').startsWith('Huỷ hoá đơn')) { g = dat; vi = 'đã giao, sau đó khách trả hàng (hàng đã về kho)' }
      else if ((d.suaLuc ?? 0) < x.luc) continue // huỷ trước khi xe đi: hàng chưa lên xe
      else vi = 'đơn huỷ sau khi xe đi'
    } else if (!p) vi = 'chưa giao'
    else if (p.KhongGiao) vi = 'không giao được'
    else if (g < dat) vi = 'giao thiếu'
    else if (g > dat) vi = 'giao nhiều hơn đơn'
    // Đơn sửa sau khi xe đi: kể cả khi đơn đã bỏ hẳn mặt hàng này (hàng vẫn nằm trên xe).
    // Chỉ tính khi số của CHÍNH mặt hàng này khác lúc tạo đơn (đơn cũ không lưu bản đầu thì cứ báo).
    const suaSau = !!d.SoLanSua && (d.suaDonLuc ?? 0) > x.luc && (!d.DongBanDau || slCua(d.DongBanDau, sp, bang) !== slCua(d.Dong, sp, bang))
    if (suaSau) vi = [vi, 'đơn sửa sau khi xe đi'].filter(Boolean).join(', ')
    if (dat || g || (suaSau && slCua(d.DongBanDau ?? [], sp, bang))) dong.push({ ten: d.TenKhach, ma: d.MaDon, dat, giao: g, vi, ...(d.SoLanSua ? { donId: d.id } : {}) })
  }
  const daKe = new Set(don.filter((k) => k.ChuyenId === x.id).map((k) => k.id))
  for (const p of pg) {
    if (p.DonId && daKe.has(p.DonId)) continue
    const g = p.KhongGiao ? 0 : slCua(p.Dong, sp, bang)
    if (g) dong.push({ ten: p.TenKhach, dat: 0, giao: g, vi: 'bán tại chỗ, không có đơn' })
  }
  const xuat = slCua(x.Dong, sp, bang)
  const tongGiao = dong.reduce((n, d) => n + d.giao, 0)
  return { id: x.id, ngay: x.Ngay, soChuyen: x.SoChuyen, dau: dauCua(x, sp, bang), xuat, giao: tongGiao, lech: xuat - tongGiao,
    ngoaiDon: xuat - dong.reduce((n, d) => n + d.dat, 0), don: dong }
}

/** Hàng đơn đang chờ xuất kho theo sản phẩm. */
export function hangDonCho(
  don: { TrangThai: string; ChuyenId?: string | null; Dong: { SanPhamId: string; SoLuong: number }[] }[],
  chuyen: { id: string; TrangThai: string }[],
  bang: BangTon = {},
): TheoSp {
  const lapKH = new Set(chuyen.filter((c) => c.TrangThai === 'LapKeHoach').map((c) => c.id))
  const kq: TheoSp = {}
  for (const d of don) {
    const cho = d.TrangThai === 'Moi' || (d.TrangThai === 'DaGan' && (!d.ChuyenId || lapKH.has(d.ChuyenId)))
    if (cho) for (const x of d.Dong) cong(kq, idTon(bang, x.SanPhamId), x.SoLuong)
  }
  return kq
}

export type TinhTrang = 'tatca' | 'con' | 'het' | 'am' | 'vuot'
export interface DongTon { id: string; ton: number; xe: number; cho: number; coTheBan: number }

export function dongTon(id: string, ton: number, xe: TheoSp, cho: TheoSp): DongTon {
  const c = cho[id] ?? 0
  return { id, ton, xe: xe[id] ?? 0, cho: c, coTheBan: ton - c }
}

export function khopTinhTrang(d: DongTon, tt: TinhTrang): boolean {
  if (tt === 'con') return d.ton > 0
  if (tt === 'het') return d.ton === 0
  if (tt === 'am') return d.ton < 0
  if (tt === 'vuot') return d.coTheBan < 0
  return true
}

/** "190 thùng · 855 bình" — cộng theo đơn vị tính, không cộng lẫn bình với thùng. */
export function tomTheoDonVi(ds: { so: number; dvt: string }[]): string {
  const m = new Map<string, number>()
  for (const x of ds) {
    const k = x.dvt.trim().toLowerCase() || 'đơn vị'
    m.set(k, (m.get(k) ?? 0) + x.so)
  }
  const kq = [...m].filter(([, n]) => n !== 0).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n.toLocaleString('vi-VN')} ${k}`)
  return kq.length ? kq.join(' · ') : '0'
}

/**
 * Cảnh báo khi lên đơn (07/12/2026): số được bán cho ĐƠN NÀY = có thể bán +
 * phần chính đơn này đang được tính trong "đơn chờ" (khi sửa đơn). Không chặn.
 */
export function conChoDon(coTheBan: number, daTinhCuaDon: number): number {
  return coTheBan + daTinhCuaDon
}
export function canhBaoLenDon(soLuong: number, duocBan: number, dvt: string): string | null {
  if (soLuong <= 0 || soLuong <= duocBan) return null
  return duocBan <= 0
    ? `Kho đã hết hàng có thể bán (${duocBan.toLocaleString('vi-VN')}) — kiểm tra với thủ kho trước khi hứa khách.`
    : `Vượt ${(soLuong - duocBan).toLocaleString('vi-VN')} ${dvt} — chỉ còn ${duocBan.toLocaleString('vi-VN')} có thể bán.`
}
