// SỬA / HUỶ HOÁ ĐƠN (phiếu giao) — 17/12/2026, Vicky chọn:
//   • Chưa chốt chuyến: sửa tự do (số, giá, tiền, vỏ) — chốt sẽ tính theo
//     phiếu mới. Huỷ = đơn quay về "chờ giao" để giao lại / huỷ đơn.
//   • Đã chốt: sửa số lượng, giá. Tiền mặt + CK tài xế đã thu GIỮ NGUYÊN, chênh
//     lệch vào công nợ khách (ghi nợ). Số bình có vỏ đổi → nợ vỏ đổi theo.
//     Giảm số + "hàng trả về kho" → cộng lại tồn. Huỷ = khách trả hàng: hàng
//     về kho, đảo công nợ, tiền khách đã trả thành công ty nợ khách.
// Hàm thuần — test: suaHoaDonLogic.test.ts.

import { congNoTuPhieu, type PhieuTinh } from "./ketThucLogic"
import { tienCoc, tienHang, type DongGiao, type ThanhToan, type VoGiao } from "./giaoLogic"
import { TEN_VO, VO, soCoVo, tongVo } from "./vo"

export interface DongSua { SanPhamId: string; SoLuong: number; DonGia: number }
export interface PhieuSua { KhachHangId: string | null; TenKhach: string; Dong: DongGiao[]; Vo: VoGiao[]; TT: ThanhToan }

const nguyen = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100_000_000

/** Đọc các dòng sửa từ app. Lỗi tiếng Việt hoặc danh sách. */
export function docDongSua(v: unknown): DongSua[] | string {
  if (!Array.isArray(v) || v.length === 0 || v.length > 30) return "Danh sách hàng không hợp lệ."
  const kq: DongSua[] = []
  for (const x of v as Record<string, unknown>[]) {
    if (typeof x?.SanPhamId !== "string" || !x.SanPhamId) return "Thiếu sản phẩm."
    if (!nguyen(x.SoLuong) || x.SoLuong > 100000) return "Số lượng phải là số nguyên không âm."
    if (!nguyen(x.DonGia)) return "Giá không hợp lệ."
    if (kq.some((k) => k.SanPhamId === x.SanPhamId)) return "Trùng sản phẩm."
    kq.push({ SanPhamId: x.SanPhamId, SoLuong: x.SoLuong, DonGia: x.DonGia })
  }
  return kq
}

/** Thông tin sản phẩm (danh mục, máy chủ đọc) cho dòng THÊM mới khi sửa hoá đơn. */
export interface SpMoi { Ten: string; DonVi: string; CoVo: boolean; GiaBan: number }

/**
 * Áp số / giá mới lên các dòng cũ; THÊM sản phẩm mới (19/12/2026, Vicky) nếu
 * có trong `spMoi` (máy chủ đọc từ danh mục). Dòng không có trên đơn đặt
 * (SoLuongDon = 0) mà số về 0 thì bỏ khỏi hoá đơn (= xoá dòng).
 * Dòng mới: SoLuongDon 0, GiaDon = giá bán danh mục (tăng giá vẫn cần quyền).
 */
export function apDong(cu: DongGiao[], moi: DongSua[], spMoi: Record<string, SpMoi> = {}): DongGiao[] | string {
  const dong: DongGiao[] = cu.map((d) => {
    const m = moi.find((x) => x.SanPhamId === d.SanPhamId)
    return m ? { ...d, SoLuong: m.SoLuong, DonGia: m.DonGia } : d
  })
  for (const m of moi) {
    if (cu.some((d) => d.SanPhamId === m.SanPhamId) || m.SoLuong === 0) continue
    const sp = spMoi[m.SanPhamId]
    if (!sp) return "Sản phẩm thêm vào không có trong danh mục (hoặc đã ngưng bán)."
    dong.push({ SanPhamId: m.SanPhamId, Ten: sp.Ten, DonVi: sp.DonVi, CoVo: sp.CoVo, SoLuongDon: 0, SoLuong: m.SoLuong, GiaDon: sp.GiaBan, DonGia: m.DonGia })
  }
  const con = dong.filter((d) => d.SoLuong > 0 || d.SoLuongDon > 0)
  if (con.length === 0 || con.every((d) => d.SoLuong === 0)) return "Mọi dòng đều 0 — dùng \"Huỷ hoá đơn\" thay vì sửa."
  if (con.length > 30) return "Tối đa 30 sản phẩm một hoá đơn."
  return con
}

