// Phiếu giao hàng — kiểu dữ liệu + kiểm tra, dùng chung app và máy chủ.
// App import thẳng file này (như nhanVienLogic.ts): không import Node/Firebase.
//
// Vicky chốt 20/11/2026:
//  - Tài xế ĐƯỢC giảm giá, bắt buộc lý do; Admin soát mỗi tối.
//  - Giao ít hơn đơn: được, bắt buộc lý do (hàng còn trên xe).
//  - Vỏ thiếu: tuỳ khách — NỢ VỎ hoặc THU CỌC, chọn mỗi lần giao.
//    → 07/12/2026: VỎ CHUNG (vo.ts), KHÔNG CỌC. Phiếu mới có MỘT dòng vỏ
//      SanPhamId = VO: thiếu = Σ giao hàng có vỏ − vỏ thu → ghi nợ hết.
//      Phiếu cũ (một dòng vỏ mỗi sản phẩm, có thể có cọc) vẫn đọc/kiểm được.
//    → 14/12/2026: CỌC VỎ QUAY LẠI, LUẬT NHƯ MIA WATER (chiaVo dưới đây):
//      thiếu vỏ → THU CỌC (giá CaiDat/Vo.GiaCocVo), trừ khi tài xế tick
//      "khách nợ vỏ"; dư vỏ → XOÁ NỢ VỎ TRƯỚC, phần còn lại HOÀN CỌC (trừ tiền).
//      Vì sao: khách đã đóng cọc từ trước khi có app mang vỏ trả, app lại
//      cấn vào nợ vỏ khách không hề nợ (nợ âm) thay vì trả lại tiền cọc.
//  - Thu tiền: tiền mặt, chuyển khoản (QR; kế toán xác nhận), ghi nợ.
//
// PhieuGiao là SỔ GỐC, KHÔNG SỬA: tài xế ghi khi giao (kể cả mất sóng), máy
// chủ cộng dồn công nợ / hàng trên xe ở bước kết thúc chuyến.

import { VO, soCoVo } from './vo'

export interface DongGiao {
  SanPhamId: string
  Ten: string
  DonVi: string
  CoVo: boolean
  /** Số theo đơn (0 với đơn tại chỗ). */
  SoLuongDon: number
  SoLuong: number
  /** Giá theo đơn (giá mặc định với đơn tại chỗ). */
  GiaDon: number
  DonGia: number
}

export interface VoGiao {
  SanPhamId: string
  Ten: string
  /** Vỏ rỗng khách trả lại lần này (có thể > số giao: trả nợ vỏ cũ). */
  VoThu: number
  /** Vỏ thiếu ghi nợ cho khách. */
  NoVo: number
  /** Vỏ thiếu thu tiền cọc. */
  CocVo: number
  GiaCocVo: number
  /** Vỏ thu DƯ dùng xoá nợ vỏ cũ (phiếu từ 14/12/2026; phiếu cũ không có → dư = trả nợ hết). */
  TraNoVo?: number
  /** Vỏ thu DƯ hoàn lại tiền cọc cho khách (sau khi đã xoá hết nợ vỏ). */
  HoanCocVo?: number
}

export interface ThanhToan {
  TienMat: number
  ChuyenKhoan: number
  GhiNo: number
}

export const tienHang = (dong: DongGiao[]) => dong.reduce((s, d) => s + d.SoLuong * d.DonGia, 0)
/** Giá cọc 1 vỏ khi Admin chưa đặt CaiDat/Vo (Vicky chốt 50.000đ, 15/12/2026). Đặt 0 = tắt cọc. */
export const GIA_COC_MAC_DINH = 50000

/** Tiền cọc của phiếu, MANG DẤU: + thu cọc, − hoàn cọc. */
export const tienCoc = (vo: VoGiao[]) => vo.reduce((s, v) => s + (v.CocVo - (v.HoanCocVo ?? 0)) * v.GiaCocVo, 0)
export const phaiThu = (dong: DongGiao[], vo: VoGiao[]) => tienHang(dong) + tienCoc(vo)
export const coGiamGia = (dong: DongGiao[]) => dong.some((d) => d.SoLuong > 0 && d.DonGia < d.GiaDon)
/** Tăng giá (17/12/2026): giá giao CAO hơn giá đơn — chỉ người có quyền 'doigia'. */
export const coTangGia = (dong: DongGiao[]) => dong.some((d) => d.SoLuong > 0 && d.DonGia > d.GiaDon)
export const coGiaoThieu = (dong: DongGiao[]) => dong.some((d) => d.SoLuong < d.SoLuongDon)

