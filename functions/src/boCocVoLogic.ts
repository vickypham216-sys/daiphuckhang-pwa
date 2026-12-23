// KHÁCH THEO DÕI VỎ, KHÔNG TÍNH CỌC (23/12/2026, Vicky — công ty liên kết, vd đại lý Đại Phúc).
// KhachHang.KhongCocVo = true: giao thiếu vỏ → nợ vỏ, thu dư vỏ → trừ sổ vỏ (được âm = công ty
// đang giữ dư vỏ của khách); không thu / hoàn tiền cọc. Hoá đơn cũ đã tính cọc: chuyển lại ở đây.
// Hàm thuần — test: boCocVoLogic.test.ts.
import { tienCoc, type ThanhToan, type VoGiao } from "./giaoLogic"
import { tongVo } from "./vo"
import { congNoTuPhieu, type PhieuTinh } from "./ketThucLogic"

export const coTinhCoc = (p: { Vo?: VoGiao[]; KhongGiao?: boolean }) =>
  p.KhongGiao !== true && (p.Vo ?? []).some((v) => v.CocVo > 0 || (v.HoanCocVo ?? 0) > 0)

/** Hoá đơn sau khi bỏ cọc: cọc → nợ vỏ, hoàn cọc → trừ sổ vỏ; tiền đã thu / trả giữ nguyên, chênh vào ghi nợ. */
export function boCoc(p: { Vo: VoGiao[]; TT: ThanhToan; TienHang: number }) {
  const Vo = p.Vo.map((v) => ({ ...v, NoVo: v.NoVo + v.CocVo, CocVo: 0, GiaCocVo: 0,
    ...(v.TraNoVo !== undefined || v.HoanCocVo !== undefined ? { TraNoVo: (v.TraNoVo ?? 0) + (v.HoanCocVo ?? 0), HoanCocVo: 0 } : {}) }))
  return { Vo, TienCoc: 0, PhaiThu: p.TienHang, TT: { ...p.TT, GhiNo: p.TT.GhiNo - tienCoc(p.Vo) } }
}

/** Công nợ khách thay đổi khi hoá đơn ĐÃ CHỐT được bỏ cọc. */
export function chenhCongNo(truoc: PhieuTinh, sau: PhieuTinh) {
  const [a, b] = [truoc, sau].map((p) => (p.KhachHangId ? congNoTuPhieu([p])[p.KhachHangId] : undefined))
  return {
    NoTien: (b?.NoTien ?? 0) - (a?.NoTien ?? 0), NoVo: tongVo(b?.NoVo) - tongVo(a?.NoVo),
    CocVo: tongVo(b?.CocVo) - tongVo(a?.CocVo), TienCoc: (b?.TienCoc ?? 0) - (a?.TienCoc ?? 0),
  }
}
