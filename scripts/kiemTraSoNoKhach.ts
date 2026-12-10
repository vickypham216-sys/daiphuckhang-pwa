import assert from 'node:assert/strict'
import { soCaiNo, suKienTuHoaDon, suKienTuPhieuThu } from '../src/lib/soNoKhach'

const tt = (TienMat: number, ChuyenKhoan: number, GhiNo: number) => ({ TienMat, ChuyenKhoan, GhiNo })
// Hoá đơn ghi nợ: chuyến chốt → vào sổ; chưa chốt → chờ.
assert.deepEqual(suKienTuHoaDon({ id: 'a', Ngay: '2026-12-01', ma: 'HD1', TT: tt(0, 0, 300) }, true).map((s) => [s.loai, s.tang, s.choChot]), [['ghino', 300, false]])
assert.equal(suKienTuHoaDon({ id: 'a', Ngay: '2026-12-01', ma: 'HD1', TT: tt(0, 0, 300) }, false)[0].choChot, true)
// Trả đủ → không có sự kiện nợ.
assert.equal(suKienTuHoaDon({ id: 'b', Ngay: '2026-12-01', ma: 'HD2', TT: tt(200, 100, 0) }, true).length, 0)
// CK không thấy → nợ tăng, vào ngay.
assert.deepEqual(suKienTuHoaDon({ id: 'c', Ngay: '2026-12-02', ma: 'HD3', TT: tt(0, 150, 0), CK: { TrangThai: 'KhongThay' } }, false).map((s) => [s.loai, s.tang, s.choChot]), [['ckhong', 150, false]])
// Phiếu thu: trừ TM + CK; tài xế chưa chốt → chờ; CK không thấy → cộng lại.
const pt = suKienTuPhieuThu({ id: 'xyz123abc', Ngay: '2026-12-03', TienMat: 100, ChuyenKhoan: 50, DaGhiSo: true, CK: { TrangThai: 'KhongThay' } }, '2026-12-09')
assert.deepEqual(pt.map((s) => [s.loai, s.tang, s.giam, s.ma]), [['thu', 0, 150, 'PT-XYZ123'], ['ckhong', 50, 0, 'PT-XYZ123']])
assert.equal(suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09')[0].ngay, '2026-12-09')
assert.equal(suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09')[0].choChot, true)

// Sổ: đầu kỳ 1000; +300 (01/12) −150 +50 (03/12) +150 (02/12) → dư 1350; chờ chốt −80.
const sk = [
  ...suKienTuHoaDon({ id: 'a', Ngay: '2026-12-01', ma: 'HD1', TT: tt(0, 0, 300) }, true),
  ...pt,
  ...suKienTuHoaDon({ id: 'c', Ngay: '2026-12-02', ma: 'HD3', TT: tt(0, 150, 0), CK: { TrangThai: 'KhongThay' } }, true),
  ...suKienTuPhieuThu({ id: 'p2', TienMat: 80, ChuyenKhoan: 0, DaGhiSo: false }, '2026-12-09'),
]
const s = soCaiNo(1000, sk, 1350)
assert.deepEqual(s.dong.map((d) => d.du), [1300, 1450, 1300, 1350])
assert.deepEqual(s.dong.map((d) => d.ngay), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-03'])
assert.equal(s.duCuoi, 1350)
assert.equal(s.lech, 0)
assert.equal(s.choChot.length, 1)
assert.equal(s.tongCho, -80)
// Máy chủ nhiều hơn (vd đền vỏ khi tất toán 200) → lộ ra ở lech.
assert.equal(soCaiNo(1000, sk, 1550).lech, 200)
assert.equal(soCaiNo(0, [], null).lech, 0)
console.log('kiemTraSoNoKhach: OK')