/** Số vỏ còn thiếu của một sản phẩm có vỏ = giao − thu (không âm). */
export const voThieu = (soGiao: number, voThu: number) => Math.max(0, soGiao - voThu)

const nguyen = (n: number) => Number.isInteger(n) && n >= 0

/**
 * Chia vỏ một lần giao (luật Mia water, Vicky chốt 14/12/2026).
 *   khách GIỮ THÊM vỏ (giao > thu): tick "khách nợ vỏ" → ghi nợ; không tick → thu cọc.
 *   khách TRẢ DƯ vỏ (thu > giao): xoá nợ vỏ đang có TRƯỚC (không hoàn tiền), phần
 *     còn lại hoàn cọc. Ô tick không tác dụng ở chiều này.
 * Chưa đặt giá cọc (0) → như trước: thiếu ghi nợ, dư trừ hết vào nợ.
 * `dangNo` = nợ vỏ khách trên sổ lúc giao (âm coi như 0).
 */
export function chiaVo(giao: number, thu: number, dangNo: number, khachNoVo: boolean, giaCoc: number) {
  const coCoc = giaCoc > 0
  const thieu = Math.max(0, giao - thu), du = Math.max(0, thu - giao)
  const noThem = !coCoc || khachNoVo ? thieu : 0
  const traNo = coCoc ? Math.min(du, Math.max(0, dangNo)) : du
  return { NoVo: noThem, CocVo: thieu - noThem, TraNoVo: traNo, HoanCocVo: du - traNo, GiaCocVo: coCoc ? giaCoc : 0 }
}

