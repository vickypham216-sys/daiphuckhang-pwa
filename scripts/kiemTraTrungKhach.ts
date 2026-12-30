import assert from 'node:assert/strict'
import { soTrung, tenGon } from '../src/lib/trungKhach'
import { chuanBiNhap } from '../src/lib/nhapKhach'
import { chuDonHang, chuHoaDon } from '../src/lib/chuHoaDon'

const ds = [
  { id: '1', MaKH: 'KH1', Ten: 'ĐỨC DUY QUẢNG BIÊN' }, { id: '2', Ten: 'ĐẠI LÝ ĐẠI PHÚC' }, { id: '3', Ten: 'QUÁN CƠM TẤM 68' },
  { id: '4', Ten: 'TRƯỜNG MẦM NON HOA SEN' }, { id: '5', Ten: 'ĐỨC HIỀN CŨ', GopVao: '1' }, { id: '6', Ten: 'CHỊ HỒNG' }, { id: '7', Ten: 'THU TRANG' },
]
const tim = soTrung(ds)
const t = (s: string, bo?: string) => tim(s, bo).map((x) => x.k.id + (x.trung ? '!' : ''))
assert.deepEqual(t('Đức Huy Quảng Biên'), ['1'])
assert.deepEqual(t('duc duy  quang bien'), ['1!'])
assert.deepEqual(t('ĐỨC DUY QUẢNG BIÊN', '1'), []) // sửa chính khách đó
assert.deepEqual(t('Đức Duy'), ['1'])
assert.deepEqual(t('Đức Hiền cũ'), ['1!']) // khách đã gộp → khách được giữ
assert.deepEqual(t('Công ty TNHH Đại Phúc'), ['2'])
assert.deepEqual(t('Chị Thu Trang'), ['7'])
assert.deepEqual(t('Quán cơm tấm 69'), [])
assert.deepEqual(t('Trường mầm non Hoa Mai'), [])
assert.deepEqual(t('Anh Hồng'), [])
assert.deepEqual(t('Đ'), [])
assert.equal(tenGon('Tạp hoá Bé'), 'tap hoa be') // còn quá ngắn → giữ tên đủ
// Nhập Excel: dòng gần giống được đánh dấu, dòng trùng hẳn vẫn là "đã có".
const n = chuanBiNhap([['Tên'], ['Đức Huy Quảng Biên'], ['Đức Duy Quảng Biên'], ['Khách Lạ Hoắc']], 0, { ten: 0 }, ds, { diaChi: 'x', nhom: '' })
assert.deepEqual(n.map((x) => [x.tt, x.giongVoi ?? null]), [['moi', 'KH1 ĐỨC DUY QUẢNG BIÊN'], ['daCo', null], ['moi', null]])

// Chữ để dán Zalo.
const dong = [{ SanPhamId: 'a', Ten: 'Lavie 19L', DonVi: 'Bình', CoVo: true, SoLuong: 10, DonGia: 54000 }]
const don = chuDonHang({ MaDon: 'DH1', TenKhach: 'THU TRANG', DiaChi: '1 Lê Lợi', NgayGiao: '2026-12-31', Dong: dong, GhiChu: 'gọi trước' })
assert.match(don, /Đơn đặt hàng DH1/); assert.match(don, /Lavie 19L: 10 bình x 54\.000 = 540\.000đ/); assert.match(don, /Khách cần trả: 540\.000đ/); assert.match(don, /gọi trước/)
const hd = chuHoaDon({ Ngay: '2026-12-31', TenKhach: 'THU TRANG', Dong: dong.map((d) => ({ ...d, GiaDon: 54000, SoLuongDon: 10 })), Vo: [{ SanPhamId: 'a', VoThu: 8, NoVo: 2, CocVo: 0, GiaCocVo: 0 }],
  TienHang: 540000, TienCoc: 0, PhaiThu: 540000, TT: { TienMat: 0, ChuyenKhoan: 200000, GhiNo: 340000 } } as never, 'HD1')
assert.match(hd, /Hoá đơn HD1/); assert.match(hd, /Chuyển khoản: 200\.000đ/); assert.match(hd, /Còn nợ: 340\.000đ/); assert.match(hd, /Vỏ: thu 8, nợ 2/)
console.log('kiemTraTrungKhach OK')
