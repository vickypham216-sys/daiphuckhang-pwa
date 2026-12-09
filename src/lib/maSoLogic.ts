// Mã số tự tăng — phần thuần (scripts/kiemTraMaSo.ts). Xem maSo.ts.
export const TIEN_TO = { DonHang: 'DH', KhachHang: 'KH' } as const
export type LoaiMa = keyof typeof TIEN_TO

export const dinhMa = (loai: LoaiMa, so: number) => TIEN_TO[loai] + String(so).padStart(6, '0')

/** Số tiếp theo, bỏ qua số đã có người dùng (vd mã KH gõ tay từ KiotViet). */
export function soTiepTheo(loai: LoaiMa, hienTai: number, daDung: Set<string>): number {
  let n = hienTai + 1
  while (daDung.has(dinhMa(loai, n))) n++
  return n
}
