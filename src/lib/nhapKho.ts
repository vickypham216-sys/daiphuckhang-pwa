// Tóm tắt phiếu nhập trước khi lưu — hàm thuần (scripts/kiemTraNhapKho.ts).
// Mục đích: bắt lỗi gõ (dư số 0, sai giá, quên trả vỏ) TRƯỚC khi ghi vào kho,
// thay vì phải sửa / huỷ phiếu sau.

export interface DongNhapTT {
  SanPhamId: string; Ten: string; DonVi: string; CoVo: boolean
  SoLuong: number; DonGia: number | null; VoTra: number
}
export interface PhieuGan { id: string; Ngay: string; Dong: { SanPhamId: string; SoLuong: number; DonGia: number | null }[] }

export interface DongTomTat {
  d: DongNhapTT
  thanhTien: number
  /** Nợ vỏ NCC thay đổi: + nợ thêm, − bớt nợ. */
  noVo: number
  /** Kho sau khi lưu (đã trừ phiếu cũ nếu đang sửa). */
  sau: { Day: number; VoRong: number }
  canhBao: string[]
}

/** Giá + số lượng lần nhập gần nhất / lớn nhất của từng sản phẩm (bỏ phiếu đang sửa). */
function lichSu(gan: PhieuGan[], boId?: string) {
  const ls: Record<string, { maxSL: number; gia: number | null; ngay: string }> = {}
  for (const p of gan) {
    if (p.id === boId) continue
    for (const x of p.Dong) {
      const c = (ls[x.SanPhamId] ??= { maxSL: 0, gia: null, ngay: '' })
      c.maxSL = Math.max(c.maxSL, x.SoLuong)
      if (x.DonGia != null && p.Ngay >= c.ngay) { c.gia = x.DonGia; c.ngay = p.Ngay }
    }
  }
  return ls
}

export function tomTatNhap(
  dong: DongNhapTT[],
  ton: Map<string, { Day: number; VoRong: number }>,
  gan: PhieuGan[],
  cu?: { id: string; Dong: DongNhapTT[] },
): DongTomTat[] {
  const ls = lichSu(gan, cu?.id)
  const so = (n: number) => n.toLocaleString('vi-VN')
  return dong.map((d) => {
    const c = cu?.Dong.find((x) => x.SanPhamId === d.SanPhamId)
    const t = ton.get(d.SanPhamId) ?? { Day: 0, VoRong: 0 }
    const sau = { Day: t.Day - (c?.SoLuong ?? 0) + d.SoLuong, VoRong: t.VoRong + (c?.VoTra ?? 0) - d.VoTra }
    const canhBao: string[] = []
    const h = ls[d.SanPhamId]
    if (h && h.maxSL > 0 && d.SoLuong >= 3 * h.maxSL)
      canhBao.push(`Số nhập gấp ${Math.floor(d.SoLuong / h.maxSL)} lần lần nhập lớn nhất 30 ngày qua (${so(h.maxSL)}) — gõ dư số 0?`)
    if (d.DonGia == null) canhBao.push('Chưa có giá nhập.')
    else if (h?.gia && Math.abs(d.DonGia - h.gia) > 0.2 * h.gia)
      canhBao.push(`Giá khác lần nhập trước (${so(h.gia)}đ) hơn 20%.`)
    if (d.CoVo && d.VoTra === 0) canhBao.push('Không trả vỏ nào cho NCC — đúng chưa?')
    return { d, thanhTien: d.SoLuong * (d.DonGia ?? 0), noVo: d.CoVo ? d.SoLuong - d.VoTra : 0, sau, canhBao }
  })
}
