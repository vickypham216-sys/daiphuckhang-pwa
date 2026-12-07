// VỎ CHUNG (Vicky chốt 07/12/2026): mọi bình có vỏ dùng chung MỘT loại vỏ —
// NCC nhận lẫn vỏ các hãng, nên kho vỏ, vỏ trên xe, khách nợ vỏ, nợ vỏ NCC
// chỉ còn một con số. Không có cọc vỏ.
//
// Các bảng vỏ vẫn là map { khoá: số } (giữ được dữ liệu cũ theo từng sản phẩm);
// khoá mới luôn là VO. Đọc thì CỘNG MỌI KHOÁ (dữ liệu cũ tự gộp), ghi thì
// gopVo() để map về một khoá.
// Dùng chung app + máy chủ (không import Node/Firebase).

export const VO = 'VO'
export const TEN_VO = 'Vỏ'
export type TheoSp = Record<string, number>

/** Tổng mọi khoá — số vỏ thật, kể cả dữ liệu cũ ghi theo từng sản phẩm. */
export const tongVo = (m?: TheoSp | null): number => Object.values(m ?? {}).reduce((s, n) => s + (n || 0), 0)

/** Map vỏ về đúng một khoá VO (0 → rỗng). */
export const voMap = (n: number): TheoSp => (n ? { [VO]: n } : {})

/** Gộp mọi khoá (dữ liệu cũ) về khoá VO. */
export const gopVo = (m?: TheoSp | null): TheoSp => voMap(tongVo(m))

/** Số hàng có vỏ trong các dòng (giao / nhập). */
export const soCoVo = (dong: { CoVo?: boolean; SoLuong: number }[]): number =>
  dong.reduce((s, d) => s + (d.CoVo ? d.SoLuong : 0), 0)
