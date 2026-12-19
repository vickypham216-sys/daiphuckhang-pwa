// Đọc file Excel (.xlsx) ngay trên máy — không gửi đi đâu (19/12/2026, nhập
// danh sách khách). Dùng fflate giải nén + đọc XML bằng regex (chạy được cả
// trong Node để test: scripts/kiemTraNhapKhach.ts). Chỉ lấy GIÁ TRỊ ô (chuỗi,
// số, ngày dạng số); bỏ định dạng, công thức (lấy giá trị đã tính sẵn).
import { strFromU8, unzipSync } from 'fflate'

export type O = string | number | null
export interface SheetDoc { ten: string; dong: O[][] }

const BO_THOAT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }
const boThoat = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|apos);/g, (m) => BO_THOAT[m])
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
/** Ghép mọi <t> trong một khối (rich text có nhiều <r><t>). Bỏ phần phiên âm <rPh>. */
const chuTrong = (x: string) =>
  [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => boThoat(m[1])).join('')

/** "AB12" → 27 (cột từ 0). */
export function soCot(ref: string): number {
  let n = 0
  for (const ch of ref.replace(/\d+$/, '').toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64
  return n - 1
}

export function docXlsx(buf: Uint8Array): SheetDoc[] {
  const f = unzipSync(buf, { filter: (x) => x.name.startsWith('xl/') && x.name.endsWith('.xml') || x.name.endsWith('.rels') })
  const doc = (p: string) => (f[p] ? strFromU8(f[p]) : '')
  const chung = [...doc('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => chuTrong(m[1]))
  const rels = new Map([...doc('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)].map((m) => {
    const id = /Id="([^"]+)"/.exec(m[0])?.[1] ?? ''
    const t = /Target="([^"]+)"/.exec(m[0])?.[1] ?? ''
    return [id, t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '')]
  }))
  return [...doc('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)].map((m) => {
    const ten = boThoat(/name="([^"]*)"/.exec(m[0])?.[1] ?? '')
    const rid = /r:id="([^"]+)"/.exec(m[0])?.[1] ?? /\bid="([^"]+)"/.exec(m[0])?.[1] ?? ''
    const xml = doc(rels.get(rid) ?? '')
    const dong: O[][] = []
    for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const soDong = Number(/\br="(\d+)"/.exec(r[1])?.[1] ?? dong.length + 1) - 1
      const hang: O[] = []
      let tuDem = 0
      for (const c of (r[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1]
        const i = ref ? soCot(ref) : tuDem
        tuDem = i + 1
        const kieu = /\bt="([^"]+)"/.exec(c[1])?.[1] ?? 'n'
        const than = c[2] ?? ''
        const v = /<v>([\s\S]*?)<\/v>/.exec(than)?.[1]
        let gt: O = null
        if (kieu === 's') gt = v != null ? chung[Number(v)] ?? null : null
        else if (kieu === 'inlineStr') gt = chuTrong(than)
        else if (kieu === 'str' || kieu === 'e') gt = v != null ? boThoat(v) : null
        else if (kieu === 'b') gt = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : null
        else if (v != null && v !== '') gt = Number(v)
        if (gt !== null && gt !== '') hang[i] = gt
      }
      for (let k = 0; k < hang.length; k++) if (hang[k] === undefined) hang[k] = null
      dong[soDong] = hang
    }
    for (let k = 0; k < dong.length; k++) if (!dong[k]) dong[k] = []
    return { ten, dong }
  })
}
