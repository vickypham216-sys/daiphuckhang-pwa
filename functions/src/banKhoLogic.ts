// BÁN TẠI KHO (22/12/2026, Vicky): khách tới kho mua, thủ kho ra hoá đơn trực tiếp —
// không qua đơn đặt, không qua xe. Hàm thuần, dùng chung app + máy chủ.
//
// Hoá đơn vẫn là PhieuGiao (TaiCho = true, TaiKho = true, DonId = null) nên doanh thu,
// công nợ, xác nhận CK, sửa / huỷ hoá đơn dùng lại hết. Khác chuyến xe:
//   • Trừ thẳng TonKho, vỏ khách đưa cộng thẳng vỏ kho, công nợ ghi ngay.
//   • Tiền mặt thủ kho cầm gom vào "quầy kho" = một Chuyen ảo (XeId = KHO, đã HoanThanh)
//     cho mỗi người mỗi ngày → kế toán nhận ở "Nhận tiền tài xế" như tiền chuyến.
//     Đã nộp rồi mà bán tiếp thì mở quầy số kế tiếp.
import { chiaVo, coGiamGia, coTangGia, kiemTraPhieuGiao, tienCoc, tienHang, type DongGiao, type ThanhToan, type VoGiao } from './giaoLogic'
import { congNoTuPhieu } from './ketThucLogic'
import { TEN_VO, VO, soCoVo, tongVo } from './vo'

export const XE_KHO = 'KHO'
export const TEN_TAI_KHO = 'Tại kho'
export const laQuayKho = (c: { XeId?: string }) => c.XeId === XE_KHO
export const idQuay = (ngay: string, uid: string, so: number) => `KHO_${ngay}_${uid}_${so}`

export interface BanKhoVao {
  Dong: { SanPhamId: string; SoLuong: number; DonGia: number }[]
  VoThu: number
  KhachNoVo: boolean
  TT: ThanhToan
  LyDoGiamGia: string | null
}
const nguyen = (n: unknown, max = 1_000_000_000): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max

/** Đọc dữ liệu app gửi. Lỗi tiếng Việt hoặc dữ liệu sạch. */
export function docBanKho(v: unknown): BanKhoVao | string {
  const x = (v ?? {}) as Record<string, unknown>
  if (!Array.isArray(x.Dong) || x.Dong.length === 0) return 'Chưa chọn sản phẩm nào.'
  if (x.Dong.length > 30) return 'Tối đa 30 sản phẩm một hoá đơn.'
  const Dong: BanKhoVao['Dong'] = []
  for (const d of x.Dong as Record<string, unknown>[]) {
    if (typeof d?.SanPhamId !== 'string' || !d.SanPhamId) return 'Thiếu sản phẩm.'
    if (Dong.some((k) => k.SanPhamId === d.SanPhamId)) return 'Trùng sản phẩm.'
    if (!nguyen(d.SoLuong, 100_000) || d.SoLuong === 0) return 'Số lượng phải là số nguyên lớn hơn 0.'
    if (!nguyen(d.DonGia, 100_000_000)) return 'Giá không hợp lệ.'
    Dong.push({ SanPhamId: d.SanPhamId, SoLuong: d.SoLuong, DonGia: d.DonGia })
  }
  if (!nguyen(x.VoThu, 100_000)) return 'Số vỏ thu phải là số nguyên không âm.'
  const t = (x.TT ?? {}) as Record<string, unknown>
  const TT = { TienMat: Number(t.TienMat), ChuyenKhoan: Number(t.ChuyenKhoan), GhiNo: Number(t.GhiNo) }
  if (!Object.values(TT).every(Number.isInteger)) return 'Số tiền không hợp lệ.'
  const lyDo = typeof x.LyDoGiamGia === 'string' ? x.LyDoGiamGia.trim().slice(0, 200) : ''
  return { Dong, VoThu: x.VoThu, KhachNoVo: x.KhachNoVo === true, TT, LyDoGiamGia: lyDo || null }
}

export interface SpBan { Ten: string; DonVi: string; CoVo: boolean; GiaBan: number }

/** Lập nội dung hoá đơn từ danh mục + sổ của máy chủ (không tin tên / giá gốc / nợ vỏ app gửi). */
export function lapBanKho(v: BanKhoVao, o: { sp: Record<string, SpBan>; khachId: string | null; dangNoVo: number; giaCoc: number; duocTangGia: boolean }) {
  const Dong: DongGiao[] = []
  for (const d of v.Dong) {
    const s = o.sp[d.SanPhamId]
    if (!s) return 'Có sản phẩm không còn trong danh mục (hoặc đã ngưng bán) — tải lại trang.'
    Dong.push({ SanPhamId: d.SanPhamId, Ten: s.Ten, DonVi: s.DonVi, CoVo: s.CoVo, SoLuongDon: 0, SoLuong: d.SoLuong, GiaDon: s.GiaBan, DonGia: d.DonGia })
  }
  const coVo = soCoVo(Dong)
  const Vo: VoGiao[] = coVo > 0 || v.VoThu > 0
    ? [{ SanPhamId: VO, Ten: TEN_VO, VoThu: v.VoThu, ...chiaVo(coVo, v.VoThu, o.dangNoVo, v.KhachNoVo, o.giaCoc) }] : []
  if (!o.khachId && v.TT.GhiNo !== 0) return 'Khách lẻ không ghi nợ được — chọn khách có trong danh sách.'
  if (!o.khachId && o.giaCoc > 0 && Vo.some((x) => x.NoVo > 0)) return 'Khách lẻ không nợ vỏ được — thu cọc vỏ, hoặc chọn khách có trong danh sách.'
  const loi = kiemTraPhieuGiao({ Dong, Vo, TT: v.TT, LyDoGiaoThieu: null, LyDoGiamGia: v.LyDoGiamGia, KhongGiao: false, taiCho: true, duocTangGia: o.duocTangGia })
  if (loi) return loi
  const TienHang = tienHang(Dong), TienCoc = tienCoc(Vo)
  const giam = coGiamGia(Dong), tang = coTangGia(Dong)
  return { Dong, Vo, TT: v.TT, TienHang, TienCoc, PhaiThu: TienHang + TienCoc, CoGiamGia: giam, CoTangGia: tang, LyDoGiamGia: giam || tang ? v.LyDoGiamGia : null }
}

