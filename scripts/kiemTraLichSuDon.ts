import assert from 'node:assert/strict'
import { cauThayDoi, docHang, mucTuBanSua } from '../src/lib/lichSuDon'
import { giaTriChu, soSanh } from '../functions/src/nhatKyLogic'

const h = (Ten: string, SoLuong: number, DonGia: number) => ({ SanPhamId: Ten, Ten, SoLuong, DonGia, DonVi: 'Bình' })
const dong = (a: object[], b: object[]) => cauThayDoi({ Truong: 'Dong', Cu: giaTriChu(a), Moi: giaTriChu(b) })
assert.deepEqual(dong([h('Lavie 19L', 11, 60000), h('Viva', 2, 50000)], [h('Lavie 19L', 10, 62000), h('KM (Lavie)', 1, 0)]),
  ['Lavie 19L: số 11 → 10', 'Lavie 19L: giá 60.000 → 62.000', 'Thêm KM (Lavie) × 1', 'Bỏ Viva × 2'])
// Danh sách quá dài bị cắt "…" → không đoán, đưa nguyên chữ.
const dai = Array.from({ length: 30 }, (_, i) => h(`Sản phẩm tên dài số ${i}`, i + 1, 1000))
assert.equal(docHang(giaTriChu(dai)), null)
assert.equal(dong(dai, [h('A', 1, 1)]).length, 2)
assert.deepEqual(cauThayDoi({ Truong: 'NgayGiao', Cu: '2026-12-21', Moi: '2026-12-22' }), ['Ngày giao: 21/12/2026 → 22/12/2026'])
assert.deepEqual(cauThayDoi({ Truong: 'GhiChu', Cu: '', Moi: 'giao sớm' }), ['Ghi chú đơn: giao sớm'])
assert.deepEqual(cauThayDoi({ Truong: 'NgayTao', Cu: '', Moi: '2026-12-22' }), [])
assert.deepEqual(cauThayDoi({ Truong: 'KhachHangId', Cu: 'a', Moi: 'b' }), [])
assert.deepEqual(cauThayDoi({ Truong: 'DiemGiao', Cu: '', Moi: giaTriChu([{ Ten: 'Mai', DiaChi: 'Ấp 1', Hang: '2 bình', SoDienThoai: null }]) }), ['Điểm giao hộ: Mai, Ấp 1, 2 bình'])
assert.deepEqual(cauThayDoi({ Truong: 'XeDuKien', Cu: giaTriChu({ XeId: 'x', BienSo: '60C' }), Moi: '' }), ['Xe dự kiến: bỏ "60C"'])
// TT cùng số, khác thứ tự khoá → không phải thay đổi.
assert.deepEqual(cauThayDoi({ Truong: 'TT', Cu: '{"TienMat":5,"GhiNo":0}', Moi: '{"GhiNo":0,"TienMat":5}' }), [])
const vo = (VoThu: number) => [{ SanPhamId: 'VO', Ten: 'Vỏ', VoThu, NoVo: 0, CocVo: 0 }, { SanPhamId: 'b', Ten: 'B', VoThu: 1, NoVo: 0, CocVo: 0 }]
const m = mucTuBanSua({ id: 's', PhieuId: 'p', Loai: 'Sua', DaChot: true, LyDo: 'đếm lại', TenNguoi: 'Khanh',
  Truoc: { Dong: [h('A', 5, 1000)], TT: { TienMat: 5000, ChuyenKhoan: 0, GhiNo: 0 }, Vo: vo(5) } as never,
  Sau: { Dong: [h('A', 4, 1000)], TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 4000 }, Vo: vo(4) } as never })
assert.deepEqual(m.cau, ['A: số 5 → 4', 'Tiền mặt: 5.000 → 0', 'Ghi nợ: 0 → 4.000', 'Vỏ thu về: 6 → 5'])
assert.deepEqual(soSanh({ Dong: [h('A', 1, 1)] }, { Dong: [h('A', 1, 1)] }), [])
console.log('kiemTraLichSuDon: OK')