/** Lỗi tiếng Việt hoặc null. `taiCho` = đơn tại chỗ (không có đơn gốc). */
export function kiemTraPhieuGiao(p: {
  Dong: DongGiao[]
  Vo: VoGiao[]
  TT: ThanhToan
  LyDoGiaoThieu: string | null
  LyDoGiamGia: string | null
  KhongGiao: boolean
  taiCho: boolean
  /** Khách báo đơn bị ghi sai (khác với điều khách đã đặt) — tài xế ghi khách nói đã đặt gì. */
  KhachBaoSai?: boolean
  KhachNoiDaDat?: string | null
  /** Người giao có quyền "Tăng giá khi giao" (doigia). Không có → chỉ được giảm. */
  duocTangGia?: boolean
}): string | null {
  if (p.Dong.length === 0) return 'Phiếu chưa có sản phẩm.'
  for (const d of p.Dong) {
    if (!nguyen(d.SoLuong)) return `${d.Ten}: số giao phải là số nguyên không âm.`
    if (!nguyen(d.DonGia)) return `${d.Ten}: giá không hợp lệ.`
    if (d.DonGia > d.GiaDon && d.SoLuong > 0 && !p.duocTangGia) return `${d.Ten}: giá giao không được cao hơn giá đơn (${d.GiaDon}) — cần quyền Hàng hoá → Thiết lập giá → "Tăng giá khi giao" (Admin cấp ở Phân quyền).`
  }
  if (p.KhongGiao) {
    if (p.Dong.some((d) => d.SoLuong > 0)) return 'Đã đánh dấu "không giao được" thì số giao phải bằng 0.'
    if (!p.LyDoGiaoThieu?.trim()) return 'Cần ghi lý do không giao được.'
  } else {
    if (p.Dong.every((d) => d.SoLuong === 0)) return 'Chưa giao sản phẩm nào. Khách không nhận thì để số giao bằng 0 và ghi lý do "Không giao được".'
    if (p.taiCho && p.Dong.some((d) => d.SoLuong === 0)) return 'Đơn tại chỗ: bỏ dòng có số lượng 0.'
  }
  if (!p.taiCho && coGiaoThieu(p.Dong) && !p.LyDoGiaoThieu?.trim()) return 'Giao ít hơn đơn — cần ghi lý do.'
  if (p.KhachBaoSai) {
    if (p.taiCho) return 'Đơn tại chỗ không có đơn đặt để báo sai.'
    if (!p.KhachNoiDaDat?.trim()) return 'Khách báo đơn ghi sai — ghi lại khách nói đã đặt gì.'
  }
  if (coGiamGia(p.Dong) && !p.LyDoGiamGia?.trim()) return 'Có giảm giá — cần ghi lý do.'
  if (coTangGia(p.Dong) && !p.LyDoGiamGia?.trim()) return 'Có tăng giá — cần ghi lý do.'

  const voChung = p.Vo.filter((v) => v.SanPhamId === VO)
  if (voChung.length && p.Vo.length > 1) return 'Phiếu chỉ có một dòng vỏ chung.'
  for (const v of voChung) {
    const moi = v.TraNoVo !== undefined || v.HoanCocVo !== undefined
    const tra = v.TraNoVo ?? 0, hoan = v.HoanCocVo ?? 0
    if (![v.VoThu, v.NoVo, v.CocVo, tra, hoan].every(nguyen)) return 'Số vỏ phải là số nguyên không âm.'
    const thieu = voThieu(soCoVo(p.Dong), v.VoThu), du = Math.max(0, v.VoThu - soCoVo(p.Dong))
    if (!moi && v.CocVo > 0) return 'Không thu cọc vỏ — vỏ thiếu ghi nợ cho khách.'
    if (v.NoVo + v.CocVo !== thieu) return `Thiếu ${thieu} vỏ — phải chia hết vào nợ vỏ hoặc thu cọc (đang ${v.NoVo + v.CocVo}).`
    if (moi && tra + hoan !== du) return `Dư ${du} vỏ — phải chia hết vào trừ nợ vỏ hoặc hoàn cọc (đang ${tra + hoan}).`
    if ((v.CocVo > 0 || hoan > 0) && !(v.GiaCocVo > 0)) return 'Chưa có giá cọc vỏ — Admin đặt giá cọc trước.'
  }
  for (const v of p.Vo) {
    if (v.SanPhamId === VO) continue
    const d = p.Dong.find((x) => x.SanPhamId === v.SanPhamId)
    if (!d || !d.CoVo) return `${v.Ten}: sản phẩm này không có vỏ.`
    if (![v.VoThu, v.NoVo, v.CocVo].every(nguyen)) return `${v.Ten}: số vỏ phải là số nguyên không âm.`
    const thieu = voThieu(d.SoLuong, v.VoThu)
    if (v.NoVo + v.CocVo !== thieu)
      return `${v.Ten}: thiếu ${thieu} vỏ — phải chia hết vào "nợ vỏ" hoặc "thu cọc" (đang ${v.NoVo + v.CocVo}).`
    if (v.CocVo > 0 && !(v.GiaCocVo > 0)) return `${v.Ten}: sản phẩm chưa có giá cọc vỏ — chỉ ghi nợ vỏ được.`
  }

  const { TienMat, ChuyenKhoan, GhiNo } = p.TT
  const can = phaiThu(p.Dong, p.Vo)
  if (can < 0) {
    // Hoàn cọc nhiều hơn tiền hàng → công ty TRẢ khách: tiền mặt (âm) hoặc trừ vào nợ tiền (ghi nợ âm).
    const tra = (TienMat === can && GhiNo === 0) || (GhiNo === can && TienMat === 0)
    if (ChuyenKhoan !== 0 || !tra) return `Phải trả lại khách ${(-can).toLocaleString('vi-VN')}đ — bằng tiền mặt hoặc trừ vào nợ tiền.`
    return null
  }
  if (![TienMat, ChuyenKhoan, GhiNo].every(nguyen)) return 'Số tiền phải là số nguyên không âm.'
  if (TienMat + ChuyenKhoan + GhiNo !== can)
    return `Tiền mặt + chuyển khoản + ghi nợ phải bằng ${can.toLocaleString('vi-VN')}đ (đang ${(TienMat + ChuyenKhoan + GhiNo).toLocaleString('vi-VN')}đ).`
  return null
}
