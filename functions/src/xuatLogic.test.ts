import assert from "node:assert/strict"
import { apChinhXuat, chuyenNenTuHuy, congLenXe, docDongXuat, tinhXuat, tinhXuatTuDong, tongTheoSanPham, themVaoXuat, thieuHangDu } from "./xuatLogic"

assert.deepEqual(docDongXuat([{ SanPhamId: "b", SoLuong: 30 }, { SanPhamId: "t", SoLuong: 0 }]), [{ SanPhamId: "b", SoLuong: 30 }])
assert.match(docDongXuat([{ SanPhamId: "b", SoLuong: 0 }]) as string, /chưa có hàng/)
assert.match(docDongXuat([{ SanPhamId: "b", SoLuong: -1 }]) as string, /không âm/)
assert.match(docDongXuat([{ SanPhamId: "b", SoLuong: 2.5 }]) as string, /số nguyên/)
assert.match(docDongXuat([{ SanPhamId: "b", SoLuong: 1 }, { SanPhamId: "b", SoLuong: 2 }]) as string, /lặp/)
assert.match(docDongXuat("x") as string, /không hợp lệ/)

assert.deepEqual(
  tongTheoSanPham([
    { TrangThai: "DaGan", Dong: [{ SanPhamId: "b", SoLuong: 8 }, { SanPhamId: "t", SoLuong: 2 }] },
    { TrangThai: "DaGan", Dong: [{ SanPhamId: "b", SoLuong: 10 }] },
    { TrangThai: "Huy", Dong: [{ SanPhamId: "b", SoLuong: 99 }] },
  ]),
  { b: 18, t: 2 },
)

assert.deepEqual(tinhXuat([{ SanPhamId: "b", Ten: "Bình", SoLuong: 20 }], { b: 150 }), { b: 130 })
assert.match(tinhXuat([{ SanPhamId: "b", Ten: "Bình", SoLuong: 20 }], { b: 5 }) as string, /chỉ còn 5/)
assert.match(tinhXuat([{ SanPhamId: "x", Ten: "Mới", SoLuong: 1 }], {}) as string, /chỉ còn 0/)

assert.deepEqual(congLenXe({ b: 3 }, [{ SanPhamId: "b", SoLuong: 20 }, { SanPhamId: "t", SoLuong: 2 }]), { b: 23, t: 2 })
assert.deepEqual(congLenXe({ b: 23, t: 2 }, [{ SanPhamId: "b", SoLuong: 20 }], -1), { b: 3, t: 2 })
// Thêm đơn vào chuyến đang chạy.
{
  const dong = [{ SanPhamId: "b", Ten: "B", DonVi: "Bình", CoVo: true, SoLuong: 30, TheoDon: 30 }]
  const ten = (id: string) => ({ Ten: id, DonVi: "", CoVo: false })
  assert.deepEqual(themVaoXuat(dong, { b: 10, t: 2 }, true, ten).map((d) => [d.SanPhamId, d.SoLuong, d.TheoDon]), [["b", 40, 40], ["t", 2, 2]])
  assert.deepEqual(themVaoXuat(dong, { b: 10 }, false, ten).map((d) => [d.SoLuong, d.TheoDon]), [[30, 40]])
  assert.equal(dong[0].SoLuong, 30)
  assert.equal(thieuHangDu({ b: 25 }, { b: 15 }, { b: 10 }, (x) => x), null)
  assert.match(thieuHangDu({ b: 25 }, { b: 15 }, { b: 11 }, (x) => x)!, /dư 10 trên xe, đơn cần 11/)
  assert.match(thieuHangDu({ b: -3 }, {}, { b: 1 }, (x) => x)!, /dư 0/)
}
console.log("xuatLogic: OK")

// ── Xuất tự động (10/12/2026) ──
{
  const a = tinhXuatTuDong([{ SanPhamId: "b", Ten: "Bình", SoLuong: 30 }, { SanPhamId: "t", Ten: "Thùng", SoLuong: 5 }], { b: 100, t: 2 })
  assert.deepEqual(a.ton, { b: 70, t: -3 })
  assert.equal(a.canhBao.length, 1)
  assert.match(a.canhBao[0], /Thùng: sổ kho còn 2, chuyến lấy 5/)
  const dong = [{ SanPhamId: "b", Ten: "Bình", DonVi: "Bình", CoVo: true, SoLuong: 30, TheoDon: 30 }]
  // Thực lên xe nhiều hơn 5 bình, thêm 2 thùng; một sản phẩm âm không làm số âm.
  const moi = apChinhXuat(dong, { b: 5, t: 2, x: -1 }, (id) => ({ Ten: id, DonVi: "", CoVo: false }))
  assert.deepEqual(moi.map((d) => [d.SanPhamId, d.SoLuong, d.TheoDon]), [["b", 35, 30], ["t", 2, 0]])
  assert.equal(apChinhXuat(dong, { b: -40 }, () => ({ Ten: "", DonVi: "", CoVo: false }))[0].SoLuong, 0)
  assert.equal(dong[0].SoLuong, 30) // không sửa mảng gốc
}

assert.equal(chuyenNenTuHuy("LapKeHoach", ["Huy", "Huy"], 0), true)
assert.equal(chuyenNenTuHuy("LapKeHoach", ["Huy", "DaGan"], 0), false)
assert.equal(chuyenNenTuHuy("LapKeHoach", [], 0), false) // chuyến rỗng: điều phối tự huỷ / gán lại
assert.equal(chuyenNenTuHuy("DangGiao", ["Huy"], 0), false)
assert.equal(chuyenNenTuHuy("LapKeHoach", ["Huy"], 1), false)
assert.equal(chuyenNenTuHuy("LapKeHoach", [undefined], 0), false) // đơn mất → không đoán
