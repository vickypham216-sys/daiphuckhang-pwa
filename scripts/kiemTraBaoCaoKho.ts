import assert from 'node:assert/strict'
import { bienDongTu, canVo, canVoChung, haoHut, xnt } from '../src/lib/baoCaoKho'
import { VO } from '../functions/src/vo'

// Cân vỏ
const c = canVo('b', { Day: 70, VoRong: 20 }, [{ Hang: { b: 9, t: 2 }, VoRong: { b: 15 } }, { Hang: { b: 1 } }],
  [{ NoVo: { b: 3 }, CocVo: { b: 2 } }, { NoVo: { b: -1 } }], [{ SanPhamId: 'b', SoVo: 10 }, { SanPhamId: 't', SoVo: 99 }])
assert.deepEqual(c, { khoDay: 70, khoRong: 20, xeDay: 10, xeRong: 15, khachNo: 3, khachCoc: 2, noNCC: 10, luuHanh: 40, cuaCongTy: 30 })

// Cân vỏ CHUNG: dữ liệu cũ theo sản phẩm (b, c) + dữ liệu mới (VO) gộp hết; t không có vỏ.
const cc = canVoChung(new Set(['b', 'c']),
  [{ id: 'b', Day: 70, VoRong: 20 }, { id: 'c', Day: 5, VoRong: 3 }, { id: 't', Day: 99 }, { id: VO, VoRong: 7 }],
  [{ Hang: { b: 9, c: 1, t: 2 }, VoRong: { b: 15, VO: 2 } }],
  [{ NoVo: { b: 3, c: -1 }, CocVo: { b: 2 } }, { NoVo: { VO: 4 } }],
  [{ SoVo: 10 }, { SoVo: 5 }])
assert.deepEqual(cc, { khoDay: 75, khoRong: 30, xeDay: 10, xeRong: 17, khachNo: 6, khachCoc: 2, noNCC: 15, luuHanh: 55, cuaCongTy: 40 })

// XNT — dựng lại đúng lịch sử:
// tồn 18/11: 50 đầy, 120 rỗng
// 19/11 nhập 100, trả NCC 90 vỏ → 150 / 30
// 20/11 xuất 25 → 125 / 30 ; xe về trả 15 đầy + 14 vỏ → 140 / 44
// 21/11 điều chỉnh 140→138 đầy, 44→45 rỗng
// 22/11 xuất 30 → 108 / 45 (hiện tại)
const bd = bienDongTu(
  [{ Ngay: '2026-11-19', Dong: [{ SanPhamId: 'b', SoLuong: 100, VoTra: 90 }] }],
  [{ Ngay: '2026-11-20', Dong: [{ SanPhamId: 'b', SoLuong: 25 }] }, { Ngay: '2026-11-22', Dong: [{ SanPhamId: 'b', SoLuong: 30 }] }],
  [{ Ngay: '2026-11-20', DeLai: false, Dem: { Day: { b: 15 }, VoRong: { b: 14 } } }, { Ngay: '2026-11-20', DeLai: true, Dem: { Day: { b: 99 }, VoRong: {} } }],
  [{ ngay: '2026-11-21', SanPhamId: 'b', Truoc: { Day: 140, VoRong: 44 }, Sau: { Day: 138, VoRong: 45 } }],
)
// Hàng đầy theo sản phẩm; vỏ rỗng gộp về VO.
const pick = (x: ReturnType<typeof xnt>, ks: string[]) => Object.fromEntries(ks.map((k) => [k, x[k as keyof typeof x]]))
const DAY = ['dauDay', 'nhap', 'xuat', 'traVe', 'dieuChinhDay', 'cuoiDay'], RONG = ['dauRong', 'voTraNCC', 'voVe', 'dieuChinhRong', 'cuoiRong']
assert.deepEqual(pick(xnt('b', { Day: 108 }, bd, '2026-11-19', '2026-11-20'), DAY), { dauDay: 50, nhap: 100, xuat: 25, traVe: 15, dieuChinhDay: 0, cuoiDay: 140 })
assert.deepEqual(pick(xnt(VO, { VoRong: 45 }, bd, '2026-11-19', '2026-11-20'), RONG), { dauRong: 120, voTraNCC: 90, voVe: 14, dieuChinhRong: 0, cuoiRong: 44 })
assert.deepEqual(pick(xnt('b', { Day: 108 }, bd, '2026-11-21', '2026-11-22'), DAY), { dauDay: 140, nhap: 0, xuat: 30, traVe: 0, dieuChinhDay: -2, cuoiDay: 108 })
assert.deepEqual(pick(xnt(VO, { VoRong: 45 }, bd, '2026-11-21', '2026-11-22'), RONG), { dauRong: 44, voTraNCC: 0, voVe: 0, dieuChinhRong: 1, cuoiRong: 45 })
assert.equal(xnt('b', { Day: 108 }, bd, '2026-11-19', '2026-11-22').cuoiRong, 0) // vỏ không còn theo sản phẩm
// Điều chỉnh vỏ chung (SanPhamId = VO) + vỏ của sản phẩm khác (dữ liệu cũ) đều vào VO.
const bd2 = bienDongTu([{ Ngay: '2026-12-07', Dong: [{ SanPhamId: 'b', SoLuong: 5, VoTra: 2 }, { SanPhamId: 'c', SoLuong: 1, VoTra: 3 }] }], [],
  [{ Ngay: '2026-12-07', DeLai: false, Dem: { Day: {}, VoRong: { b: 1, VO: 4 } } }],
  [{ ngay: '2026-12-07', SanPhamId: VO, Truoc: { Day: 0, VoRong: 10 }, Sau: { Day: 0, VoRong: 12 } }])