/** Quầy sau khi thêm / bớt tiền mặt. */
export function nopTienQuay(phaiNop: number) {
  return { TrangThai: phaiNop > 0 ? 'ChoNop' : 'KhongCo', PhaiNop: phaiNop }
}

/** Sửa hoá đơn bán tại kho: kho thay đổi theo sản phẩm (+ = hàng về kho, − = lấy thêm). */
export function doiKhoKhiSua(cu: { SanPhamId: string; SoLuong: number }[], moi: { SanPhamId: string; SoLuong: number }[]): Record<string, number> {
  const kq: Record<string, number> = {}
  for (const d of cu) kq[d.SanPhamId] = (kq[d.SanPhamId] ?? 0) + d.SoLuong
  for (const d of moi) kq[d.SanPhamId] = (kq[d.SanPhamId] ?? 0) - d.SoLuong
  return Object.fromEntries(Object.entries(kq).filter(([, n]) => n !== 0))
}

/**
 * Huỷ hoá đơn bán tại kho = như chưa bán: hàng về kho, trả lại vỏ khách đã đưa, đảo công nợ.
 * Tiền mặt CHƯA nộp kế toán → trả lại khách từ quầy (PhaiNop giảm). ĐÃ nộp → thành công ty
 * nợ khách (khách lẻ thì không huỷ được). CK chờ xác nhận: bỏ khoản chờ; đã xử lý
 * (đã vào tiền, hoặc "không thấy" đã cộng vào nợ) → trừ vào nợ khách.
 */
export function tinhHuyBanKho(p: { KhachHangId: string | null; TenKhach: string; Dong: DongGiao[]; Vo: VoGiao[]; TT: ThanhToan; CK?: { TrangThai: string } | null }, daNop: boolean) {
  const c = p.KhachHangId ? congNoTuPhieu([p])[p.KhachHangId] : undefined
  const ck = p.CK && p.CK.TrangThai !== 'ChoXacNhan' ? p.TT.ChuyenKhoan : 0
  const matDaNop = daNop ? p.TT.TienMat : 0
  if (!p.KhachHangId && matDaNop) return 'Tiền mặt của hoá đơn khách lẻ này đã nộp kế toán — không huỷ được. Hoàn tiền trực tiếp rồi ghi chi phí.'
  if (!p.KhachHangId && ck) return 'Khách lẻ đã có chuyển khoản được kế toán xử lý — không huỷ được.'
  const am = (n: number) => 0 - n || 0
  return {
    NoTien: am((c?.NoTien ?? 0) + ck + matDaNop), NoVo: am(tongVo(c?.NoVo)), CocVo: am(tongVo(c?.CocVo)), TienCoc: am(c?.TienCoc ?? 0),
    TraKho: doiKhoKhiSua(p.Dong, []),
    VoTra: p.Vo.reduce((s, v) => s + v.VoThu, 0),
    TraTienMat: daNop ? 0 : p.TT.TienMat,
  }
}

/** Khách cần lấy VAT: thông tin xuất gõ tay (không tích → bỏ). */
export function docCanVAT(can: unknown, tt: unknown): { CanVAT: boolean; TTVat: string | null } {
  const CanVAT = can === true
  return { CanVAT, TTVat: (CanVAT && typeof tt === 'string' && tt.trim().slice(0, 300)) || null }
}

/** Số hoá đơn VAT kế toán gõ. '' = xoá. null = sai. */
export function chuanSoVAT(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim().toUpperCase()
  return s === '' || /^[0-9A-Z][0-9A-Z/ .-]{0,29}$/.test(s) ? s : null
}

/** Ngày bán (31/12/2026): bỏ trống = hôm nay; cho lùi để ghi bù, không cho ngày sau hôm nay. null = sai. */
export const LUI_NGAY_BAN = 31
export function docNgayBan(v: unknown, homNay: string): string | null {
  if (v == null || v === '') return homNay
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const n = Date.parse(v + 'T00:00:00Z')
  if (Number.isNaN(n) || new Date(n).toISOString().slice(0, 10) !== v) return null
  const lui = (Date.parse(homNay + 'T00:00:00Z') - n) / 86_400_000
  return lui >= 0 && lui <= LUI_NGAY_BAN ? v : null
}
