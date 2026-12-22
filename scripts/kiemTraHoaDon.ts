import assert from 'node:assert/strict'
import { khopThanhToan, maDH, maHD, maHoaDon, soSanh, thanhToanHD, thayDoiDon, theoNguoiLenDon, trangThaiHD, type DongHD } from '../src/lib/hoaDon'

assert.equal(maHD('abc123xyz'), 'HĐ-ABC123')
assert.equal(maDH('abc123xyz'), 'ĐH-ABC123')

const d = (sl: number, slDon: number, gia: number, giaDon: number): DongHD =>
  ({ SanPhamId: 'a', Ten: 'Bình', DonVi: 'Bình', SoLuongDon: slDon, SoLuong: sl, GiaDon: giaDon, DonGia: gia })

// Đúng đơn
let s = soSanh({ Dong: [d(10, 10, 66000, 66000)], TaiCho: false, KhongGiao: false })
assert.equal(s.lech, false); assert.equal(s.tienHang, 660000); assert.equal(s.tienDat, 660000)
// Giao thiếu
s = soSanh({ Dong: [d(8, 10, 66000, 66000)], TaiCho: false, KhongGiao: false })
assert.equal(s.lech, true); assert.equal(s.dong[0].lechSL, true); assert.equal(s.dong[0].lechGia, false)
// Giảm giá
s = soSanh({ Dong: [d(10, 10, 63000, 66000)], TaiCho: false, KhongGiao: false })
assert.equal(s.lech, true); assert.equal(s.dong[0].lechGia, true)
// Tại chỗ: không có số đặt → không tính lệch số
s = soSanh({ Dong: [d(3, 0, 66000, 66000)], TaiCho: true, KhongGiao: false })
assert.equal(s.lech, false); assert.equal(s.tienDat, null)
// Không giao được
s = soSanh({ Dong: [d(0, 10, 66000, 66000)], TaiCho: false, KhongGiao: true })
assert.equal(s.lech, true); assert.equal(s.dong[0].lechGia, false)

// Thanh toán: CK "Không thấy" chuyển sang nợ
assert.deepEqual(thanhToanHD({ TT: { TienMat: 100, ChuyenKhoan: 500, GhiNo: 60 }, TienCoc: 50, CK: { TrangThai: 'KhongThay' } }, 610),
  { canTra: 660, daTra: 100, ghiNo: 560 })
assert.deepEqual(thanhToanHD({ TT: { TienMat: 0, ChuyenKhoan: 660, GhiNo: 0 }, CK: { TrangThai: 'ChoXacNhan' } }, 660),
  { canTra: 660, daTra: 660, ghiNo: 0 })

const b = { SanPhamId: 'a', Ten: 'Bình', SoLuong: 10, DonGia: 66000 }
const t = { SanPhamId: 'b', Ten: 'Thùng', SoLuong: 2, DonGia: 80000 }
assert.deepEqual(thayDoiDon([b], [b]), [])
assert.deepEqual(thayDoiDon([b, t], [{ ...b, SoLuong: 12, DonGia: 70000 }]), ['Bình: số 10 → 12', 'Bình: giá 66.000 → 70.000', 'Bỏ Thùng × 2'])
assert.deepEqual(thayDoiDon([b], [b, t]), ['Thêm Thùng × 2'])

// Khách báo sai → lệch dù số và giá khớp
assert.equal(soSanh({ Dong: [d(10, 10, 66000, 66000)], TaiCho: false, KhongGiao: false, KhachBaoSai: true }).lech, true)