assert.deepEqual(pick(xnt(VO, { VoRong: 12 }, bd2, '2026-12-07', '2026-12-07'), RONG), { dauRong: 10, voTraNCC: 5, voVe: 5, dieuChinhRong: 2, cuoiRong: 12 })
assert.equal(xnt('b', { Day: 108 }, bd, '2026-11-01', '2026-11-18').cuoiDay, 50)
assert.equal(xnt('x', undefined, bd, '2026-11-01', '2026-11-30').cuoiDay, 0)

assert.deepEqual(haoHut([{ ChenhLech: { Day: { b: -1 }, VoRong: { b: -2 } } }, { ChenhLech: { Day: {}, VoRong: {} } }, { ChenhLech: { Day: { b: 1 }, VoRong: {} } }]),
  { day: { b: 0 }, voRong: { [VO]: -2 }, soChuyenLech: 2 })
console.log('kiemTraBaoCaoKho: OK')
// Vỏ khách trả ở văn phòng (từ 07/12/2026) vào kho; phiếu tài xế / không Ngay thì bỏ qua.
const bd3 = bienDongTu([], [], [], [], [
  { Ngay: '2026-12-07', Nguon: 'VanPhong', VoVaoKho: 6 }, { Ngay: '2026-12-07', Nguon: 'TaiXe', VoVaoKho: 9 }, { Nguon: 'VanPhong', VoVaoKho: 4 },
])
const x3 = xnt(VO, { VoRong: 16 }, bd3, '2026-12-07', '2026-12-07')
assert.equal(x3.voVanPhong, 6); assert.equal(x3.dauRong, 10); assert.equal(x3.cuoiRong, 16)
console.log('kiemTraBaoCaoKho (văn phòng): OK')
// Xuất huỷ: 3 bình đầy (giữ vỏ 1 → VoDoi +1 − 2 vỏ hỏng = −1).
const bd4 = bienDongTu([], [], [], [], [], [{ Ngay: '2026-12-07', Dong: [{ SanPhamId: 'b', SoLuong: 3 }], VoDoi: -1 }])
const x4 = xnt('b', { Day: 7 }, bd4, '2026-12-07', '2026-12-07'); assert.equal(x4.huy, 3); assert.equal(x4.dauDay, 10)
const v4 = xnt(VO, { VoRong: 9 }, bd4, '2026-12-07', '2026-12-07'); assert.equal(v4.voHuy, -1); assert.equal(v4.dauRong, 10)
console.log('kiemTraBaoCaoKho (huỷ): OK')
// Bán tại kho (22/12/2026): 4 bình, thu 3 vỏ — tồn đầu kỳ dựng ngược đúng.
const bd5 = bienDongTu([], [], [], [], [], [], [{ Ngay: '2026-12-22', Dong: [{ SanPhamId: 'b', SoLuong: 4 }], Vo: [{ VoThu: 3 }] }])
const x5 = xnt('b', { Day: 6 }, bd5, '2026-12-22', '2026-12-22'); assert.equal(x5.banKho, 4); assert.equal(x5.dauDay, 10)
const v5 = xnt(VO, { VoRong: 8 }, bd5, '2026-12-22', '2026-12-22'); assert.equal(v5.voBanKho, 3); assert.equal(v5.dauRong, 5)
console.log('kiemTraBaoCaoKho (bán tại kho): OK')
// Hàng mượn (26/12/2026): mượn 30, trả 10 (phiếu huỷ bỏ qua) — không lẫn vào hàng mua, không đụng vỏ.
const bd6 = bienDongTu([{ Ngay: '2026-12-26', Dong: [{ SanPhamId: 'b', SoLuong: 30, Muon: true }, { SanPhamId: 'c', SoLuong: 5, VoTra: 5 }] }], [], [], [], [], [], [],
  [{ Ngay: '2026-12-26', Dong: [{ SanPhamId: 'b', SoLuong: 10 }] }, { Ngay: '2026-12-26', Dong: [{ SanPhamId: 'b', SoLuong: 7 }], Huy: true }])
const x6 = xnt('b', { Day: 25 }, bd6, '2026-12-26', '2026-12-26'); assert.deepEqual([x6.nhap, x6.muon, x6.traMuon, x6.dauDay], [0, 30, 10, 5])
assert.equal(xnt(VO, { VoRong: 0 }, bd6, '2026-12-26', '2026-12-26').voTraNCC, 5)
console.log('kiemTraBaoCaoKho (hàng mượn): OK')
