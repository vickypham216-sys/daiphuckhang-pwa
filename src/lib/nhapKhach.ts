// Nhập danh sách khách từ Excel (19/12/2026). Hàm thuần — test:
// scripts/kiemTraNhapKhach.ts. Đoán dòng tiêu đề + cột, làm sạch tên / SĐT,
// đánh dấu trùng trong file và trùng với khách đã có (so tên bỏ dấu).
import type { O } from './docExcel'
import { soTrung } from './trungKhach'

const boDau = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
/** Khoá so trùng: bỏ dấu, gộp khoảng trắng, bỏ ký tự lạ. */
export const khoaTen = (s: string) => boDau(s).replace(/[^a-z0-9]+/g, ' ').trim()

export type CotKhach = 'ten' | 'sdt' | 'diaChi' | 'nhom' | 'ma' | 'khuVuc'
export const TEN_COT_KHACH: Record<CotKhach, string> = { ten: 'Tên khách', sdt: 'Số điện thoại', diaChi: 'Địa chỉ', nhom: 'Nhóm khách', ma: 'Mã KH', khuVuc: 'Khu vực' }
const MAU: [CotKhach, RegExp][] = [
  ['ma', /^ma (kh|khach)/],
  ['sdt', /(sdt|so dien thoai|dien thoai|phone|so dt)/],
  ['diaChi', /dia chi/],
  ['khuVuc', /khu vuc/],
  ['nhom', /nhom/],
  ['ten', /(^| )ten( |$)/],
]

const chu = (v: O) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim())

/** Dòng tiêu đề: dòng đầu (trong 15 dòng) có ô chứa chữ "tên". -1 = không thấy. */
export function timDauBang(dong: O[][]): number {
  for (let i = 0; i < Math.min(15, dong.length); i++)
    if ((dong[i] ?? []).some((v) => typeof v === 'string' && /(^| )ten( |$)/.test(khoaTen(v)))) return i
  return -1
}

/** Đoán cột từ dòng tiêu đề; mỗi loại lấy cột ĐẦU TIÊN khớp. */
export function doanCot(dau: O[]): Partial<Record<CotKhach, number>> {
  const kq: Partial<Record<CotKhach, number>> = {}
  dau.forEach((v, i) => {
    const k = khoaTen(chu(v))
    if (!k) return
    const loai = MAU.find(([, re]) => re.test(k))?.[0]
    if (loai && kq[loai] == null) kq[loai] = i
  })
  return kq
}

/** SĐT: giữ số; ô dạng số mất số 0 đầu (9 số) → thêm lại. */
export function chuanSdt(v: O): string | null {
  let s = chu(v).replace(/[^\d+/,;]/g, '')
  if (!s) return null
  s = s.split(/[/,;]/)[0].replace(/^\+84/, '0')
  if (/^[1-9]\d{8}$/.test(s)) s = '0' + s
  return s.length >= 8 && s.length <= 15 ? s.slice(0, 20) : null
}

export type TrangThaiNhap = 'moi' | 'trungFile' | 'daCo'
export interface DongNhap { dong: number; Ten: string; SoDienThoai: string | null; DiaChi: string; Nhom: string | null; MaKH: string | null; KhuVuc: string | null; tt: TrangThaiNhap; /** Mới nhưng tên gần giống khách này. */ giongVoi?: string; trungVoi?: string }

export function chuanBiNhap(
  dong: O[][], dauBang: number, cot: Partial<Record<CotKhach, number>>,
  daCo: Record<string, unknown>[],
  macDinh: { diaChi: string; nhom: string },
): DongNhap[] {
  if (cot.ten == null) return []
  const coTen = new Map(daCo.map((k) => [khoaTen(String(k.Ten ?? '')), String(k.MaKH ?? k.Ten ?? '')]))
  const coMa = new Set(daCo.map((k) => String(k.MaKH ?? '')).filter(Boolean))
  const timGiong = soTrung(daCo)
  const thay = new Set<string>()
  const kq: DongNhap[] = []
  const lay = (h: O[], c?: number) => (c == null ? '' : chu(h[c] ?? null))
  for (let i = dauBang + 1; i < dong.length; i++) {
    const h = dong[i] ?? []
    // Tên khách VIẾT HOA cho đồng nhất (Vicky 19/12/2026).
    const ten = lay(h, cot.ten).toLocaleUpperCase('vi-VN').slice(0, 120)
    const k = khoaTen(ten)
    // Bỏ dòng trống, dòng tổng, dòng chỉ có số.
    if (!k || /^(tong( cong| so| ket)?|cong|total|sum)( |$)/.test(k) && !/^cong (ty|trinh)/.test(k) && k.split(' ').length <= 3 || /^\d+$/.test(k)) continue
    const ma = lay(h, cot.ma).slice(0, 30) || null
    const d: DongNhap = {
      dong: i + 1, Ten: ten, SoDienThoai: cot.sdt == null ? null : chuanSdt(h[cot.sdt] ?? null),
      DiaChi: (lay(h, cot.diaChi) || macDinh.diaChi).slice(0, 300),
      Nhom: (lay(h, cot.nhom) || macDinh.nhom).slice(0, 80) || null,
      KhuVuc: lay(h, cot.khuVuc).slice(0, 120) || null,
      MaKH: ma, tt: 'moi',
    }
    if (coTen.has(k)) { d.tt = 'daCo'; d.trungVoi = coTen.get(k) }
    else if (ma && coMa.has(ma)) { d.tt = 'daCo'; d.trungVoi = ma }
    else if (thay.has(k)) d.tt = 'trungFile'
    if (d.tt === 'moi') {
      const g = timGiong(ten)[0]?.k
      if (g) d.giongVoi = [g.MaKH, g.Ten].filter(Boolean).join(' ')
    }
    thay.add(k)
    kq.push(d)
  }
  return kq
}

/** Dữ liệu ghi Firestore cho một dòng (bỏ trường rỗng). */
export function duLieuKhach(d: DongNhap): Record<string, unknown> {
  const du: Record<string, unknown> = { Ten: d.Ten, DiaChi: d.DiaChi }
  if (d.SoDienThoai) du.SoDienThoai = d.SoDienThoai
  if (d.Nhom) du.Nhom = d.Nhom
  if (d.KhuVuc) du.KhuVuc = d.KhuVuc
  if (d.MaKH) du.MaKH = d.MaKH
  return du
}
