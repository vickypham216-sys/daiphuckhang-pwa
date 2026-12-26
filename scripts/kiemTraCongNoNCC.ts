import assert from 'node:assert/strict'
import { kiemTraTraNCC, tinhCongNoNCC } from '../src/lib/congNoNCC'

const ncc = [{ id: 'a', Ten: 'Lavie' }, { id: 'b', Ten: 'Aqua' }, { id: 'c', Ten: 'Chưa nhập' }]
const r = tinhCongNoNCC(ncc, [
  { NCCId: 'a', Ngay: '2026-12-01', TongTien: 1_000_000, TraTienMat: 300_000, Dong: [{ DonGia: 10 }] },
  { NCCId: 'a', Ngay: '2026-12-03', TongTien: 500_000, TraChuyenKhoan: 500_000, Dong: [{ DonGia: 10 }] },
  { NCCId: 'b', Ngay: '2026-12-02', TongTien: 0, Dong: [{ DonGia: null }] },
], [
  { NCCId: 'a', Ngay: '2026-12-05', TienMat: 0, ChuyenKhoan: 200_000 },
  { NCCId: 'b', Ngay: '2026-12-06', TienMat: 100_000, ChuyenKhoan: 0 },
], { a: 2_000_000 })
const a = r.find((x) => x.NCCId === 'a')!, b = r.find((x) => x.NCCId === 'b')!, c = r.find((x) => x.NCCId === 'c')!
assert.deepEqual(a, { NCCId: 'a', Ten: 'Lavie', DauKy: 2_000_000, TienHang: 1_500_000, TienVo: 0, TienMuon: 0, DaTra: 1_000_000, DaThu: 0, ConNo: 2_500_000, ThieuGia: 0, CuoiNgay: '2026-12-05' })
// Trả dư → âm; phiếu thiếu giá được đếm
assert.equal(b.ConNo, -100_000); assert.equal(b.ThieuGia, 1)
assert.equal(c.ConNo, 0)
assert.deepEqual(r.map((x) => x.NCCId), ['a', 'c', 'b'])

// Quy vỏ: thiếu 10 vỏ × 30k → nợ +300k; dư 4 vỏ → nợ −120k
const q = tinhCongNoNCC(ncc, [], [], { a: 1_000_000 }, [
  { NCCId: 'a', Ngay: '2026-12-31', TienVo: 300_000 }, { NCCId: 'b', Ngay: '2026-12-31', TienVo: -120_000 }])
assert.equal(q.find((x) => x.NCCId === 'a')!.ConNo, 1_300_000)
assert.equal(q.find((x) => x.NCCId === 'b')!.ConNo, -120_000)
assert.equal(q.find((x) => x.NCCId === 'b')!.CuoiNgay, '2026-12-31')

// NCC trả lại tiền: nợ −120k, NCC đưa lại 120k → về 0
const t = tinhCongNoNCC(ncc, [], [], {}, [{ NCCId: 'b', Ngay: '2026-12-31', TienVo: -120_000 }], [{ NCCId: 'b', Ngay: '2027-01-02', TienMat: 100_000, ChuyenKhoan: 20_000 }])
assert.equal(t.find((x) => x.NCCId === 'b')!.ConNo, 0)
assert.equal(t.find((x) => x.NCCId === 'b')!.DaThu, 120_000)

// Hàng mượn quy ra tiền cộng vào nợ; phiếu huỷ bỏ qua.
const mu = tinhCongNoNCC(ncc, [], [], {}, [], [], [{ NCCId: 'a', Ngay: '2026-12-31', Tien: 1_600_000 }, { NCCId: 'a', Ngay: '2026-12-31', Tien: 9, Huy: true }]).find((x) => x.NCCId === 'a')!
assert.deepEqual([mu.TienMuon, mu.ConNo], [1_600_000, 1_600_000])

const H = '2026-12-07'
assert.equal(kiemTraTraNCC({ Ngay: H, NCCId: '', TienMat: 1, ChuyenKhoan: 0 }, H), 'Chọn nhà cung cấp.')
assert.equal(kiemTraTraNCC({ Ngay: '2026-12-08', NCCId: 'a', TienMat: 1, ChuyenKhoan: 0 }, H), 'Ngày trả không hợp lệ (không ghi ngày tương lai).')
assert.equal(kiemTraTraNCC({ Ngay: H, NCCId: 'a', TienMat: 0, ChuyenKhoan: 0 }, H), 'Nhập số tiền trả (tiền mặt hoặc chuyển khoản).')
assert.equal(kiemTraTraNCC({ Ngay: H, NCCId: 'a', TienMat: -5, ChuyenKhoan: 10 }, H), 'Số tiền không hợp lệ.')
assert.equal(kiemTraTraNCC({ Ngay: H, NCCId: 'a', TienMat: 5, ChuyenKhoan: 10 }, H), null)
console.log('kiemTraCongNoNCC: OK')
