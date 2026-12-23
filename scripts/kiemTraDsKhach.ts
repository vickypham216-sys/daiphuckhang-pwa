import assert from 'node:assert/strict'
import { noCuaPhieu, sinhNhatSap, tongBanTheoKhach, tinhTrangNo, trongKhoang, tuoiNoTheoKhach } from '../src/lib/dsKhach'

const tt = (GhiNo: number, ChuyenKhoan = 0) => ({ TienMat: 0, ChuyenKhoan, GhiNo })
const pg = [
  { KhachHangId: 'a', Ngay: '2026-12-01', TienHang: 100, TT: tt(100), ChuyenId: 'c1' },
  { KhachHangId: 'a', Ngay: '2026-12-05', TienHang: 200, TT: tt(200), ChuyenId: 'c2' },
  { KhachHangId: 'a', Ngay: '2026-12-10', TienHang: 300, TT: tt(300), ChuyenId: 'c3' },
  { KhachHangId: 'a', Ngay: '2026-12-15', TienHang: 50, TT: tt(50), ChuyenId: 'dang' }, // chuyến chưa chốt
  { KhachHangId: 'b', Ngay: '2026-12-12', TienHang: 70, TT: tt(0, 70), CK: { TrangThai: 'KhongThay' }, ChuyenId: 'c3' },
  { KhachHangId: 'b', Ngay: '2026-12-13', KhongGiao: true, TT: tt(0) },
  { KhachHangId: null, Ngay: '2026-12-13', TienHang: 9 },
]
const tb = tongBanTheoKhach(pg)
assert.deepEqual(tb.get('a'), { tongBan: 650, soLan: 4, lanCuoi: '2026-12-15' })
assert.deepEqual(tb.get('b'), { tongBan: 70, soLan: 1, lanCuoi: '2026-12-12' })
assert.equal(noCuaPhieu(pg[4]), 70)

const no = new Map([['a', 400], ['b', 70], ['c', 0], ['d', 500]])
const tn = tuoiNoTheoKhach(no, pg, new Set(['dang']), '2026-12-15')
// a nợ 400: 300 (10/12) chưa đủ → thêm 200 (05/12) → nợ từ 05/12 = 10 ngày.
assert.deepEqual(tn.get('a'), { tuNgay: '2026-12-05', soNgay: 10, dauKy: false })
assert.deepEqual(tn.get('b'), { tuNgay: '2026-12-12', soNgay: 3, dauKy: false })
assert.equal(tn.has('c'), false)
assert.deepEqual(tn.get('d'), { tuNgay: '2026-11-01', soNgay: 44, dauKy: true }) // chỉ có nợ đầu kỳ → coi như từ 01/11/2026
assert.deepEqual(tuoiNoTheoKhach(new Map([['a', 9999]]), pg, new Set(), '2026-12-15').get('a'), { tuNgay: '2026-11-01', soNgay: 44, dauKy: true })
assert.equal(tuoiNoTheoKhach(new Map([['a', 9999]]), [{ ...pg[0], Ngay: '2026-10-20' }], new Set(), '2026-12-15').get('a')?.tuNgay, '2026-10-20') // hoá đơn còn cũ hơn thì giữ

// Tick trả đơn MỚI, bỏ đơn cũ: ngày nợ phải tính từ đơn cũ còn lại (23/12/2026).
const pgId = pg.slice(0, 3).map((p, i) => ({ ...p, id: 'h' + i }))
const thu = (SoTien: number, them = {}) => [{ TienMat: SoTien, ChuyenKhoan: 0, DaGhiSo: true, PhanBo: [{ HoaDonId: 'h2', SoTien }], ...them }]
const tuNgay = (no: number, t: ReturnType<typeof thu>) => tuoiNoTheoKhach(new Map([['a', no]]), pgId, new Set(), '2026-12-15', t).get('a')?.tuNgay
assert.equal(tuNgay(300, thu(300)), '2026-12-01')
assert.equal(tuNgay(300, []), '2026-12-10') // không chọn đơn → trả cũ trước như cũ
assert.equal(tuNgay(500, thu(100)), '2026-12-01') // trả một phần đơn mới
assert.equal(tuNgay(300, thu(300, { DaGhiSo: false })), '2026-12-10') // tài xế thu, chưa chốt
assert.equal(tuNgay(300, thu(300, { TienMat: 0, ChuyenKhoan: 300, CK: { TrangThai: 'KhongThay' } })), '2026-12-10')

assert.deepEqual(tinhTrangNo(tn.get('a'), 10), { chu: '10 ngày', qua: false }) // đúng hạn chưa phải quá
assert.deepEqual(tinhTrangNo(tn.get('a'), 9), { chu: '10 ngày · quá hạn', qua: true })
assert.deepEqual(tinhTrangNo(tn.get('d'), 30), { chu: '44 ngày · quá hạn', qua: true })
assert.deepEqual(tinhTrangNo(tn.get('d'), 45), { chu: '44 ngày', qua: false })
assert.equal(tinhTrangNo({ tuNgay: '2026-12-15', soNgay: 0, dauKy: false }, 30).chu, 'nợ hôm nay')

assert.equal(trongKhoang(5, null, null), true)
assert.equal(trongKhoang(5, 6, null), false)
assert.equal(trongKhoang(undefined, null, 0), true)
assert.equal(sinhNhatSap('1990-12-20', '2026-12-15', 7), true)
assert.equal(sinhNhatSap('1990-12-22', '2026-12-15', 7), false)
assert.equal(sinhNhatSap('1990-01-02', '2026-12-30', 7), true) // qua năm mới
assert.equal(sinhNhatSap('1990-12-14', '2026-12-15', 7), false)
assert.equal(sinhNhatSap(null, '2026-12-15', 7), false)
console.log('kiemTraDsKhach: OK')
