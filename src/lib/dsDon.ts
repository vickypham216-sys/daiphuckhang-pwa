// Danh sách đặt hàng (09/12/2026, theo mẫu Vicky gửi) — hàm thuần (scripts/kiemTraDsDon.ts).
//
// Lỗi cũ: màn chỉ đọc đơn có NgayGiao == một ngày (mặc định ngày mai) → đơn
// hôm nay / hôm trước CHƯA GIAO không hiện. Nay: đơn chưa giao (Mới, Đã gán)
// LUÔN hiện bất kể ngày giao (trừ khi chọn hẳn một kỳ cụ thể); đơn đã xong
// (giao / không giao / huỷ) thì theo kỳ ngày giao.

export const CHUA_GIAO = ['Moi', 'DaGan'] as const
export type KyDon = 'gan' | 'homnay' | 'ngaymai' | '7ngay' | 'thangnay' | 'tuychon'

export interface DonLoc { id: string; MaDon?: string | null; MaKH?: string | null; NgayGiao: string; TrangThai: string; TenKhach: string; SoDienThoai?: string | null; DiaChi?: string; TenNguoiTao: string }

const chuaGiao = (t: string) => (CHUA_GIAO as readonly string[]).includes(t)
export const quaHan = (d: { NgayGiao: string; TrangThai: string }, homNay: string) => chuaGiao(d.TrangThai) && d.NgayGiao < homNay

/** Gộp 2 nguồn (đơn chưa giao mọi ngày + đơn trong kỳ), bỏ trùng theo id. */
export function gopDon<T extends { id: string }>(...nguon: (T[] | null)[]): T[] {
  const m = new Map<string, T>()
  for (const ds of nguon) for (const d of ds ?? []) m.set(d.id, d)
  return [...m.values()]
}

const bo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

/**
 * `ky` = khoảng ngày giao; `giuChuaGiao` = đơn chưa giao ngoài khoảng vẫn hiện
 * (chế độ "gần đây"). Thứ tự: quá hạn trước, rồi ngày giao gần nhất, rồi tên.
 */
export function locDon<T extends DonLoc>(ds: T[], o: { tu: string; den: string; giuChuaGiao: boolean; trangThai: string[]; tim: string; nguoiTao: string }, homNay: string): T[] {
  const q = bo(o.tim.trim())
  return ds
    .filter((d) => (d.NgayGiao >= o.tu && d.NgayGiao <= o.den) || (o.giuChuaGiao && chuaGiao(d.TrangThai)))
    .filter((d) => o.trangThai.includes(d.TrangThai))
    .filter((d) => !o.nguoiTao || d.TenNguoiTao === o.nguoiTao)
    .filter((d) => !q || bo(`${d.MaDon ?? ''} ${d.MaKH ?? ''} ${d.TenKhach} ${d.SoDienThoai ?? ''} ${d.DiaChi ?? ''}`).includes(q))
    .sort((a, b) => Number(quaHan(b, homNay)) - Number(quaHan(a, homNay)) || a.NgayGiao.localeCompare(b.NgayGiao) || a.TenKhach.localeCompare(b.TenKhach, 'vi'))
}

/** Khách đã trả theo đơn = tiền mặt + chuyển khoản trên phiếu giao của đơn. */
export function daTraTheoDon(phieu: { DonId?: string | null; TT: { TienMat: number; ChuyenKhoan: number } }[]): Record<string, number> {
  const kq: Record<string, number> = {}
  for (const p of phieu) if (p.DonId) kq[p.DonId] = (kq[p.DonId] ?? 0) + p.TT.TienMat + p.TT.ChuyenKhoan
  return kq
}

/** Số đã giao theo đơn → sản phẩm (cột "Số lượng đặt/giao" trong chi tiết đơn). */
export function giaoTheoDon(phieu: { DonId?: string | null; KhongGiao?: boolean; Dong: { SanPhamId: string; SoLuong: number }[] }[]): Record<string, Record<string, number>> {
  const kq: Record<string, Record<string, number>> = {}
  for (const p of phieu) {
    if (!p.DonId || p.KhongGiao) continue
    const m = (kq[p.DonId] ??= {})
    for (const d of p.Dong) m[d.SanPhamId] = (m[d.SanPhamId] ?? 0) + d.SoLuong
  }
  return kq
}

/** Số ngày chờ: từ ngày tạo đơn tới hôm nay (đơn chưa giao); đơn đã xong → null. */
export function soNgayCho(taoNgay: string | null, trangThai: string, homNay: string): number | null {
  if (!taoNgay || !chuaGiao(trangThai)) return null
  return Math.max(0, Math.round((Date.parse(homNay + 'T00:00:00Z') - Date.parse(taoNgay + 'T00:00:00Z')) / 86_400_000))
}
