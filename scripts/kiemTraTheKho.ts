import assert from 'node:assert/strict'
import { lapTheKho, type NguonThe } from '../src/lib/theKho'

const s = (SoLuong: number, SanPhamId = 'b') => ({ SanPhamId, SoLuong })
const rong: NguonThe = { nhap: [], nhapSua: [], xuat: [], giao: [], giaoSua: [], doiSoat: [], dieuChinh: [], huy: [] }
const bang = { km: 'b' }
const xe = { BienSo: '60C', SoChuyen: 1 }
const lap = (kho: number, tx: number, n: Partial<NguonThe>, tu?: number) => lapTheKho('b', bang, { kho, xe: tx }, { ...rong, ...n }, tu)
const gon = (r: ReturnType<typeof lap>) => r.dong.map((d) => [d.viec, d.kho, d.conKho, d.xe, d.conXe])

// Đặt tồn 351 → xe xuất 18 (15 + 3 KM) → giao 3. Kho 333, trên xe 15.
const a = lap(333, 15, {
  dieuChinh: [{ luc: 1, SanPhamId: 'b', Truoc: { Day: 340 }, Sau: { Day: 351 } }, { luc: 1, SanPhamId: 'x', Truoc: { Day: 0 }, Sau: { Day: 9 } }],
  xuat: [{ id: 'c', luc: 2, Dong: [s(15), s(3, 'km'), s(9, 'x')], ...xe }], giao: [{ id: 'g', luc: 3, Dong: [s(3, 'km')], ...xe }],
})
assert.deepEqual(gon(a), [['Giao khách', 0, 333, -3, 15], ['Xuất kho lên xe', -18, 333, 18, 18], ['Đặt lại tồn kho', 11, 351, 0, 0]])
assert.deepEqual([a.dauKho, a.dauXe, a.dong.filter((d) => d.canh).length], [340, 0, 0])

// Đơn sửa tăng sau khi xe đi: xuất 10, giao 13, chốt máy bù 3 (phiếu xuất bị sửa thành 13).
const b = lap(87, 0, { xuat: [{ id: 'c', luc: 1, Dong: [s(13)], ...xe }], giao: [{ id: 'g', luc: 2, Dong: [s(13)], ...xe }],
  doiSoat: [{ id: 'c', luc: 3, DeLai: true, PhaiCo: { Day: { b: 0 } }, Dem: null, ChinhXuatTuDong: { b: 3 }, ...xe }] })
assert.deepEqual(gon(b), [['Chỉnh số lên xe khi chốt chuyến', -3, 87, 3, 0], ['Giao khách', 0, 90, -13, -3], ['Xuất kho lên xe', -10, 90, 10, 10]])
assert.match(b.dong[0].canh!, /nhiều hơn số đã xuất 3/)

// Sửa hoá đơn: chưa chốt → số trên xe đổi; đã chốt không trả kho → cảnh báo; đã chốt trả kho; huỷ sau chốt.
const p = (n: number) => ({ Dong: [s(n)], TenKhach: 'A', ...xe })
const sua = (luc: number, tr: number, sa: number, them: object = {}) => ({ PhieuId: 'g', luc, lucTao: 2, Loai: 'Sua' as const, DaChot: true, Truoc: p(tr), Sau: { Dong: [s(sa)] }, ...them })
const c = lap(3, 1, { giao: [{ id: 'g', luc: 2, ...p(4) }], giaoSua: [sua(5, 7, 4, { TraVeKho: true }), sua(4, 9, 7), sua(3, 10, 9, { DaChot: false })] })
assert.deepEqual(gon(c), [['Sửa hoá đơn', 3, 3, 0, 1], ['Sửa hoá đơn', 0, 0, 0, 1], ['Sửa hoá đơn', 0, 0, 1, 1], ['Giao khách', 0, 0, -10, 0]])
assert.deepEqual(c.dong.map((d) => !!d.canh), [false, true, false, false])

