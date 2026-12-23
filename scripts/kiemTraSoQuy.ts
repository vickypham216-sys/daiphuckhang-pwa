import assert from 'node:assert/strict'
import { dungSoQuy, ngayCuaMs, soDuHienTai, soQuyTheoKy, tinhKiemQuy, type NguonSoQuy } from '../src/lib/soQuy'

const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) })
const n: NguonSoQuy = {
  chuyen: [
    // Nộp 23h VN ngày 05 (16h UTC) → ngày 05
    { id: 'c1', BienSo: '51C', SoChuyen: 1, Ngay: '2026-12-05', NopTien: { TrangThai: 'DaNop', SoNhan: 900, Luc: ts('2026-12-05T16:00:00Z'), TenNguoi: 'KT' } },
    // Chuyến ngày 05, nộp sáng ngày 06 → vào quỹ ngày 06
    { id: 'c2', BienSo: '51D', SoChuyen: 2, Ngay: '2026-12-05', NopTien: { TrangThai: 'DaNop', SoNhan: 500, Luc: ts('2026-12-06T01:00:00Z') } },
    { id: 'c3', NopTien: { TrangThai: 'ChoNop', SoNhan: 999 } },
  ],
  giao: [
    { id: 'g1', Ngay: '2026-12-05', TenKhach: 'A', TT: { ChuyenKhoan: 300 }, CK: { TrangThai: 'DaXacNhan' } },
    { id: 'g2', Ngay: '2026-12-05', TenKhach: 'B', TT: { ChuyenKhoan: 777 }, CK: { TrangThai: 'ChoXacNhan' } },
    { id: 'g3', Ngay: '2026-12-05', TenKhach: 'C', TT: { ChuyenKhoan: 888 }, CK: { TrangThai: 'KhongThay' } },
  ],
  thu: [
    // Tài xế thu nợ: tiền mặt KHÔNG vào (đi qua NopTien); CK đã xác nhận vào.
    { id: 't1', Ngay: '2026-12-06', Nguon: 'TaiXe', TenKhach: 'D', TienMat: 400, ChuyenKhoan: 100, CK: { TrangThai: 'DaXacNhan' } },
    // Văn phòng: tiền mặt vào, hoàn cọc ra.
    { id: 't2', Ngay: '2026-12-06', Nguon: 'VanPhong', TenKhach: 'E', TienMat: 200, ChuyenKhoan: 0, TienHoanCoc: 50, CK: null },
    // Phiếu văn phòng cũ không có Ngay → lấy theo TaoLuc
    { id: 't3', Nguon: 'VanPhong', TenKhach: 'F', TienMat: 10, TaoLuc: ts('2026-12-04T03:00:00Z') },
  ],
  chiPhi: [
    { id: 'p1', Ngay: '2026-12-06', Nhom: 'Xang', SoTien: 120, BienSo: '51C' },
    { id: 'p2', Ngay: '2026-12-06', Nhom: 'Khac', SoTien: 30, HinhThuc: 'ChuyenKhoan', GhiChu: 'phí NH' },
  ],
  kiem: [{ id: 'k1', Ngay: '2026-12-06', ChenhLechTienMat: -20, ChenhLechChuyenKhoan: 0 }],
  tenNhom: (m) => ({ Xang: 'Xăng', Khac: 'Khác' } as Record<string, string>)[m] ?? m,
}
assert.equal(ngayCuaMs(Date.parse('2026-12-05T17:30:00Z')), '2026-12-06')
const d = dungSoQuy(n)
const tom = d.map((x) => `${x.Ma}:${x.Quy === 'TienMat' ? 'TM' : 'CK'}:${x.SoTien}@${x.Ngay}`).sort()
assert.deepEqual(tom, [
  'c1:TM:900@2026-12-05', 'c2:TM:500@2026-12-06', 'g1:CK:300@2026-12-05',
  'k1:TM:-20@2026-12-06', 'p1:TM:-120@2026-12-06', 'p2:CK:-30@2026-12-06',
  't1:CK:100@2026-12-06', 't2:TM:-50@2026-12-06', 't2:TM:200@2026-12-06', 't3:TM:10@2026-12-04',
])
const bu = { id: 'b1', Ngay: '2026-12-07', HoTen: 'Khôi', SoTien: 60 }
assert.deepEqual(dungSoQuy({ ...n, nopBu: [bu, { ...bu, id: 'b2', Huy: true }] }).filter((x) => x.Loai === 'NopBu').map((x) => [x.Ma, x.Quy, x.SoTien, x.Ngay]), [['b1', 'TienMat', 60, '2026-12-07']])
assert.equal(d.find((x) => x.Ma === 'p1')!.DienGiai, 'Xăng · 51C')

