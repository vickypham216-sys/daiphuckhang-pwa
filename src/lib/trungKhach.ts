// Cảnh báo khách trùng / gần giống tên (31/12/2026, Vicky: ĐỨC DUY và ĐỨC HUY QUẢNG BIÊN là một).
// Hàm thuần, chỉ CẢNH BÁO, không chặn: hai công ty khác nhau vẫn có thể cùng tên. Test: scripts/kiemTraTrungKhach.ts.
import { khoaTen } from './nhapKhach'

type K = Record<string, unknown> & { id?: string }
export interface KhachGiong<T> { k: T; trung: boolean }

const CHUNG = /\b(cong ty|cty|ctcp|co phan|tnhh|mtv|mot thanh vien|dntn|thuong mai|dich vu|san xuat|dai ly|dly|cua hang|tap hoa|nha hang|truong|mam non|quan com|quan an|quan|ca phe|cafe|shop)\b/g
/** Tên bỏ dấu, bỏ chữ chung (công ty, đại lý, tạp hoá…) và tiếng xưng hô đứng đầu. */
export function tenGon(ten: string): string {
  const k = khoaTen(ten)
  const g = k.replace(CHUNG, ' ').replace(/\s+/g, ' ').trim().replace(/^(anh|chi|co|chu|bac|ong|ba|th|dl|kh) /, '')
  return g.length >= 6 && g.includes(' ') ? g : k
}

/** Số ký tự khác nhau (Levenshtein), dừng khi vượt `max`. */
function khac(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let t = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const m = [i]
    for (let j = 1; j <= b.length; j++) m[j] = Math.min(t[j] + 1, m[j - 1] + 1, t[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (Math.min(...m) > max) return max + 1
    t = m
  }
  return t[b.length]
}
const so = (s: string) => (s.match(/\d+/g) ?? []).join(' ')
const xep = (s: string) => s.split(' ').sort().join(' ')

export function tenGiong(a: string, b: string): boolean {
  if (so(a) !== so(b)) return false // "Quán 1" và "Quán 2" là hai nơi
  if (xep(a) === xep(b)) return true
  const [n, d] = a.length <= b.length ? [a, b] : [b, a]
  if (n.length < 6) return false
  if (n.includes(' ') && ` ${d} `.includes(` ${n} `)) return true
  const max = n.length >= 12 ? 2 : 1
  return khac(a, b, max) <= max
}

/** Chuẩn bị một lần rồi hỏi nhiều tên. Khách đã gộp → trả khách được giữ. */
export function soTrung<T extends K>(ds: T[]) {
  const theoId = new Map(ds.map((k) => [k.id, k]))
  const bang = ds.map((k) => ({ k, khoa: khoaTen(String(k.Ten ?? '')), gon: tenGon(String(k.Ten ?? '')) })).filter((x) => x.khoa)
  return (ten: string, boId?: string): KhachGiong<T>[] => {
    const khoa = khoaTen(ten), gon = tenGon(ten)
    if (khoa.length < 3) return []
    const kq = new Map<T, KhachGiong<T>>()
    for (const x of bang) {
      const trung = x.khoa === khoa
      if (!trung && !tenGiong(x.gon, gon)) continue
      const k: T = (x.k.GopVao ? theoId.get(String(x.k.GopVao)) : undefined) ?? x.k
      if (boId && (k.id === boId || x.k.id === boId)) continue
      if (!kq.get(k)?.trung) kq.set(k, { k, trung })
    }
    return [...kq.values()].sort((a, b) => Number(b.trung) - Number(a.trung))
  }
}
