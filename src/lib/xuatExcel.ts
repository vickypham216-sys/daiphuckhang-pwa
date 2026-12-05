// Tạo file Excel (.xlsx) ngay trên máy — không gửi dữ liệu đi đâu. Một sheet,
// dòng đầu là tiêu đề (đậm, cố định khi cuộn, có bộ lọc), số giữ dạng số (cộng
// được trong Excel), số nguyên hiện dạng 1.234.567. Hàm thuần, test:
// scripts/kiemTraXuatExcel.ts.
import { strToU8, zipSync } from 'fflate'

export type O = string | number | null | undefined

const BANG_THAY: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
// Ký tự điều khiển làm hỏng file XML.
const DIEU_KHIEN = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]', 'g')
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => BANG_THAY[c]).replace(DIEU_KHIEN, '')

/** Cột thứ i (từ 0) → "A"; 26 → "AA". */
export function tenCot(i: number): string {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

function o(v: O, r: number, c: number, style: number): string {
  const ref = tenCot(c) + r
  if (v == null || v === '') return ''
  if (typeof v === 'number' && Number.isFinite(v))
    return `<c r="${ref}" s="${style || (Number.isInteger(v) ? 2 : 0)}"><v>${v}</v></c>`
  return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`
}

const DAU = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const NS = 'http://schemas.openxmlformats.org'

export function taoXlsx(tenSheet: string, tieuDe: string[], hang: O[][]): Uint8Array {
  const rong = tieuDe.map((t, c) =>
    Math.min(50, Math.max(8, t.length + 2, ...hang.slice(0, 500).map((h) => String(h[c] ?? '').length + 2))))
  const cuoi = `${tenCot(Math.max(0, tieuDe.length - 1))}${hang.length + 1}`
  const dong = [
    `<row r="1">${tieuDe.map((t, c) => o(t, 1, c, 1)).join('')}</row>`,
    ...hang.map((h, i) => `<row r="${i + 2}">${h.map((v, c) => o(v, i + 2, c, 0)).join('')}</row>`),
  ].join('')
  const sheet =
    DAU +
    `<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${rong.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${dong}</sheetData>${tieuDe.length ? `<autoFilter ref="A1:${cuoi}"/>` : ''}</worksheet>`
  const tenGoc = tenSheet.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1'
  const ten = esc(tenGoc)
  const vungLoc = `'${tenGoc.replace(/'/g, "''")}'!$A$1:$${tenCot(Math.max(0, tieuDe.length - 1))}$${hang.length + 1}`
  const f: Record<string, string> = {
    '[Content_Types].xml':
      DAU +
      `<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels':
      DAU +
      `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      DAU +
      `<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets><sheet name="${ten}" sheetId="1" r:id="rId1"/></sheets>` +
      (tieuDe.length ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${esc(vungLoc)}</definedName></definedNames>` : '') +
      `</workbook>`,
    'xl/_rels/workbook.xml.rels':
      DAU +
      `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    // Kiểu: 0 thường · 1 tiêu đề đậm nền xanh nhạt · 2 số nguyên #,##0
    'xl/styles.xml':
      DAU +
      `<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
      `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF9"/></patternFill></fill></fills>` +
      `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
      `<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>` +
      `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': sheet,
  }
  return zipSync(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, strToU8(v)])), { level: 6 })
}

/** Tải file về máy (trình duyệt). */
export function taiXlsx(tenFile: string, tenSheet: string, tieuDe: string[], hang: O[][]) {
  const du = taoXlsx(tenSheet, tieuDe, hang)
  const blob = new Blob([du as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = tenFile.endsWith('.xlsx') ? tenFile : tenFile + '.xlsx'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
