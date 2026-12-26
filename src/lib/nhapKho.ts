// Tóm tắt phiếu nhập trước khi lưu — hàm thuần (scripts/kiemTraNhapKho.ts).
// Mục đích: bắt lỗi gõ (dư số 0, sai giá, quên trả vỏ) TRƯỚC khi ghi vào kho,
// thay vì phải sửa / huỷ phiếu sau.

export interface DongNhapTT {
  SanPhamId: string; Ten: string; DonVi: string; CoVo: boolean
  SoLuong: number; DonGia: number | null; VoTra: number; Muon?: boolean
}
export interface PhieuGan { id: string; Ngay: string; Dong: { SanPhamId: string; SoLuong: number; DonGia: number | null }[] }

export interface DongTomTat {
  d: DongNhapTT
  thanhTien: number
  /** Hàng đầy trong kho sau khi lưu (đã trừ phiếu cũ nếu đang sửa). */
  daySau: number
  canhBao: string[]
}

/** Vỏ chung của cả phiếu. */
export interface VoTomTat {
  /** Số bình có vỏ nhận về. */
  coVo: number
  /** Vỏ rỗng trả NCC. */
  tra: number
  /** Nợ vỏ NCC thay đổi: + nợ thêm, − bớt nợ. */
  noThem: number
  /** Vỏ rỗng trong kho sau khi lưu. */
  khoSau: number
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

const tongTra = (dong: DongNhapTT[]) => dong.reduce((s, d) => s + d.VoTra, 0)
const tongCoVo = (dong: DongNhapTT[]) => dong.reduce((s, d) => s + (d.CoVo && !d.Muon ? d.SoLuong : 0), 0)

/** `tonDay` = hàng đầy theo sản phẩm; `voKho` = vỏ rỗng chung trong kho. */
export function tomTatNhap(
  dong: DongNhapTT[],
  tonDay: Map<string, number>,
  voKho: number,
  gan: PhieuGan[],
  cu?: { id: string; Dong: DongNhapTT[] },
): { dong: DongTomTat[]; vo: VoTomTat } {
  const ls = lichSu(gan, cu?.id)
  const so = (n: number) => n.toLocaleString('vi-VN')
  const ds = dong.map((d) => {
    const c = cu?.Dong.find((x) => x.SanPhamId === d.SanPhamId)
    const daySau = (tonDay.get(d.SanPhamId) ?? 0) - (c?.SoLuong ?? 0) + d.SoLuong
    const canhBao: string[] = []
    const h = ls[d.SanPhamId]
    if (h && h.maxSL > 0 && d.SoLuong >= 3 * h.maxSL)
      canhBao.push(`Số nhập gấp ${Math.floor(d.SoLuong / h.maxSL)} lần lần nhập lớn nhất 30 ngày qua (${so(h.maxSL)}) — gõ dư số 0?`)
    if (d.Muon) { /* hàng mượn: không có giá */ }
    else if (d.DonGia == null) canhBao.push('Chưa có giá nhập.')
    else if (h?.gia && Math.abs(d.DonGia - h.gia) > 0.2 * h.gia)
      canhBao.push(`Giá khác lần nhập trước (${so(h.gia)}đ) hơn 20%.`)
    return { d, thanhTien: d.SoLuong * (d.DonGia ?? 0), daySau, canhBao }
  })
  const coVo = tongCoVo(dong), tra = tongTra(dong)
  const vo: VoTomTat = { coVo, tra, noThem: coVo - tra, khoSau: voKho + tongTra(cu?.Dong ?? []) - tra, canhBao: [] }
  if (coVo > 0 && tra === 0) vo.canhBao.push('Không trả vỏ nào cho NCC — đúng chưa?')
  return { dong: ds, vo }
}
