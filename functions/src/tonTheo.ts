// TỒN CHUNG (17/12/2026, Vicky): "Hàng khuyến mãi (Lavie Kiềm Vòi 18,5L)" là
// một sản phẩm riêng trên đơn / hoá đơn (giá 0, tên riêng) nhưng về vật lý là
// CHÍNH bình Lavie đó. SanPham.TonTheo = id sản phẩm gốc → mọi chỗ tính tồn
// (TonKho, TrenXe, phiếu xuất, chốt chuyến, màn tồn kho) quy về mã gốc.
// Chứng từ bán (đơn, phiếu giao, hoá đơn) vẫn giữ mã KM để in đúng tên + giá.
//
// Chỉ MỘT tầng: gốc không được tự trỏ tiếp (trỏ vòng / chuỗi → bỏ qua, dùng
// tồn riêng như cũ). Dùng chung app + máy chủ.

export type BangTon = Record<string, string>
export type TheoSp = Record<string, number>

/** { mã KM: mã gốc } từ danh mục. Gốc phải có thật và không tự trỏ tiếp. */
export function lapBangTon(sp: { id: string; TonTheo?: unknown }[]): BangTon {
  const co = new Map(sp.map((s) => [s.id, s]))
  const kq: BangTon = {}
  for (const s of sp) {
    const g = s.TonTheo
    if (typeof g !== "string" || !g || g === s.id) continue
    const goc = co.get(g)
    if (!goc || (typeof goc.TonTheo === "string" && goc.TonTheo)) continue
    kq[s.id] = g
  }
  return kq
}

/** Mã dùng để tính tồn. */
export const idTon = (b: BangTon, id: string) => b[id] ?? id

/** Gộp map theo sản phẩm về mã tồn (cộng dồn). Bỏ khoá bằng 0 không đổi gì. */
export function gopTheoTon(m: TheoSp | undefined, b: BangTon): TheoSp {
  const kq: TheoSp = {}
  for (const [k, n] of Object.entries(m ?? {})) {
    const g = idTon(b, k)
    kq[g] = (kq[g] ?? 0) + n
  }
  return kq
}

/** Đổi mã các dòng về mã tồn (không gộp dòng — để hàm tính tồn tự cộng). */
export function dongTheoTon<T extends { SanPhamId: string }>(dong: T[], b: BangTon): T[] {
  return dong.map((d) => (b[d.SanPhamId] ? { ...d, SanPhamId: b[d.SanPhamId] } : d))
}
