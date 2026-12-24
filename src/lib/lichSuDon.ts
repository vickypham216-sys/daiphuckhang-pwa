// Lịch sử sửa một đơn hàng / hoá đơn → câu đọc được (22/12/2026, Vicky). Hàm thuần,
// test: scripts/kiemTraLichSuDon.ts. Nguồn: NhatKyThayDoi (giá trị đã đổi thành chữ, tối đa
// 500 ký tự — xem nhatKyLogic.giaTriChu) và PhieuGiaoSua (bản trước / sau của hoá đơn).
import { hienGiaTri, nhanTruong, soSanh, type DongThayDoi } from '../../functions/src/nhatKyLogic'
import { thayDoiDon } from './hoaDon'
import type { BanSua } from './hoaDonSua'
import { dinhDangSo } from './so'

/** Trường không đáng kể ra: đã có trường khác nói thay, hoặc chỉ là số máy tính lại. */
const BO = new Set(['KhachHangId', 'DongBanDau', 'PhieuGiaoId', 'ChuyenId', 'GiaoHo'])
const NHAN: Record<string, string> = {
  DiemGiao: 'Điểm giao hộ', GhiChuKhach: 'Ghi chú giao', GhiChu: 'Ghi chú đơn', XeDuKien: 'Xe dự kiến', XeGan: 'Xe',
  ThanhToanDuKien: 'Thanh toán dự kiến', NgayTao: 'Ngày tạo đơn',
}
const TEN_TT: Record<string, string> = { TienMat: 'Tiền mặt', ChuyenKhoan: 'Chuyển khoản', GhiNo: 'Ghi nợ' }
const ngay = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s)

/** "Bình 20L × 10 @20000; …" → từng dòng hàng. null = không đọc được (bị cắt vì quá dài). */
export function docHang(s: string) {
  if (!s) return []
  const kq = s.split('; ').map((p) => {
    const m = /^(.+) × (-?\d+(?:\.\d+)?)(?: @(-?\d+(?:\.\d+)?))?$/.exec(p)
    return m && { SanPhamId: m[1], Ten: m[1], SoLuong: Number(m[2]), DonGia: Number(m[3] ?? 0) }
  })
  return kq.every((x) => x) ? (kq as NonNullable<(typeof kq)[number]>[]) : null
}
const docJson = (s: string): Record<string, unknown>[] | null => {
  if (!s) return []
  try { return JSON.parse(`[${s.split('}; {').join('},{')}]`) } catch { return null }
}

/** Một trường đổi → các câu. [] = không có gì đáng nói. */
export function cauThayDoi({ Truong: t, Cu: cu, Moi: moi }: DongThayDoi, tenNguoi?: (u: string) => string): string[] {
  if (BO.has(t) || cu === moi) return []
  if (t === 'NgayTao' && !cu) return [] // đơn cũ chưa có trường này, không phải ai sửa
  const nhan = NHAN[t] ?? nhanTruong(t)
  if (t === 'Dong') {
    const a = docHang(cu), b = docHang(moi)
    return a && b ? thayDoiDon(a, b) : [`Hàng trước: ${cu || '—'}`, `Hàng sau: ${moi || '—'}`]
  }
  if (t === 'TT' || t === 'Vo') {
    const a = docJson(cu), b = docJson(moi)
    if (!a || !b) return [`${t === 'TT' ? 'Thanh toán' : 'Vỏ'}: có thay đổi`]
    const tong = (ds: Record<string, unknown>[], k: string) => ds.reduce((n, x) => n + (Number(x[k]) || 0), 0)
    const ten = t === 'TT' ? TEN_TT : { VoThu: 'Vỏ thu về', NoVo: 'Vỏ nợ', CocVo: 'Vỏ cọc', TraNoVo: 'Vỏ trả dư', HoanCocVo: 'Vỏ hoàn cọc' }
    return Object.entries(ten).filter(([k]) => tong(a, k) !== tong(b, k)).map(([k, n]) => `${n}: ${dinhDangSo(tong(a, k))} → ${dinhDangSo(tong(b, k))}`)
  }
  const chu = (s: string): string => {
    if (t === 'DiemGiao') return (docJson(s) ?? [{ Ten: 'có thay đổi' }]).map((x) => [x.Ten, x.DiaChi, x.Hang].filter(Boolean).join(', ')).join('; ')
    if (t === 'XeDuKien') return String(docJson(s)?.[0]?.BienSo ?? '')
    if (t === 'ThanhToanDuKien') return { TienMat: 'Tiền mặt', ChuyenKhoan: 'Chuyển khoản', GhiNo: 'Ghi nợ' }[s] ?? s
    return ngay(hienGiaTri(t, s, tenNguoi))
  }
  const a = chu(cu), b = chu(moi)
  if (a === b) return []
  return [!a ? `${nhan}: ${b}` : !b ? `${nhan}: bỏ "${a}"` : `${nhan}: ${a} → ${b}`]
}

export interface MucLichSu { id: string; luc: number | null; nguoi: string; viec: string; cau: string[]; lyDo: string }

/** Bản sửa hoá đơn (PhieuGiaoSua) → một mục lịch sử. */
export function mucTuBanSua(b: BanSua & { id: string }): MucLichSu {
  const coNgay = !!b.Sau?.Ngay // chỉ có khi lần sửa này đổi ngày thanh toán
  const lay = (x: object | null) => { const y = (x ?? {}) as Record<string, unknown>; return { Dong: y.Dong, TT: y.TT, Vo: y.Vo, ...(coNgay ? { Ngay: y.Ngay } : {}) } }
  return {
    id: b.id, luc: b.Luc?.toMillis() ?? null, nguoi: b.TenNguoi, lyDo: b.LyDo,
    viec: b.LaTienThu ? (b.LaPhieuThu ? 'Sửa phiếu thu nợ' : 'Sửa tiền thu khi giao hàng') : b.Loai === 'Huy' ? 'Huỷ hoá đơn' : b.DaChot ? 'Sửa hoá đơn (sau khi chốt chuyến)' : 'Sửa hoá đơn',
    cau: b.Loai === 'Huy' ? [] : soSanh(lay(b.Truoc), lay(b.Sau)).flatMap((x) => cauThayDoi(x)),
  }
}