// Thống kê theo người lên đơn
const ten: Record<string, string> = { a: 'Lan', b: 'Lan', c: 'Hoa', e: 'Hoa', f: 'Hoa' }
assert.deepEqual(
  theoNguoiLenDon([
    { DonId: 'a', TaiCho: false, KhachBaoSai: true },
    { DonId: 'b', TaiCho: false },
    { DonId: 'c', TaiCho: false },
    { DonId: 'e', TaiCho: false },
    { DonId: 'f', TaiCho: false, KhachBaoSai: false },
    { DonId: null, TaiCho: true, KhachBaoSai: true },
    { DonId: 'z', TaiCho: false },
  ], (id) => ten[id]),
  [{ ten: 'Lan', soDon: 2, baoSai: 1 }, { ten: 'Hoa', soDon: 3, baoSai: 0 }, { ten: '(không rõ)', soDon: 1, baoSai: 0 }],
)

// Mã HĐ theo mã đơn, trạng thái, lọc thanh toán
assert.equal(maHoaDon('abcdefgh', 'DH000123'), 'HD000123')
assert.equal(maHoaDon('abcdefgh', null), 'HĐ-ABCDEF')
assert.equal(maHoaDon('abcdefgh', 'XYZ'), 'HĐ-ABCDEF')
assert.equal(trangThaiHD({ KhachBaoSai: true, KhongGiao: true, TaiCho: false }, true), 'baosai')
assert.equal(trangThaiHD({ KhongGiao: true, TaiCho: false }, true), 'khonggiao')
assert.equal(trangThaiHD({ KhongGiao: false, TaiCho: true }, true), 'lech')
assert.equal(trangThaiHD({ KhongGiao: false, TaiCho: true }, false), 'taicho')
assert.equal(trangThaiHD({ KhongGiao: false, TaiCho: false }, false), 'dung')
const tt1 = { TT: { TienMat: 0, ChuyenKhoan: 500, GhiNo: 0 }, CK: { TrangThai: 'ChoXacNhan' as const } }
assert.equal(khopThanhToan(tt1, 0, 'ckcho'), true)
assert.equal(khopThanhToan(tt1, 0, 'tienmat'), false)
assert.equal(khopThanhToan(tt1, 0, 'du'), true)
assert.equal(khopThanhToan(tt1, 10, 'conno'), true)
assert.equal(khopThanhToan({ ...tt1, CK: { TrangThai: 'KhongThay' } }, 500, 'ckkhongthay'), true)

// Sao chép hoá đơn → đơn mới
import { donTuHoaDon, soVoiHienTai } from '../src/lib/chepDon'
import type { HoaDon } from '../src/lib/hoaDon'
const hd = { Ngay: '2026-12-01', KhachHangId: 'k1', TenKhach: 'CŨ', DiaChi: 'cũ', KhongGiao: false, Dong: [d(8, 10, 63000, 66000), d(2, 2, 63000, 66000), { ...d(0, 5, 1, 1), SanPhamId: 'b' }] } as unknown as HoaDon
let c = donTuHoaDon(hd, 'HD000001', { Ten: 'MỚI', DiaChi: 'mới' })
assert.deepEqual(c.Dong.map((x) => [x.SanPhamId, x.SoLuong, x.DonGia]), [['a', 10, 63000]]) // gộp dòng trùng, bỏ dòng 0
assert.equal(c.TenKhach, 'MỚI'); assert.equal(c.DiaChi, 'mới'); assert.equal(c.MaDon, 'HD000001'); assert.equal(c.ChuyenId, null)
assert.equal(c.GhiChu, null); assert.equal(hd.Dong[0].SoLuong, 8)
c = donTuHoaDon({ ...hd, KhongGiao: true, KhachHangId: null, Dong: [d(0, 10, 66000, 66000)] } as HoaDon, 'HD2')
assert.equal(c.Dong[0].SoLuong, 10); assert.equal(c.KhachHangId, '')
assert.equal(soVoiHienTai(c.Dong, [{ id: 'a', GiaBan: 70000 }]).lechGia[0].giaMoi, 70000)
assert.equal(soVoiHienTai(c.Dong, [{ id: 'a', GiaBan: 66000 }]).lechGia.length, 0)
assert.equal(soVoiHienTai(c.Dong, []).ngung.length, 1)

console.log('kiemTraHoaDon: OK')
