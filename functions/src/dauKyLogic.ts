// Công nợ đầu kỳ — đọc bảng dán từ Excel + tính lại số dư. Dùng chung app +
// máy chủ (không import Node/Firebase).
//
// Số đầu kỳ lưu RIÊNG (CongNoKhach.DauKy) và cộng vào tổng: sửa đầu kỳ về sau
// thì tổng = tổng hiện tại − đầu kỳ cũ + đầu kỳ mới — KHÔNG đè mất phần đã
// phát sinh qua các chuyến.

import { tongVo, voMap, type TheoSp } from './vo'
// VỎ CHUNG (07/12/2026): bảng đầu kỳ chỉ còn MỘT cột "Nợ vỏ", không cọc.
export type { TheoSp }

export interface SoDauKy {
  NoTien: number
  NoVo: TheoSp
  CocVo: TheoSp
  TienCoc: number
}

export interface DongDauKy extends SoDauKy {
  Ten: string
  SoDienThoai: string | null
  DiaChi: string | null
}

export const DAU_KY_RONG: SoDauKy = { NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 }

/** "1.250.000", "1,250,000", "1 250 000đ", "" → số nguyên ≥ 0; sai → NaN. */
export function docSoExcel(s: string | undefined): number {
  const t = (s ?? '').replace(/[\s.,đ₫]/gi, '')
  if (t === '') return 0
  return /^\d+$/.test(t) ? Number(t) : NaN
}

/** Chuẩn hoá SĐT VN; không hợp lệ → null (giống nhanVienLogic.chuanHoaSdt). */
function sdt(s: string): string | null {
  let x = s.replace(/[\s.\-()']/g, '')
  if (x.startsWith('+84')) x = '0' + x.slice(3)
  else if (x.startsWith('84') && x.length === 11) x = '0' + x.slice(2)
  else if (/^\d{9}$/.test(x)) x = '0' + x // Excel hay ăn mất số 0 đầu
  return /^0\d{9}$/.test(x) ? x : null
}

/** Tiêu đề cột theo đúng thứ tự app đọc: Tên | SĐT | Địa chỉ | Nợ tiền | Nợ vỏ */
export function tieuDe(): string[] {
  return ['Tên khách', 'SĐT', 'Địa chỉ', 'Nợ tiền', 'Nợ vỏ']
}

/** Đọc bảng dán (Excel → tab). Bỏ dòng trống và dòng tiêu đề. */
export function docBang(text: string): { dong: DongDauKy[]; loi: { so: number; loi: string }[] } {
  const dong: DongDauKy[] = []
  const loi: { so: number; loi: string }[] = []
  text.split(/\r?\n/).forEach((raw, i): undefined => {
    if (!raw.trim()) return
    const c = raw.split(raw.includes('\t') ? '\t' : /[;|]/).map((x) => x.trim())
    if (i === 0 && /tên/i.test(c[0] ?? '') && /n[ợo]/i.test(raw)) return undefined // dòng tiêu đề
    const so = i + 1
    const Ten = c[0] ?? ''
    if (!Ten) { loi.push({ so, loi: 'Thiếu tên khách.' }); return undefined }
    const SoDienThoai = c[1] ? sdt(c[1]) : null
    if (c[1] && !SoDienThoai) { loi.push({ so, loi: `SĐT "${c[1]}" không hợp lệ.` }); return undefined }
    const nums = [c[3], c[4]].map(docSoExcel)
    const sai = nums.findIndex((x) => Number.isNaN(x))
    if (sai >= 0) { loi.push({ so, loi: `Cột ${tieuDe()[3 + sai]}: không phải số.` }); return undefined }
    dong.push({ Ten, SoDienThoai, DiaChi: c[2] || null, NoTien: nums[0], NoVo: voMap(nums[1]), CocVo: {}, TienCoc: 0 })
    return undefined
  })
  return { dong, loi }
}

/** Tổng mới = tổng hiện tại − đầu kỳ cũ + đầu kỳ mới. */
export function apDauKy(hienTai: Partial<SoDauKy> | undefined, cu: SoDauKy | undefined, moi: SoDauKy): SoDauKy {
  const h = { ...DAU_KY_RONG, ...(hienTai ?? {}) }
  const c = cu ?? DAU_KY_RONG
  return {
    NoTien: h.NoTien - c.NoTien + moi.NoTien,
    NoVo: voMap(tongVo(h.NoVo) - tongVo(c.NoVo) + tongVo(moi.NoVo)),
    CocVo: voMap(tongVo(h.CocVo) - tongVo(c.CocVo) + tongVo(moi.CocVo)),
    TienCoc: h.TienCoc - c.TienCoc + moi.TienCoc,
  }
}

/** Tìm khách: SĐT trùng trước, rồi tên trùng (không phân biệt hoa thường) và DUY NHẤT. */
export function timKhach(
  d: Pick<DongDauKy, 'Ten' | 'SoDienThoai'>,
  /** GopVao: khách đã gộp → trả về khách được giữ. */
  ds: { id: string; Ten: string; SoDienThoai?: string | null; GopVao?: string | null }[],
): { id: string } | { nhieu: true } | null {
  if (d.SoDienThoai) {
    const k = ds.find((x) => x.SoDienThoai === d.SoDienThoai)
    if (k) return { id: k.GopVao ?? k.id }
  }
  const t = d.Ten.trim().toLowerCase()
  const cung = ds.filter((x) => x.Ten.trim().toLowerCase() === t)
  const ma = new Set(cung.map((x) => x.GopVao ?? x.id))
  if (ma.size === 1) return { id: [...ma][0] }
  if (ma.size > 1) return { nhieu: true }
  return null
}
