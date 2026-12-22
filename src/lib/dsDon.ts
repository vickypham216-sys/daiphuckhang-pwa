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
 * (chế độ "gần đây"). Thứ tự (22/12/2026): quá hạn → chưa giao, ngày giao gần nhất
 * trước → đơn đã xong, ngày mới nhất trước. Trong cùng ngày xếp theo tên.
 */
export function locDon<T extends DonLoc>(ds: T[], o: { tu: string; den: string; giuChuaGiao: boolean; trangThai: string[]; tim: string; nguoiTao: string }, homNay: string): T[] {
  const q = bo(o.tim.trim())
  return ds
    .filter((d) => (d.NgayGiao >= o.tu && d.NgayGiao <= o.den) || (o.giuChuaGiao && chuaGiao(d.TrangThai)))
    .filter((d) => o.trangThai.includes(d.TrangThai))
    .filter((d) => !o.nguoiTao || d.TenNguoiTao === o.nguoiTao)
    .filter((d) => !q || bo(`${d.MaDon ?? ''} ${d.MaKH ?? ''} ${d.TenKhach} ${d.SoDienThoai ?? ''} ${d.DiaChi ?? ''}`).includes(q))
    .sort((a, b) => Number(quaHan(b, homNay)) - Number(quaHan(a, homNay)) || Number(chuaGiao(b.TrangThai)) - Number(chuaGiao(a.TrangThai))
      || (chuaGiao(a.TrangThai) ? 1 : -1) * a.NgayGiao.localeCompare(b.NgayGiao) || a.TenKhach.localeCompare(b.TenKhach, 'vi'))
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

export type LocTra = '' | 'chua' | 'thieu' | 'du'
export const TEN_LOC_TRA: Record<LocTra, string> = { '': 'Tất cả', chua: 'Chưa trả đồng nào', thieu: 'Trả thiếu', du: 'Đã trả đủ' }
/** Lọc theo tiền khách đã trả (từ phiếu giao). Đơn chưa giao có daTra = undefined → "chưa trả". */
export function khopTra(canTra: number, daTra: number | undefined, loc: LocTra): boolean {
  const t = daTra ?? 0
  switch (loc) {
    case '': return true
    case 'chua': return t <= 0
    case 'thieu': return t > 0 && t < canTra
    case 'du': return t >= canTra && t > 0
  }
}

// ── Kênh bán, người nhận đặt, phương thức thanh toán (10/12/2026, Vicky yêu cầu) ──
/** Kênh có sẵn — id cố định, rules chấp nhận cả khi Admin chưa mở danh mục Kênh bán.
 * Admin đổi tên / ngưng được (bản ghi cùng id trong KenhBan ghi đè). GIỮ KHỚP firestore.rules. */
export const KENH_MAC_DINH = [
  { id: 'dienthoai', Ten: 'Điện thoại' },
  { id: 'zalo', Ten: 'Zalo' },
  { id: 'facebook', Ten: 'Facebook' },
  { id: 'cuahang', Ten: 'Khách đến cửa hàng' },
  { id: 'taixe', Ten: 'Tài xế nhận' },
] as const
export interface Kenh { id: string; Ten: string; TrangThai?: string }
/** Danh sách kênh: mặc định + danh mục (cùng id thì danh mục thắng). `conDung` = bỏ kênh đã ngưng. */
export function dsKenhBan(danhMuc: Kenh[], conDung = true): Kenh[] {
  const m = new Map<string, Kenh>(KENH_MAC_DINH.map((k) => [k.id, { ...k }]))
  for (const k of danhMuc) if (k.Ten) m.set(k.id, k)
  return [...m.values()].filter((k) => !conDung || k.TrangThai !== 'Inactive')
}
export type PTTT = 'TienMat' | 'ChuyenKhoan' | 'GhiNo'
export const TEN_PTTT: Record<PTTT, string> = { TienMat: 'Tiền mặt', ChuyenKhoan: 'Chuyển khoản', GhiNo: 'Ghi nợ' }
export const DS_PTTT: PTTT[] = ['TienMat', 'ChuyenKhoan', 'GhiNo']


/** Cách khách THỰC trả theo đơn, đọc từ phiếu giao (khoản > 0). */
export function ptttTheoDon(phieu: { DonId?: string | null; TT: { TienMat: number; ChuyenKhoan: number; GhiNo?: number } }[]): Record<string, PTTT[]> {
  const kq: Record<string, Set<PTTT>> = {}
  for (const p of phieu) {
    if (!p.DonId) continue
    const s = (kq[p.DonId] ??= new Set())
    if (p.TT.TienMat > 0) s.add('TienMat')
    if (p.TT.ChuyenKhoan > 0) s.add('ChuyenKhoan')
    if ((p.TT.GhiNo ?? 0) > 0) s.add('GhiNo')
  }
  return Object.fromEntries(Object.entries(kq).map(([k, v]) => [k, DS_PTTT.filter((x) => v.has(x))]))
}

/** Đã giao → theo phiếu giao (thực tế); chưa giao → theo dự kiến lúc lên đơn. */
export function ptttHienThi(thucTe: PTTT[] | undefined, duKien: PTTT | null | undefined): { ds: PTTT[]; duKien: boolean } {
  if (thucTe && thucTe.length) return { ds: thucTe, duKien: false }
  return { ds: duKien ? [duKien] : [], duKien: true }
}
