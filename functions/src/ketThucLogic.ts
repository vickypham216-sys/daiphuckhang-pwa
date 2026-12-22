// Kết thúc chuyến — đối soát hàng, vỏ, tiền + cộng công nợ khách. Hàm thuần.
//
// Số phải có trên xe khi về:
//   hàng đầy[sp] = TrenXe.Hang[sp] (tồn để lại + xuất)  − Σ số giao
//   vỏ rỗng[sp]  = TrenXe.VoRong[sp] (để lại từ trước) + Σ vỏ thu về
//   tiền mặt     = Σ TienMat của các phiếu giao
// Chênh lệch = số đếm − số phải có (âm = thiếu). App KHÔNG tự trừ ai: Admin
// xử lý tay (Vicky chốt 20/11/2026).

import { VO, soCoVo, tongVo, voMap } from './vo'

// VỎ CHUNG (07/12/2026): vỏ rỗng / nợ vỏ / cọc vỏ luôn ghi vào khoá VO; dữ
// liệu cũ theo từng sản phẩm được cộng gộp khi đọc.

export interface PhieuTinh {
  KhachHangId: string | null
  TenKhach: string
  Dong: { SanPhamId: string; SoLuong: number; CoVo?: boolean }[]
  Vo: { SanPhamId: string; VoThu: number; NoVo: number; CocVo: number; GiaCocVo: number; TraNoVo?: number; HoanCocVo?: number }[]
  TT: { TienMat: number; ChuyenKhoan: number; GhiNo: number }
}

export type TheoSp = Record<string, number>

export function soPhaiCo(trenXe: { Hang?: TheoSp; VoRong?: TheoSp }, phieu: PhieuTinh[]) {
  const Day: TheoSp = { ...(trenXe.Hang ?? {}) }
  let vo = tongVo(trenXe.VoRong)
  let TienMat = 0
  for (const p of phieu) {
    for (const d of p.Dong) Day[d.SanPhamId] = (Day[d.SanPhamId] ?? 0) - d.SoLuong
    for (const v of p.Vo) vo += v.VoThu
    TienMat += p.TT.TienMat
  }
  return { Day, VoRong: voMap(vo), TienMat }
}

/** dem − phaiCo theo từng sản phẩm (hợp khoá của cả hai). Bỏ dòng bằng 0. */
export function chenhLech(phaiCo: TheoSp, dem: TheoSp): TheoSp {
  const kq: TheoSp = {}
  for (const k of new Set([...Object.keys(phaiCo), ...Object.keys(dem)])) {
    const c = (dem[k] ?? 0) - (phaiCo[k] ?? 0)
    if (c !== 0) kq[k] = c
  }
  return kq
}

/**
 * Xe không thể chở số ÂM: tự chốt (không đếm) mà ra âm nghĩa là lúc đi đã lấy thêm hàng ở
 * kho nhưng phiếu xuất không ghi (đơn sửa tăng / thêm hàng sau khi xe đi). Trả về số lấy
 * thêm theo sản phẩm (> 0) để trừ kho và cộng vào phiếu xuất — xe về đúng 0.
 */
export function buXeAm(day: TheoSp): TheoSp {
  return Object.fromEntries(Object.entries(day).filter(([, n]) => n < 0).map(([k, n]) => [k, -n]))
}

/**
 * Chuyển hàng nằm trên xe (đã hết chuyến) về kho. Còn dương: nhận `soLuong` bình về kho
 * (1..đang có). Đang âm: trừ kho cả phần âm, xe về 0. Trả về số cộng vào kho, hoặc lỗi.
 */
export function tinhDoHangXe(dangCo: number, soLuong: unknown): number | string {
  if (dangCo === 0) return "Xe không còn mặt hàng này — tải lại trang."
  if (dangCo < 0) return dangCo
  if (typeof soLuong !== "number" || !Number.isInteger(soLuong) || soLuong < 1 || soLuong > dangCo) return `Số nhận về kho phải từ 1 đến ${dangCo}.`
  return soLuong
}

export interface CongNoThem {
  TenKhach: string
  NoTien: number
  /** + nợ thêm, − trả bớt (thu dư vỏ = trả vỏ nợ cũ). */
  NoVo: TheoSp
  /** Số vỏ khách đang giữ có cọc. */
  CocVo: TheoSp
  TienCoc: number
}

/** Số đã giao ứng với một dòng vỏ: dòng VO = mọi hàng có vỏ; dòng cũ = sản phẩm đó. */
export function soGiaoTheoVo(p: PhieuTinh, spId: string): number {
  return spId === VO ? soCoVo(p.Dong) : p.Dong.find((d) => d.SanPhamId === spId)?.SoLuong ?? 0
}

/** Công nợ phát sinh theo khách từ các phiếu giao (khách lẻ — không id — bỏ qua). Vỏ ghi khoá VO. */
export function congNoTuPhieu(phieu: PhieuTinh[], soGiao: (p: PhieuTinh, spId: string) => number = soGiaoTheoVo): Record<string, CongNoThem> {
  const kq: Record<string, CongNoThem> = {}
  for (const p of phieu) {
    if (!p.KhachHangId) continue
    const c = (kq[p.KhachHangId] ??= { TenKhach: p.TenKhach, NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 })
    c.NoTien += p.TT.GhiNo
    for (const v of p.Vo) {
      // Vỏ dư: phiếu từ 14/12/2026 ghi rõ phần trừ nợ (TraNoVo) và phần hoàn cọc;
      // phiếu cũ không có → dư trừ hết vào nợ.
      const du = v.TraNoVo ?? Math.max(0, v.VoThu - soGiao(p, v.SanPhamId))
      const no = v.NoVo - du
      if (no !== 0) c.NoVo = voMap(tongVo(c.NoVo) + no)
      const coc = v.CocVo - (v.HoanCocVo ?? 0) // + thu cọc, − hoàn cọc
      if (coc !== 0) {
        c.CocVo = voMap(tongVo(c.CocVo) + coc)
        c.TienCoc += coc * v.GiaCocVo
      }
    }
  }
  return kq
}

/** Cộng hai bảng theo sản phẩm. */
export function cong(a: TheoSp = {}, b: TheoSp = {}): TheoSp {
  const kq: TheoSp = { ...a }
  for (const [k, v] of Object.entries(b)) kq[k] = (kq[k] ?? 0) + v
  return kq
}

/**
 * Có bắt buộc đếm không. Vicky chốt: để lại trên xe mà chuyến SAU khác tổ thì
 * phải đếm. Trả về kho thì luôn đếm (kho nhận lại hàng).
 * `toSau` = uid tổ xe chuyến kế tiếp của xe (null = chưa có chuyến sau).
 */
export function batBuocDem(deLai: boolean, toNay: string[], toSau: string[] | null): boolean {
  if (!deLai) return true
  if (!toSau) return true // chưa biết ai chạy tiếp — đếm cho chắc
  const a = [...toNay].sort().join(","), b = [...toSau].sort().join(",")
  return a !== b
}
