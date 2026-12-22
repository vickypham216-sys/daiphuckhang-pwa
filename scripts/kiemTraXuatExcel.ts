import assert from 'node:assert/strict'
import { strFromU8, unzipSync } from 'fflate'
import { taoXlsx, tenCot } from '../src/lib/xuatExcel'
import { cotDangChon, docCotDaLuu, hangExcel, soDongCon, type DinhNghiaCot } from '../src/lib/cotBang'

assert.equal(tenCot(0), 'A')
assert.equal(tenCot(25), 'Z')
assert.equal(tenCot(26), 'AA')
assert.equal(tenCot(701), 'ZZ')
assert.equal(tenCot(702), 'AAA')

const f = unzipSync(taoXlsx('Hoá đơn 05/12', ['Mã', 'Khách', 'Tiền'], [['HĐ-1', 'Tạp hoá <An> & "Bé"', 660000], ['HĐ-2', null, 1.5]]))
for (const k of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml'])
  assert.ok(f[k], k)
const s = strFromU8(f['xl/worksheets/sheet1.xml'])
assert.ok(s.includes('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">Mã</t>'))
assert.ok(s.includes('Tạp hoá &lt;An&gt; &amp; &quot;Bé&quot;'))
assert.ok(s.includes('<c r="C2" s="2"><v>660000</v></c>'), 'số nguyên định dạng #,##0')
assert.ok(s.includes('<c r="C3" s="0"><v>1.5</v></c>'))
assert.ok(!s.includes('r="B3"'), 'ô trống bỏ qua')
assert.ok(s.includes('<autoFilter ref="A1:C3"/>'))
assert.ok(strFromU8(f['xl/workbook.xml']).includes('name="Hoá đơn 05 12"'), '"/" không được có trong tên sheet')

// Chọn cột: thứ tự theo định nghĩa, bỏ mã lạ, rỗng → mặc định
const cot = [{ ma: 'a', ten: 'A', macDinh: true }, { ma: 'b', ten: 'B' }, { ma: 'c', ten: 'C', macDinh: true }]
assert.deepEqual(cotDangChon(cot, ['c', 'a', 'zz']).map((c) => c.ma), ['a', 'c'])
assert.deepEqual(cotDangChon(cot, null).map((c) => c.ma), ['a', 'c'])
assert.deepEqual(docCotDaLuu('["b","x"]', cot), ['b'])
assert.equal(docCotDaLuu('hỏng', cot), null)
assert.equal(docCotDaLuu('[]', cot), null)

console.log('kiemTraXuatExcel: OK')

// Mỗi mặt hàng một hàng (22/12/2026): chữ chung lặp lại, số chung chỉ ở hàng đầu.
type M = { ma: string; tong: number; mon: [string, number][] }
const cotMon: DinhNghiaCot<M>[] = [{ ma: 'ma', ten: 'Mã', lay: (x) => x.ma }, { ma: 'hang', ten: 'Hàng', layDong: (x) => x.mon.map((m) => m[0]) },
  { ma: 'sl', ten: 'SL', layDong: (x) => x.mon.map((m) => m[1]) }, { ma: 'tong', ten: 'Tổng', lay: (x) => x.tong }]
const dsMon: M[] = [{ ma: 'HD1', tong: 90, mon: [['A', 2], ['B', 5]] }, { ma: 'HD2', tong: 0, mon: [] }]
assert.equal(soDongCon(cotMon, dsMon[0]), 2); assert.equal(soDongCon(cotMon, dsMon[1]), 1)
assert.deepEqual(hangExcel(cotMon, dsMon), [['HD1', 'A', 2, 90], ['HD1', 'B', 5, null], ['HD2', null, null, 0]])
assert.deepEqual(hangExcel([cotMon[0], cotMon[3]], dsMon), [['HD1', 90], ['HD2', 0]])
console.log('hangExcel: OK')
