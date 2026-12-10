import assert from 'node:assert/strict'
import { soCaiNo, suKienTuHoaDon, suKienTuPhieuThu } from '../src/lib/soNoKhach'

const tt = (TienMat: number, ChuyenKhoan: number, GhiNo: number) => ({ TienMat, ChuyenKhoan, GhiNo })
// Hoá đơn: dòng Bán hàng (+tổng) + Thanh toán khi giao (−đã trả); chuyến chưa chốt → cả hai chờ.
assert.deepEqual(suKienTuHoaDon({ id: 'a', Ngay: '2026-12-01', ma: 'HD1', TT: tt(0, 0, 300) }, true).map((s) => [s.loai, s.tang, s.giam, s.choChot]), [['ban', 300, 0, false]])
assert.deepEqual(suKienTuHoaDon({ id: 'b', Ngay: '2026-12-01', ma: 'HD2', TT: tt(200, 100, 50) }, false).map((s) => [s.loai, s.ma, s.tang, s.giam, s.choChot]),
  [['ban', 'HD2', 350, 0, true], ['tthd', 'TTHD2', 0, 300, true]])
// Không giao được → không có dòng.
assert.equal(suKienTuHoaDon({ id: 'k', Ngay: '2026-12-01', ma: 'HDK', KhongGiao: true, TT: tt(0, 0, 0) }, true).length, 0)
// CK không thấy → nợ tăng, vào ngay.
assert.deepEqual(suKienTuHoaDon({ id: 'c', Ngay: '2026-12-02', ma: 'HD3', TT: tt(0, 150, 0), CK: { TrangThai: 'KhongThay' } }, false).map((s) => [s.loai, s.tang, s.giam, s.choChot]),
  [['ban', 150, 0, true], ['tthd', 0, 150, true], ['ckhong', 150, 0, false]])
// Phiếu thu: trừ TM + CK; tài xế chưa chốt → chờ; CK không thấy → cộng lại.
const pt = suKienTuPhieuThu({ id: 'xyz123abc', Ngay: '2026-12-03', TienMat: 100, ChuyenKhoan: 50, DaGhiSo: true, CK: { TrangThai: 'KhongThay' } }, '2026-12-09')
assert.deepEqual(pt.map((s) => [s.loai, s.tang, s.giam, s.ma]), [['thu', 0, 150, 'PT-XYZ123'], ['ckhong', 50, 0, 'PT-XYZ123']])
assert.equal(suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09')[0].ngay, '2026-12-09')
assert.equal(suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09')[0].choChot, true)

// Sổ: đầu kỳ 1000; HD1 +300 (01/12); HD3 +150 −150 +150 (02/12); PT −150 +50 (03/12) → 1350; chờ chốt −80.
const sk = [
  ...suKienTuHoaDon({ id: 'a', Ngay: '2026-12-01', ma: 'HD1', TT: tt(0, 0, 300) }, true),
  ...pt,
  ...suKienTuHoaDon({ id: 'c', Ngay: '2026-12-02', ma: 'HD3', TT: tt(0, 150, 0), CK: { TrangThai: 'KhongThay' } }, true),
  ...suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09'),
]
const s = soCaiNo(1000, sk, 1350)
assert.deepEqual(s.dong.map((d) => d.du), [1300, 1450, 1300, 1450, 1300, 1350])
assert.deepEqual(s.dong.map((d) => d.loai), ['ban', 'ban', 'tthd', 'ckhong', 'thu', 'ckhong'])
assert.equal(s.duCuoi, 1350)
assert.equal(s.lech, 0)
assert.equal(s.choChot.length, 1)
assert.equal(s.tongCho, -80)
assert.equal(soCaiNo(1000, sk, 1550).lech, 200)
assert.equal(soCaiNo(0, [], null).lech, 0)
console.log('kiemTraSoNoKhach: OK')
