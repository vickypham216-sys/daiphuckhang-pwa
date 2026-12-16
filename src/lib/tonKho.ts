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

/** Hàng còn trên xe (chưa giao) theo sản phẩm. */
export function hangTrenXe(
  trenXe: { id: string; Hang?: TheoSp }[],
  chuyen: { id: string; XeId: string; TrangThai: string; HangDaChuyen?: boolean }[],
  phieuGiao: { ChuyenId: string; Dong: { SanPhamId: string; SoLuong: number }[] }[],
  bang: BangTon = {},
): TheoSp {
  // Chuyến đã chuyển hàng sang chuyến sau: phiếu giao của nó đã trừ sẵn trong TrenXe.
  const dangChay = new Map(chuyen.filter((c) => (CHUYEN_DANG_CHAY as readonly string[]).includes(c.TrangThai) && !c.HangDaChuyen).map((c) => [c.id, c.XeId]))
  const kq: TheoSp = {}
  for (const x of trenXe) for (const [sp, n] of Object.entries(x.Hang ?? {})) cong(kq, idTon(bang, sp), n)
  for (const p of phieuGiao) {
    if (!dangChay.has(p.ChuyenId)) continue
    for (const d of p.Dong) cong(kq, idTon(bang, d.SanPhamId), -d.SoLuong)
  }
  return kq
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