export interface KetQuaSuaSauChot {
  Dong: DongGiao[]
  Vo: VoGiao[]
  TT: ThanhToan
  TienHang: number
  PhaiThu: number
  /** Cộng vào CongNoKhach. */
  NoTienThem: number
  NoVoThem: number
  /** Số giảm theo sản phẩm (để cộng lại kho nếu hàng trả về). */
  Giam: Record<string, number>
}

/** Sửa hoá đơn ĐÃ CHỐT: tiền đã thu giữ nguyên, chênh lệch → ghi nợ; bình có vỏ đổi → nợ vỏ đổi. */
export function tinhSuaSauChot(p: PhieuSua, moi: DongSua[], spMoi: Record<string, SpMoi> = {}): KetQuaSuaSauChot | string {
  const dong = apDong(p.Dong, moi, spMoi)
  if (typeof dong === "string") return dong
  const th = tienHang(dong), coc = tienCoc(p.Vo)
  const phaiThu = th + coc
  const ghiNo = phaiThu - p.TT.TienMat - p.TT.ChuyenKhoan
  const noTienThem = ghiNo - p.TT.GhiNo
  if (!p.KhachHangId && noTienThem !== 0)
    return `Khách lẻ không ghi nợ được — chênh lệch ${noTienThem.toLocaleString("vi-VN")}đ phải thu / trả trực tiếp, không sửa qua hoá đơn.`
  const dVo = soCoVo(dong) - soCoVo(p.Dong)
  if (!p.KhachHangId && dVo !== 0) return "Khách lẻ không ghi nợ vỏ được — không đổi số bình có vỏ sau khi chốt."
  const vo = p.Vo.map((v) => ({ ...v }))
  if (dVo !== 0) {
    let v = vo.find((x) => x.SanPhamId === VO) ?? vo[0]
    if (!v) { v = { SanPhamId: VO, Ten: TEN_VO, VoThu: 0, NoVo: 0, CocVo: 0, GiaCocVo: 0, TraNoVo: 0, HoanCocVo: 0 }; vo.push(v) }
    // Nợ vỏ ròng của phiếu = NoVo − TraNoVo; cộng dVo vào đó.
    const rong = v.NoVo - (v.TraNoVo ?? 0) + dVo
    v.NoVo = Math.max(0, rong)
    v.TraNoVo = Math.max(0, 0 - rong)
  }
  const giam: Record<string, number> = {}
  // Giảm theo dòng CŨ (dòng bị xoá khỏi hoá đơn = giảm hết).
  for (const c of p.Dong) {
    const sl = dong.find((x) => x.SanPhamId === c.SanPhamId)?.SoLuong ?? 0
    if (c.SoLuong > sl) giam[c.SanPhamId] = c.SoLuong - sl
  }
  return { Dong: dong, Vo: vo, TT: { ...p.TT, GhiNo: ghiNo }, TienHang: th, PhaiThu: phaiThu, NoTienThem: noTienThem, NoVoThem: dVo, Giam: giam }
}

export interface KetQuaHuySauChot {
  NoTien: number; NoVo: number; CocVo: number; TienCoc: number
  /** Hàng khách trả về kho theo sản phẩm. */
  TraKho: Record<string, number>
}

/**
 * Huỷ hoá đơn ĐÃ CHỐT = khách trả hàng. Đảo đúng phần phiếu đã cộng vào công
 * nợ, rồi: tiền khách đã trả (mặt + CK) thành công ty nợ khách; vỏ rỗng khách
 * đã đưa (VoThu) thành công ty giữ vỏ của khách (nợ vỏ giảm).
 * Tổng nợ tiền giảm đúng = phải thu của phiếu.
 */
export function tinhHuySauChot(p: PhieuTinh & { Dong: { SanPhamId: string; SoLuong: number; CoVo?: boolean }[] }): KetQuaHuySauChot {
  const c = p.KhachHangId ? congNoTuPhieu([p])[p.KhachHangId] : undefined
  const voThu = p.Vo.reduce((s, v) => s + v.VoThu, 0)
  const traKho: Record<string, number> = {}
  for (const d of p.Dong) if (d.SoLuong > 0) traKho[d.SanPhamId] = (traKho[d.SanPhamId] ?? 0) + d.SoLuong
  const am = (n: number) => 0 - n || 0 // tránh −0
  return {
    NoTien: am((c?.NoTien ?? 0) + p.TT.TienMat + p.TT.ChuyenKhoan),
    NoVo: am(tongVo(c?.NoVo) + voThu),
    CocVo: am(tongVo(c?.CocVo)),
    TienCoc: am(c?.TienCoc ?? 0),
    TraKho: traKho,
  }
}
