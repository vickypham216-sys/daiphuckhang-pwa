// Công nợ TIỀN với nhà cung cấp (07/12/2026, theo Mia). KHÔNG lưu số dư:
//   còn nợ = nợ đầu kỳ + Σ tiền hàng phiếu nhập + Σ tiền vỏ (QuyVoNCC, có dấu) + Σ hàng mượn quy tiền (QuyMuonNCC) − Σ đã trả (lúc nhập + phiếu trả sau) + Σ NCC trả lại (ThuNCC)
// Âm = mình trả dư / ứng trước, NCC đang giữ tiền của mình.
// Phiếu nhập thiếu giá → tiền hàng thiếu → nợ thấp hơn thật: đếm để cảnh báo.
// Test: scripts/kiemTraCongNoNCC.ts.

export interface PhieuNhapTien { NCCId: string; TenNCC?: string; Ngay: string; TongTien: number; TraTienMat?: number; TraChuyenKhoan?: number; Dong: { DonGia?: number | null; Muon?: boolean }[] }
export interface PhieuTraNCC { NCCId: string; TenNCC?: string; Ngay: string; TienMat: number; ChuyenKhoan: number }
export interface PhieuQuyVo { NCCId: string; TenNCC?: string; Ngay: string; TienVo: number }
export interface PhieuQuyMuon { NCCId: string; TenNCC?: string; Ngay: string; Tien: number; Huy?: boolean }
export interface DongNoNCC { NCCId: string; Ten: string; DauKy: number; TienHang: number; TienVo: number; TienMuon: number; DaTra: number; DaThu: number; ConNo: number; ThieuGia: number; CuoiNgay: string }

export const daTraLucNhap = (p: { TraTienMat?: number; TraChuyenKhoan?: number }) => (p.TraTienMat ?? 0) + (p.TraChuyenKhoan ?? 0)

export function tinhCongNoNCC(ncc: { id: string; Ten: string }[], nhap: PhieuNhapTien[], tra: PhieuTraNCC[], dauKy: Record<string, number>, quyVo: PhieuQuyVo[] = [], thu: PhieuTraNCC[] = [], quyMuon: PhieuQuyMuon[] = []): DongNoNCC[] {
  const m = new Map<string, DongNoNCC>()
  const lay = (id: string, ten?: string) => {
    let d = m.get(id)
    if (!d) { d = { NCCId: id, Ten: ten ?? id, DauKy: dauKy[id] ?? 0, TienHang: 0, TienVo: 0, TienMuon: 0, DaTra: 0, DaThu: 0, ConNo: 0, ThieuGia: 0, CuoiNgay: '' }; m.set(id, d) }
    return d
  }
  for (const n of ncc) lay(n.id, n.Ten)
  for (const id of Object.keys(dauKy)) lay(id)
  for (const p of nhap) {
    const d = lay(p.NCCId, p.TenNCC)
    d.TienHang += p.TongTien ?? 0
    d.DaTra += daTraLucNhap(p)
    if (p.Dong.some((x) => x.DonGia == null && !x.Muon)) d.ThieuGia += 1
    if (p.Ngay > d.CuoiNgay) d.CuoiNgay = p.Ngay
  }
  for (const t of tra) {
    const d = lay(t.NCCId, t.TenNCC)
    d.DaTra += t.TienMat + t.ChuyenKhoan
    if (t.Ngay > d.CuoiNgay) d.CuoiNgay = t.Ngay
  }
  for (const q of quyVo) {
    const d = lay(q.NCCId, q.TenNCC)
    d.TienVo += q.TienVo
    if (q.Ngay > d.CuoiNgay) d.CuoiNgay = q.Ngay
  }
  for (const q of quyMuon) {
    if (q.Huy) continue
    const d = lay(q.NCCId, q.TenNCC)
    d.TienMuon += q.Tien
    if (q.Ngay > d.CuoiNgay) d.CuoiNgay = q.Ngay
  }
  for (const t of thu) {
    const d = lay(t.NCCId, t.TenNCC)
    d.DaThu += t.TienMat + t.ChuyenKhoan
    if (t.Ngay > d.CuoiNgay) d.CuoiNgay = t.Ngay
  }
  return [...m.values()].map((d) => ({ ...d, ConNo: d.DauKy + d.TienHang + d.TienVo + d.TienMuon - d.DaTra + d.DaThu }))
    .sort((a, b) => b.ConNo - a.ConNo || a.Ten.localeCompare(b.Ten, 'vi'))
}

/** Lỗi phiếu trả NCC, hoặc null. */
export function kiemTraTraNCC(t: { Ngay: string; NCCId: string; TienMat: number; ChuyenKhoan: number }, homNay: string): string | null {
  if (!t.NCCId) return 'Chọn nhà cung cấp.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.Ngay) || t.Ngay > homNay) return 'Ngày trả không hợp lệ (không ghi ngày tương lai).'
  for (const v of [t.TienMat, t.ChuyenKhoan]) if (!Number.isInteger(v) || v < 0 || v >= 10_000_000_000) return 'Số tiền không hợp lệ.'
  if (t.TienMat + t.ChuyenKhoan === 0) return 'Nhập số tiền trả (tiền mặt hoặc chuyển khoản).'
  return null
}
