import assert from 'node:assert/strict'
import { phanBoNo, tuPhanBo } from '../src/lib/phanBoNo'
import { soThanhChu } from '../src/lib/so'

// Mẫu KiotViet: mỗi tháng một hoá đơn 340k ghi nợ, tháng sau thu 340k.
const hd = [
  { id: 'h1', ma: 'HD1', ngay: '2026-06-23', tong: 340000, traNgay: 0 },
  { id: 'h2', ma: 'HD2', ngay: '2026-07-18', tong: 340000, traNgay: 0 },
  { id: 'h3', ma: 'HD3', ngay: '2026-08-22', tong: 340000, traNgay: 340000 }, // trả ngay
  { id: 'h4', ma: 'HD4', ngay: '2026-09-14', tong: 340000, traNgay: 100000 },
]
const pt = [
  { id: 'p1', ma: 'PT1', ngay: '2026-07-10', soTien: 340000 },
  { id: 'p2', ma: 'PT2', ngay: '2026-08-03', soTien: 500000 },
]
const r = phanBoNo(0, hd, pt)
assert.deepEqual(r.hoaDon.map((h) => [h.ma, h.conNo, h.tinhTrang]), [['HD1', 0, 'xong'], ['HD2', 0, 'xong'], ['HD3', 0, 'xong'], ['HD4', 80000, 'motphan']])
// PT2 500k: 340k trả HD2, 160k sang HD4 (HD3 đã trả ngay khi giao).
assert.deepEqual(r.phieu[1].vao.map((v) => [v.ma, v.soTien]), [['HD2', 340000], ['HD4', 160000]])
assert.deepEqual(r.hoaDon[3].traSau.map((t) => t.ma), ['PT2'])
assert.equal(r.hoaDon[3].daTra, 260000)
assert.equal(r.tongConNo, 80000)
assert.equal(r.traTruoc, 0)
// Nợ đầu kỳ trả trước hoá đơn; trả quá → dư.
const r2 = phanBoNo(200, [{ id: 'a', ma: 'A', ngay: '2026-12-01', tong: 100, traNgay: 0 }], [{ id: 'p', ma: 'P', ngay: '2026-12-02', soTien: 350 }])
assert.deepEqual(r2.hoaDon.map((h) => [h.ma, h.conNo]), [['Nợ đầu kỳ', 0], ['A', 0]])
assert.deepEqual(r2.phieu[0].vao.map((v) => v.soTien), [200, 100])
assert.equal(r2.traTruoc, 50)
// Thứ tự: phiếu xếp theo ngày dù đưa vào lộn xộn.
const r3 = phanBoNo(0, [{ id: 'a', ma: 'A', ngay: '2026-12-01', tong: 100, traNgay: 0 }], [{ id: 'q', ma: 'Q', ngay: '2026-12-05', soTien: 100 }, { id: 'p', ma: 'P', ngay: '2026-12-02', soTien: 60 }])
assert.deepEqual(r3.phieu.map((p) => [p.ma, p.du]), [['P', 0], ['Q', 60]])

assert.equal(soThanhChu(0), 'Không đồng')
assert.equal(soThanhChu(340000), 'Ba trăm bốn mươi nghìn đồng')
assert.equal(soThanhChu(1250000), 'Một triệu hai trăm năm mươi nghìn đồng')
assert.equal(soThanhChu(12566000), 'Mười hai triệu năm trăm sáu mươi sáu nghìn đồng')
assert.equal(soThanhChu(1005000), 'Một triệu không trăm lẻ năm nghìn đồng')
assert.equal(soThanhChu(21000), 'Hai mươi mốt nghìn đồng')
assert.equal(soThanhChu(115000), 'Một trăm mười lăm nghìn đồng')
assert.equal(soThanhChu(2000000000), 'Hai tỷ đồng')
console.log('kiemTraPhanBoNo: OK')

// Người thu chọn hoá đơn (PhanBo): trả HD2 trước dù HD1 cũ hơn; phần chưa chọn → cũ trước.
{
  const h = [
    { id: 'h1', ma: 'HD1', ngay: '2026-11-01', tong: 240, traNgay: 0 },
    { id: 'h2', ma: 'HD2', ngay: '2026-11-20', tong: 340, traNgay: 0 },
  ]
  const r = phanBoNo(0, h, [{ id: 'p', ma: 'P', ngay: '2026-12-01', soTien: 400, phanBo: [{ HoaDonId: 'h2', SoTien: 340 }] }])
  assert.deepEqual(r.phieu[0].vao.map((v) => [v.ma, v.soTien, v.tu]), [['HD2', 340, false], ['HD1', 60, true]])
  assert.deepEqual(r.hoaDon.map((x) => x.conNo), [180, 0])
  // Phiếu cũ (không chọn) đến TRƯỚC phiếu có chọn: phiếu có chọn vẫn được ưu tiên hoá đơn nó chọn.
  const r2 = phanBoNo(0, h, [
    { id: 'a', ma: 'A', ngay: '2026-11-25', soTien: 300 },
    { id: 'b', ma: 'B', ngay: '2026-12-01', soTien: 240, phanBo: [{ HoaDonId: 'h1', SoTien: 240 }] },
  ])
  assert.deepEqual(r2.phieu.map((p) => p.vao.map((v) => `${v.ma}:${v.soTien}`).join(',')), ['HD2:300', 'HD1:240'])
  assert.equal(r2.tongConNo, 40)
  // Chọn vượt còn nợ / hoá đơn không có → phần thừa tự trừ cũ trước, rồi thành trả trước.
  const r3 = phanBoNo(0, h, [{ id: 'p', ma: 'P', ngay: '2026-12-01', soTien: 700, phanBo: [{ HoaDonId: 'h1', SoTien: 500 }, { HoaDonId: 'zz', SoTien: 10 }] }])
  assert.deepEqual(r3.phieu[0].vao.map((v) => [v.ma, v.soTien, v.tu]), [['HD1', 240, false], ['HD2', 340, true]])
  assert.equal(r3.traTruoc, 120)
}
console.log('kiemTraPhanBoNo (chọn hoá đơn): OK')
assert.deepEqual(tuPhanBo(400, [{ id: '', conNo: 100 }, { id: 'a', conNo: 240 }, { id: 'b', conNo: 340 }]), { '': 100, a: 240, b: 60 })
assert.deepEqual(tuPhanBo(0, [{ id: 'a', conNo: 5 }]), {})
console.log('kiemTraPhanBoNo (tự điền): OK')
