// Khách lấy theo tháng (30/12/2026, Vicky: "coi số lượng khách lấy theo từng tháng"). Hàm thuần.
// Nguồn: hoá đơn (PhieuGiao) đã giao; hoá đơn huỷ đã bị xoá khỏi sổ, "không giao được" không tính.
// Test: scripts/kiemTraKhachTheoThang.ts.
import type { PhieuBC } from './baoCao'

/** `n` tháng gần nhất, cũ → mới, dạng "2026-12". */
export function cacThang(homNay: string, n: number): string[] {
  const [y, m] = homNay.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1)).toISOString().slice(0, 7))
}
export const tenThang = (t: string) => `T${Number(t.slice(5))}/${t.slice(0, 4)}`

export interface KhachThang {
  id: string; ten: string
  /** tháng → số */
  thang: Record<string, number>
  tong: number
  /** Tháng này trừ tháng trước, cùng số ngày đầu tháng (tháng này chưa hết thì không so cả tháng trước). */
  chenh: number
  hang: { ten: string; donVi: string; thang: Record<string, number>; tong: number }[]
}
export interface LocThang { sanPham?: string; donVi?: string; tien?: boolean }

export function khachTheoThang(
  ds: Pick<PhieuBC, 'Ngay' | 'Dong' | 'KhongGiao' | 'KhachHangId' | 'TenKhach'>[],
  khach: Map<string, { Ten: string; GopVao?: string | null }>, homNay: string, soThang: number, loc: LocThang = {},
): { thang: string[]; khach: KhachThang[]; soKhach: Record<string, number> } {
  const moi = cacThang(homNay, soThang)
  const nay = homNay.slice(0, 7), truoc = cacThang(homNay, 2)[0], ngay = homNay.slice(8)
  const m = new Map<string, KhachThang & { sp: Map<string, KhachThang['hang'][number]> }>()
  let som = nay
  for (const p of ds) {
    const t = p.Ngay.slice(0, 7)
    if (p.KhongGiao || t < moi[0] || t > nay) continue
    if (t < som) som = t
    const goc = p.KhachHangId ?? ''
    const id = goc ? khach.get(goc)?.GopVao || goc : 'le:' + (p.TenKhach ?? '')
    for (const d of p.Dong) {
      if (d.SoLuong <= 0 || (loc.sanPham && d.SanPhamId !== loc.sanPham) || (loc.donVi && d.DonVi !== loc.donVi)) continue
      const so = loc.tien ? d.SoLuong * d.DonGia : d.SoLuong
      let k = m.get(id)
      if (!k) m.set(id, (k = { id, ten: goc ? khach.get(id)?.Ten ?? p.TenKhach ?? '?' : `${p.TenKhach || '?'} (khách lẻ)`, thang: {}, tong: 0, chenh: 0, hang: [], sp: new Map() }))
      let h = k.sp.get(d.SanPhamId)
      if (!h) k.sp.set(d.SanPhamId, (h = { ten: d.Ten, donVi: d.DonVi, thang: {}, tong: 0 }))
      for (const x of [k, h]) { x.thang[t] = (x.thang[t] ?? 0) + so; x.tong += so }
      if (t === nay) k.chenh += so
      else if (t === truoc && p.Ngay.slice(8) <= ngay) k.chenh -= so
    }
  }
  // Bỏ các tháng đầu chưa có hoá đơn nào (trước ngày dùng app) cho bảng đỡ cột trống.
  const thang = moi.filter((t) => t >= som)
  const soKhach: Record<string, number> = {}
  const kq = [...m.values()].map(({ sp, ...k }) => {
    for (const t of Object.keys(k.thang)) soKhach[t] = (soKhach[t] ?? 0) + 1
    return { ...k, hang: [...sp.values()].sort((a, b) => b.tong - a.tong) }
  }).sort((a, b) => b.tong - a.tong || a.ten.localeCompare(b.ten, 'vi'))
  return { thang, khach: kq, soKhach }
}