// Đầu kỳ từ 05/12: TM 1000, CK 2000. Phiếu t3 (04/12) trước mốc → không tính.
const dk = { TienMat: 1000, ChuyenKhoan: 2000, TuNgay: '2026-12-05' }
assert.deepEqual(soDuHienTai(d, dk), { TienMat: 1000 + 900 + 500 + 200 - 50 - 120 - 20, ChuyenKhoan: 2000 + 300 + 100 - 30 })
// Kỳ 06/12 tiền mặt: đầu kỳ = 1000 + 900 (ngày 05)
const k = soQuyTheoKy(d, dk, 'TienMat', '2026-12-06', '2026-12-06')
assert.equal(k.dauKy, 1900); assert.equal(k.thu, 700); assert.equal(k.chi, 190); assert.equal(k.cuoiKy, 2410)
assert.equal(k.dong[0].TonSau, 2410)
assert.equal(k.dong.length, 5)
// Kỳ xem bắt đầu TRƯỚC mốc: tính từ mốc, đầu kỳ = số đã khai
const ca = soQuyTheoKy(d, dk, 'tatca', '2026-12-01', '2026-12-31')
assert.equal(ca.dauKy, 3000); assert.equal(ca.cuoiKy, 3000 + 2000 - 220)
assert.equal(ca.dong[ca.dong.length - 1].Ngay, '2026-12-05')

// Kiểm quỹ: bỏ trống CK = không kiểm CK
assert.deepEqual(tinhKiemQuy({ TienMat: 2400, ChuyenKhoan: null }, { TienMat: 2410, ChuyenKhoan: 2370 }),
  { DemTienMat: 2400, DemChuyenKhoan: 2370, TheoSoTienMat: 2410, TheoSoChuyenKhoan: 2370, ChenhLechTienMat: -10, ChenhLechChuyenKhoan: 0 })
// Trả NCC: lúc nhập (TM + CK) và trả sau
const ncc = dungSoQuy({ ...n, chuyen: [], giao: [], thu: [], chiPhi: [], kiem: [],
  nhap: [{ id: 'n1', Ngay: '2026-12-06', TenNCC: 'Lavie', TraTienMat: 700, TraChuyenKhoan: 0 }, { id: 'n2', Ngay: '2026-12-06', TenNCC: 'Aqua' }],
  traNCC: [{ id: 'r1', Ngay: '2026-12-07', TenNCC: 'Lavie', TienMat: 0, ChuyenKhoan: 400, GhiChu: 'trả nợ T11' }] })
assert.deepEqual(ncc.map((x) => `${x.Ma}:${x.Quy}:${x.SoTien}:${x.DienGiai}`), ['n1:TienMat:-700:Lavie — trả lúc nhập hàng', 'r1:ChuyenKhoan:-400:Lavie · trả nợ T11'])
// NCC trả lại tiền → THU
const thuN = dungSoQuy({ ...n, chuyen: [], giao: [], thu: [], chiPhi: [], kiem: [],
  thuNCC: [{ id: 't1', Ngay: '2026-12-08', TenNCC: 'Lavie', TienMat: 120, ChuyenKhoan: 0, GhiChu: 'trả dư vỏ' }] })
assert.deepEqual(thuN.map((x) => `${x.Ma}:${x.Loai}:${x.Quy}:${x.SoTien}`), ['t1:ThuNCC:TienMat:120'])
console.log('kiemTraSoQuy: OK')
