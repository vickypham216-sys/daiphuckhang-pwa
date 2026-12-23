// Số và tiền kiểu Việt Nam: 1.250.000 (dấu chấm ngăn nghìn).

/** 1250000 → "1.250.000" */
export function dinhDangSo(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return ''
  return Math.round(n).toLocaleString('vi-VN')
}

/** "1.250.000", "1 250 000", "1250000đ" → 1250000. Rỗng → null. Sai → NaN. */
export function docSo(s: string): number | null {
  const t = s.replace(/[\s.,đ₫]/gi, '')
  if (t === '') return null
  return /^\d+$/.test(t) ? Number(t) : NaN
}

/** Tiền thu nhỏ bất thường (gõ 540 thay vì 540.000 — 23/12/2026) → câu hỏi lại, hoặc null. `can` = số phải thu. */
export function hoiTienLa(n: number, can?: number): string | null {
  if (n <= 0 || n === can || (n >= 1000 && n % 500 === 0)) return null
  const goiY = n < 100_000 && (can === undefined || n * 1000 <= can) ? `\nHay là ${dinhDangSo(n * 1000)}đ (thiếu 3 số 0)?` : ''
  return `Số tiền thu là ${dinhDangSo(n)}đ?${goiY}\nBấm OK nếu đúng ${dinhDangSo(n)}đ, bấm Huỷ để gõ lại.`
}

const CHU = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']
function baSo(n: number, day: boolean): string {
  const tr = Math.floor(n / 100), ch = Math.floor((n % 100) / 10), dv = n % 10
  const kq: string[] = []
  if (day || tr > 0) kq.push(CHU[tr], 'trăm')
  if (ch > 1) kq.push(CHU[ch], 'mươi')
  else if (ch === 1) kq.push('mười')
  else if ((day || tr > 0) && dv > 0) kq.push('lẻ')
  if (dv > 0) kq.push(dv === 1 && ch > 1 ? 'mốt' : dv === 5 && ch > 0 ? 'lăm' : dv === 4 && ch > 1 ? 'tư' : CHU[dv])
  return kq.join(' ')
}
/** 1250000 → "Một triệu hai trăm năm mươi nghìn đồng" (ghi trên phiếu thu). */
export function soThanhChu(n: number): string {
  n = Math.round(Math.abs(n))
  if (n === 0) return 'Không đồng'
  const DV = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ']
  const nhom: number[] = []
  for (let x = n; x > 0; x = Math.floor(x / 1000)) nhom.push(x % 1000)
  const kq: string[] = []
  for (let i = nhom.length - 1; i >= 0; i--) {
    if (nhom[i] === 0) continue
    kq.push(baSo(nhom[i], i < nhom.length - 1), DV[i])
  }
  const s = kq.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng'
}
