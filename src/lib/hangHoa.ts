// Danh sách hàng hóa (09/12/2026) — hàm thuần (scripts/kiemTraHangHoa.ts).
//
// Giá vốn  = đơn giá của lần NHẬP gần nhất có giá (chưa phải giá vốn bình quân:
//            app chưa tính giá vốn theo kỳ — ghi rõ trên màn để không ai đọc nhầm).
// Bán TB   = tổng số giao 30 ngày gần nhất / 30.
// Dự kiến hết = hôm nay + (tồn kho ÷ bán TB/ngày), làm tròn xuống.

export interface PhieuNhapGV { Ngay: string; Dong: { SanPhamId: string; DonGia: number | null }[] }
export interface PhieuGiaoSL { Ngay: string; KhongGiao?: boolean; Dong: { SanPhamId: string; SoLuong: number }[] }

/** Giá nhập gần nhất theo sản phẩm (bỏ dòng chưa có giá). */
export function giaNhapGanNhat(ds: PhieuNhapGV[]): Record<string, { gia: number; ngay: string }> {
  const kq: Record<string, { gia: number; ngay: string }> = {}
  for (const p of ds) for (const d of p.Dong) {
    if (d.DonGia == null) continue
    const c = kq[d.SanPhamId]
    if (!c || p.Ngay >= c.ngay) kq[d.SanPhamId] = { gia: d.DonGia, ngay: p.Ngay }
  }
  return kq
}

/** Số bán trung bình mỗi ngày theo sản phẩm, trong `soNgay` ngày. */
export function banTrungBinh(ds: PhieuGiaoSL[], soNgay: number): Record<string, number> {
  const kq: Record<string, number> = {}
  for (const p of ds) {
    if (p.KhongGiao) continue
    for (const d of p.Dong) if (d.SoLuong > 0) kq[d.SanPhamId] = (kq[d.SanPhamId] ?? 0) + d.SoLuong
  }
  for (const k in kq) kq[k] = kq[k] / soNgay
  return kq
}

export type DuKien = { loai: 'het' } | { loai: 'khongban' } | { loai: 'ngay'; ngay: string; soNgay: number }

/** Dự kiến hết hàng: tồn ≤ 0 → đã hết; không bán gì → không dự kiến được. */
export function duKienHet(ton: number, banNgay: number, homNay: string): DuKien {
  if (ton <= 0) return { loai: 'het' }
  if (banNgay <= 0) return { loai: 'khongban' }
  const soNgay = Math.floor(ton / banNgay)
  const [y, m, d] = homNay.split('-').map(Number)
  return { loai: 'ngay', soNgay, ngay: new Date(Date.UTC(y, m - 1, d + soNgay)).toISOString().slice(0, 10) }
}