// Huỷ chưa chốt rồi giao lại cùng mã phiếu.
const h = lap(0, 0, { giao: [{ id: 'g', luc: 5, ...p(6) }], giaoSua: [{ PhieuId: 'g', luc: 4, lucTao: 2, Loai: 'Huy', DaChot: false, Truoc: p(5), Sau: null }] })
assert.deepEqual(gon(h).map((x) => [x[0], x[3]]), [['Giao khách', -6], ['Huỷ hoá đơn', 5], ['Giao khách', -5]])
// Bán tại kho, sửa rồi huỷ: kho về đúng như cũ.
const q = { ...p(5), TaiKho: true }
const k = lap(100, 0, { giaoSua: [{ PhieuId: 'g', luc: 3, lucTao: 1, Loai: 'Sua', DaChot: true, Truoc: q, Sau: { Dong: [s(8)] } }, { PhieuId: 'g', luc: 4, lucTao: 1, Loai: 'Huy', DaChot: true, Truoc: { ...q, Dong: [s(8)] }, Sau: null, TraKho: { b: 8 } }] })
assert.deepEqual(gon(k).map((x) => x[1]), [8, -3, -5]); assert.equal(k.dauKho, 100)

// Phiếu nhập sửa 50 → 40, một phiếu khác đã huỷ.
const m = lap(40, 0, { nhap: [{ id: 'n', luc: 1, Dong: [s(40)] }], nhapSua: [{ PhieuId: 'n', luc: 2, lucTao: 1, Truoc: { Dong: [s(50)] }, Sau: { Dong: [s(40)] } }, { PhieuId: 'm', luc: 4, lucTao: 3, Truoc: { Dong: [s(7)] }, Sau: null }] })
assert.deepEqual(gon(m).map((x) => [x[0], x[1]]), [['Huỷ phiếu nhập', -7], ['Nhập hàng', 7], ['Sửa phiếu nhập', -10], ['Nhập hàng', 50]]); assert.equal(m.dauKho, 0)

// Xe trả hàng về kho, đếm thiếu 1; nhận hàng từ xe; huỷ phiếu xuất; dỡ hàng khi chuyến sau đã chạy.
const d = lap(100, 0, { doiSoat: [{ id: 'c', luc: 2, DeLai: false, PhaiCo: { Day: { b: 5 } }, Dem: { Day: { b: 4 } }, ...xe }, { id: 'e', luc: 5, DeLai: true, HangChuyenSang: {}, PhaiCo: { Day: { b: 9 } }, DoVeKho: { Day: { b: 2 } }, ...xe }],
  dieuChinh: [{ luc: 3, SanPhamId: 'b', Truoc: { Day: 88 }, Sau: { Day: 98 }, XeId: 'x' }], xuat: [{ id: 'f', luc: 1, lucHuy: 4, Dong: [s(6)], ...xe }] })
assert.deepEqual(gon(d).map((x) => [x[0], x[1], x[3]]), [['Dỡ hàng từ xe về kho', 2, -2], ['Huỷ phiếu xuất', 6, -6], ['Nhận hàng từ xe về kho', 10, -10], ['Xe trả hàng về kho', 4, -5], ['Xuất kho lên xe', -6, 6]])
// Sổ lúc đặt tồn ghi 98 nhưng cộng theo chứng từ ra 92 → báo sót chứng từ.
assert.match(d.dong[2].canh!, /98.*92/)
// Lọc theo thời gian: số đầu kỳ = số ngay trước dòng cũ nhất còn hiện.
assert.deepEqual([lap(333, 15, { xuat: [{ id: 'c', luc: 2, Dong: [s(18)], ...xe }], huy: [{ luc: 1, Dong: [s(1)] }] }, 2)].map((x) => [x.dong.length, x.dauKho, x.dauXe]), [[1, 351, -3]])
// Hàng mượn: mượn vào, trả ra, huỷ phiếu trả.
const mu = lap(30, 0, { nhap: [{ id: 'n', luc: 1, Dong: [{ ...s(30), Muon: true }] }], traMuon: [{ luc: 2, lucHuy: 3, Dong: [s(10)] }] })
assert.deepEqual(gon(mu).map((x) => [x[0], x[1]]), [['Huỷ phiếu trả hàng mượn', 10], ['Trả hàng mượn NCC', -10], ['Mượn hàng NCC', 30]]); assert.equal(mu.dauKho, 0)
console.log('kiemTraTheKho: OK')
