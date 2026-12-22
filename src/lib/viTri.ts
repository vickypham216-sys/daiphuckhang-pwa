import { diemGiaoCua, type DiemGiao, type DonHang } from './donHang'

// VỊ TRÍ + ẢNH NHÀ KHÁCH (22/12/2026, Vicky). Phần tính thuần để test.
// ViTriKhach/{mã khách}: { Lat, Lng, SaiSo, Nguon, DiaChi, TaoBoi, TenNguoiTao, Luc } — Lat null = đã bỏ.
// Điểm giao hộ của đại lý: cùng hai chỗ lưu, mã = {mã đại lý}__{băm tên + địa chỉ điểm}.
// AnhNhaKhach/{mã khách}: { Anh (data URL jpeg) | null, TaoBoi, TenNguoiTao, Luc } — tách riêng vì nặng.
export interface ToaDo { Lat: number; Lng: number }
export interface ViTriKhach {
  Lat: number | null; Lng: number | null
  /** Sai số GPS (mét); null = văn phòng dán tay. */
  SaiSo: number | null
  Nguon: 'gps' | 'tay'
  /** Địa chỉ trong hồ sơ lúc lưu — khách đổi địa chỉ thì nhắc vị trí có thể cũ. */
  DiaChi: string
  TaoBoi: string; TenNguoiTao: string; Luc?: unknown
}
/** GPS sai số lớn hơn mức này (mét) thì không cho lưu. */
export const SAI_SO_TOI_DA = 100

const trongVN = (a: number, b: number) => a >= 8 && a <= 24 && b >= 102 && b <= 118
const tron = (n: number) => Math.round(n * 1e6) / 1e6

/** Đọc tọa độ từ chữ dán: "10.94, 107.24", 10°56'28"N 107°14'35"E, hoặc link Google Maps dài. */
export function docToaDo(chu: string): ToaDo | string {
  let s = chu.trim()
  if (!s) return 'Chưa dán tọa độ.'
  try { s = decodeURIComponent(s) } catch { /* giữ nguyên */ }
  const so = String.raw`(-?\d{1,3}\.\d+)`
  const mau = [
    new RegExp(`!3d${so}!4d${so}`),
    new RegExp(`[?&](?:q|query|destination|daddr|ll)=(?:loc:)?${so},[\\s+]*${so}`),
    new RegExp(`/${so},[\\s+]*${so}(?:[/?]|$)`),
    new RegExp(`@${so},${so}`),
    new RegExp(`^\\(?${so}\\s*[,; ]\\s*${so}\\)?$`),
  ]
  let a: number | undefined, b: number | undefined
  for (const m of mau) {
    const k = m.exec(s)
    if (k) { a = Number(k[1]); b = Number(k[2]); break }
  }
  if (a === undefined) {
    const k = /(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]\s*N[\s,]*(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]\s*E/i.exec(s)
    if (k) { a = +k[1] + +k[2] / 60 + +k[3] / 3600; b = +k[4] + +k[5] / 60 + +k[6] / 3600 }
  }
  if (a === undefined || b === undefined)
    return /goo\.gl|zalo/i.test(s)
      ? 'Link rút gọn không có tọa độ. Mở link trong Google Maps, giữ tay vào đúng điểm, chép dãy số dạng 10.9412, 107.2431 rồi dán vào đây.'
      : 'Không đọc được tọa độ. Dán dạng 10.9412, 107.2431 hoặc link Google Maps.'
  if (trongVN(b, a)) [a, b] = [b, a] // dán ngược kinh độ trước
  if (!trongVN(a, b)) return `Tọa độ ${a}, ${b} nằm ngoài Việt Nam — kiểm tra lại.`
  return { Lat: tron(a), Lng: tron(b) }
}

export const coToaDo = (v: Partial<ViTriKhach> | null | undefined): v is ViTriKhach => typeof v?.Lat === 'number' && typeof v?.Lng === 'number'
/** Chỉ gửi tọa độ sang Google, không gửi tên / số điện thoại khách. */
export const linkDuongToaDo = (v: { Lat: number | null; Lng: number | null }) => `https://www.google.com/maps/dir/?api=1&destination=${v.Lat},${v.Lng}`
export const linkXemToaDo = (v: { Lat: number | null; Lng: number | null }) => `https://www.google.com/maps/search/?api=1&query=${v.Lat},${v.Lng}`
export const doiDiaChi = (v: ViTriKhach, diaChi: string) => v.DiaChi.trim().toLowerCase() !== diaChi.trim().toLowerCase()

/** Mã lưu của một điểm giao hộ: theo đại lý + tên + địa chỉ (bỏ dấu, hoa thường, dấu câu) —
 *  đơn sau ghi lại cùng tên, địa chỉ thì tự nhận ra điểm cũ. */
export function maDiemGiao(khachId: string, x: { Ten: string; DiaChi: string }): string {
  const gon = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const s = `${gon(x.Ten)}|${gon(x.DiaChi)}`
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  const h = (n: number) => (n >>> 0).toString(16).padStart(8, '0')
  return `${khachId}__${h(a ^ (b >>> 13))}${h(b ^ (a >>> 16))}`
}

export interface DiemCu extends DiemGiao { ma: string; lanCuoi: string; soLan: number }
/** Các điểm giao hộ từng có trong đơn của một đại lý (bỏ đơn huỷ): trùng tên + địa chỉ thì gộp,
 *  lấy cách ghi của đơn mới nhất; điểm giao gần đây đứng trước. */
export function gomDiemGiao(khachId: string, don: Pick<DonHang, 'NgayGiao' | 'TrangThai' | 'DiemGiao' | 'GiaoHo'>[]): DiemCu[] {
  const m = new Map<string, DiemCu>()
  for (const d of [...don].sort((a, b) => b.NgayGiao.localeCompare(a.NgayGiao))) {
    if (d.TrangThai === 'Huy') continue
    for (const x of diemGiaoCua(d)) {
      const ma = maDiemGiao(khachId, x)
      const cu = m.get(ma)
      if (cu) { cu.soLan++; cu.SoDienThoai ||= x.SoDienThoai }
      else m.set(ma, { ...x, ma, lanCuoi: d.NgayGiao, soLan: 1 })
    }
  }
  return [...m.values()]
}
