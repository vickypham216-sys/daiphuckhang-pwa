// Xuất huỷ / vỡ (Admin, Vicky chốt 07/12/2026) — phép tính thuần, để test.
//
// Một phiếu huỷ gồm:
//   - Dòng hàng đầy bị huỷ (vỡ, hỏng, hết hạn…): Day[sp] −= SoLuong.
//     Sản phẩm có vỏ mà VỎ CÒN DÙNG ĐƯỢC (vd nước hỏng, bình nguyên) → đánh
//     dấu GiuVo: vỏ rỗng kho += SoLuong. Không đánh dấu = mất luôn vỏ.
//   - VoHong: vỏ rỗng trong kho bị vỡ / hỏng → vỏ rỗng kho −= VoHong.
// Không cho kho âm. Phiếu là SỔ GỐC, không sửa — nhầm thì đặt tồn lại (có vết).

export const LY_DO_HUY = ["Vỡ", "Hỏng / rò rỉ", "Hết hạn", "Khác"] as const
export type LyDoHuy = (typeof LY_DO_HUY)[number]

export interface DongHuy {
  SanPhamId: string
  Ten: string
  DonVi: string
  CoVo: boolean
  SoLuong: number
  /** Vỏ còn dùng được → cộng vào vỏ rỗng kho (chỉ hàng có vỏ). */
  GiuVo: boolean
}

export interface PhieuHuyVao { Dong: DongHuy[]; VoHong: number; LyDo: LyDoHuy; GhiChu: string }

const nguyenDuong = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0
const nguyenKhongAm = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0

/** Đọc + làm sạch dữ liệu app gửi. Trả phiếu hoặc chuỗi lỗi tiếng Việt. */
export function docPhieuHuy(vao: unknown): PhieuHuyVao | string {
  const x = (vao ?? {}) as Record<string, unknown>
  const dongVao = x.Dong ?? []
  if (!Array.isArray(dongVao) || dongVao.length > 50) return "Danh sách hàng huỷ không hợp lệ."
  const VoHong = x.VoHong ?? 0
  if (!nguyenKhongAm(VoHong)) return "Số vỏ rỗng hỏng không hợp lệ."
  const LyDo = x.LyDo as LyDoHuy
  if (!LY_DO_HUY.includes(LyDo)) return "Chọn lý do huỷ."
  const GhiChu = typeof x.GhiChu === "string" ? x.GhiChu.trim().slice(0, 300) : ""
  if (LyDo === "Khác" && !GhiChu) return "Lý do \"Khác\" — ghi rõ chuyện gì."
  const Dong: DongHuy[] = []
  const daCo = new Set<string>()
  for (const d of dongVao as Record<string, unknown>[]) {
    const ten = typeof d?.Ten === "string" ? d.Ten : "?"
    if (typeof d?.SanPhamId !== "string" || !d.SanPhamId) return "Dòng huỷ thiếu mã sản phẩm."
    if (daCo.has(d.SanPhamId)) return `${ten} bị lặp hai dòng.`
    daCo.add(d.SanPhamId)
    if (!nguyenDuong(d.SoLuong)) return `${ten}: số huỷ phải là số nguyên lớn hơn 0.`
    Dong.push({ SanPhamId: d.SanPhamId, Ten: ten, DonVi: typeof d.DonVi === "string" ? d.DonVi : "", CoVo: d.CoVo === true, SoLuong: d.SoLuong, GiuVo: d.GiuVo === true })
  }
  if (Dong.length === 0 && VoHong === 0) return "Phiếu huỷ chưa có gì."
  return { Dong, VoHong, LyDo, GhiChu }
}

/** Kho sau khi huỷ. `CoVo` của dòng phải lấy từ danh mục (máy chủ ghi đè trước khi gọi). */
export function tinhHuy(p: { Dong: DongHuy[]; VoHong: number }, kho: { Day: Record<string, number>; Vo: number }):
  { Day: Record<string, number>; Vo: number } | string {
  const Day = { ...kho.Day }
  let vo = kho.Vo
  for (const d of p.Dong) {
    const co = Day[d.SanPhamId] ?? 0
    if (d.SoLuong > co) return `${d.Ten}: kho chỉ có ${co} hàng đầy, không huỷ được ${d.SoLuong}.`
    Day[d.SanPhamId] = co - d.SoLuong
    if (d.GiuVo && d.CoVo) vo += d.SoLuong
  }
  if (p.VoHong > vo) return `Kho chỉ có ${vo} vỏ rỗng, không huỷ được ${p.VoHong} vỏ.`
  return { Day, Vo: vo - p.VoHong }
}

/** Vỏ rỗng kho thay đổi bao nhiêu (+ giữ vỏ, − vỏ hỏng) — báo cáo XNT dùng. */
export const voDoiTuHuy = (p: { Dong: { SoLuong: number; CoVo?: boolean; GiuVo?: boolean }[]; VoHong?: number }) =>
  p.Dong.reduce((s, d) => s + (d.GiuVo && d.CoVo ? d.SoLuong : 0), 0) - (p.VoHong ?? 0)
