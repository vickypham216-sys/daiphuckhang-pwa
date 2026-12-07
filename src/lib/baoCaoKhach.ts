// Báo cáo khách (mẫu Mia Water) — hàm thuần, test ở scripts/kiemTraBaoCaoKhach.ts.
//   Khách lâu không mua: lần giao cuối (phiếu giao có hàng) trong CUA_SO ngày.
//   Khách nợ vỏ / nợ tiền: đọc CongNoKhach (vỏ chung: cộng mọi khoá).
import { tongVo } from '../../functions/src/vo'
import { soNgay } from './baoCao'

/** Số ngày phiếu giao đọc về. Khách không mua trong khoảng này = "trên 180 ngày / chưa mua". */
export const CUA_SO = 180
export const MOC = [15, 30, 60, 90] as const

export interface KhachNgu {
  id: string; ten: string; sdt: string | null; diaChi: string
  /** YYYY-MM-DD hoặc null (không mua trong CUA_SO ngày). */
  lanCuoi: string | null
  /** Số ngày từ lần cuối tới hôm nay; null = không mua trong cửa sổ. */
  nghi: number | null
  /** Số lần giao + tiền hàng trong 90 ngày. */
  lan90: number; tien90: number
}

export function tinhKhachNgu(
  khach: { id: string; Ten: string; SoDienThoai?: string | null; DiaChi?: string; TrangThai?: string }[],
  phieu: { KhachHangId: string | null; Ngay: string; KhongGiao?: boolean; TienHang?: number }[],
  homNay: string,
  moc: number,
): KhachNgu[] {
  const cuoi = new Map<string, string>(), lan = new Map<string, number>(), tien = new Map<string, number>()
  for (const p of phieu) {
    if (!p.KhachHangId || p.KhongGiao) continue
    if ((cuoi.get(p.KhachHangId) ?? '') < p.Ngay) cuoi.set(p.KhachHangId, p.Ngay)
    if (soNgay(p.Ngay, homNay) <= 90) {
      lan.set(p.KhachHangId, (lan.get(p.KhachHangId) ?? 0) + 1)
      tien.set(p.KhachHangId, (tien.get(p.KhachHangId) ?? 0) + (p.TienHang ?? 0))
    }
  }
  return khach
    .filter((k) => k.TrangThai !== 'Inactive')
    .map((k) => {
      const lc = cuoi.get(k.id) ?? null
      // soNgay tính cả hai đầu (hôm nay − hôm nay = 1) → trừ 1 ra số ngày đã nghỉ.
      return { id: k.id, ten: k.Ten, sdt: k.SoDienThoai ?? null, diaChi: k.DiaChi ?? '', lanCuoi: lc, nghi: lc ? soNgay(lc, homNay) - 1 : null, lan90: lan.get(k.id) ?? 0, tien90: tien.get(k.id) ?? 0 }
    })
    .filter((k) => k.nghi === null || k.nghi >= moc)
    // Khách từng mua đều đặn (nhiều lần 90 ngày) mà nghỉ lên đầu — đáng gọi nhất.
    .sort((a, b) => (a.nghi === null ? 1 : 0) - (b.nghi === null ? 1 : 0) || b.tien90 - a.tien90 || (b.nghi ?? 0) - (a.nghi ?? 0))
}

export interface KhachNo { id: string; ten: string; noVo: number; noTien: number }

export function tinhKhachNo(congNo: { id: string; TenKhach?: string; NoVo?: Record<string, number>; NoTien?: number }[]): KhachNo[] {
  return congNo
    .map((c) => ({ id: c.id, ten: c.TenKhach ?? c.id, noVo: Math.max(0, tongVo(c.NoVo)), noTien: Math.max(0, c.NoTien ?? 0) }))
    .filter((k) => k.noVo > 0 || k.noTien > 0)
    .sort((a, b) => b.noVo - a.noVo || b.noTien - a.noTien)
}
