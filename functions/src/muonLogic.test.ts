import assert from "node:assert/strict"
import { apMuon, docDongTra, tinhTraMuon, tongHang } from "./muonLogic"
import { docDongNhap, tinhNhap, tinhSuaNhap, tongTienNhap, type DongNhap } from "./khoLogic"

const dong = docDongNhap([
  { SanPhamId: "a", Ten: "A", CoVo: true, SoLuong: 100, DonGia: 40000, VoTra: 90 },
  { SanPhamId: "b", Ten: "B", CoVo: true, SoLuong: 30, DonGia: 50000, VoTra: 30, Muon: true },
]) as DongNhap[]
// Dòng mượn: máy chủ tự bỏ giá và vỏ trả.
assert.deepEqual([dong[1].DonGia, dong[1].VoTra, dong[1].Muon], [null, 0, true]); assert.equal("Muon" in dong[0], false)
assert.equal(tongTienNhap(dong), 4_000_000)
// Kho nhận cả hai; vỏ và nợ vỏ chỉ tính hàng mua.
assert.deepEqual(tinhNhap(dong, "n", { Day: { a: 5 }, Vo: 95, NoVo: { n: 0 } }), { Day: { a: 105, b: 30 }, Vo: 5, NoVo: { n: 10 } })
assert.deepEqual(apMuon({ n: {} }, [{ NCCId: "n", Dong: dong, dau: 1 }]), { n: { b: 30 } })
// Phiếu cũ ghi nhầm là mua → tick mượn: vỏ về kho, nợ vỏ giữ nguyên 0, sổ mượn +30.
const nham = [{ ...dong[1], Muon: undefined, DonGia: 50000, VoTra: 30 }] as DongNhap[], dung = [dong[1]]
assert.deepEqual(tinhSuaNhap({ NCCId: "n", Dong: nham }, { NCCId: "n", Dong: dung }, { Day: { b: 30 }, Vo: 0, NoVo: { n: 0 } }), { Day: { b: 30 }, Vo: 30, NoVo: { n: 0 } })
assert.deepEqual(apMuon({ n: {} }, [{ NCCId: "n", Dong: nham, dau: -1 }, { NCCId: "n", Dong: dung, dau: 1 }]), { n: { b: 30 } })
// Trả.
assert.deepEqual(tinhTraMuon({ b: 30 }, { b: 50 }, [{ SanPhamId: "b", Ten: "B", SoLuong: 10 }]), { Muon: { b: 20 }, Day: { b: 40 } })
assert.deepEqual((tinhTraMuon({ b: 30 }, { b: 30 }, [{ SanPhamId: "b", Ten: "B", SoLuong: 30 }]) as { Muon: object }).Muon, {})
assert.match(tinhTraMuon({ b: 5 }, { b: 50 }, [{ SanPhamId: "b", Ten: "B", SoLuong: 6 }]) as string, /chỉ đang mượn 5/)
assert.match(tinhTraMuon({ b: 30 }, { b: 4 }, [{ SanPhamId: "b", Ten: "B", SoLuong: 6 }]) as string, /kho chỉ còn 4/)
// Huỷ phiếu mượn đã trả bớt → chặn; đổi NCC chuyển sổ.
assert.match(apMuon({ n: { b: 20 } }, [{ NCCId: "n", Dong: dung, dau: -1 }]) as string, /đã trả lại NCC 10/)
assert.deepEqual(apMuon({ n: { b: 30 }, m: {} }, [{ NCCId: "n", Dong: dung, dau: -1 }, { NCCId: "m", Dong: dung, dau: 1 }]), { n: {}, m: { b: 30 } })
assert.deepEqual(docDongTra([{ SanPhamId: "b", Ten: "B", SoLuong: 2 }, { SanPhamId: "c", SoLuong: 0 }]), [{ SanPhamId: "b", Ten: "B", SoLuong: 2 }])
assert.match(docDongTra([{ SanPhamId: "b", SoLuong: 0 }]) as string, /Chưa nhập/); assert.match(docDongTra([{ SanPhamId: "b", SoLuong: -1 }]) as string, /nguyên/)
assert.equal(tongHang({ a: 2, b: 3 }), 5)
console.log("muonLogic OK")
