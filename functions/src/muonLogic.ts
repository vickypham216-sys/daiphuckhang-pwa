// HÀNG MƯỢN NCC (26/12/2026, Vicky). Hai kiểu nhận hàng:
//   MUA  (vd NPP Lavie): trả vỏ rỗng mỗi lần giao, thiếu / dư vỏ cuối tháng quy ra tiền.
//   MƯỢN (vd Lavie B2B, Ngọc An Phát, Trường Phát): sau này trả lại BÌNH ĐẦY (nước + vỏ).
// Dòng phiếu nhập có Muon = true: vào kho như hàng mua, nhưng không tính tiền, không trả vỏ,
// không ghi nợ vỏ. Thay vào đó cộng sổ "đang mượn" HangMuonNCC/{ncc}.Hang = { sản phẩm: số }.
// Trả: phiếu PhieuTraMuon — kho đầy −, đang mượn −. Trả đúng loại đã mượn.
// Cuối tháng không có hàng trả: QuyMuonNCC — đang mượn −, nợ tiền NCC +, kho GIỮ NGUYÊN (bình thành hàng mua). Hàm thuần, test: muonLogic.test.ts.

export type Hang = Record<string, number>
export interface DongMuon { SanPhamId: string; Ten: string; SoLuong: number; Muon?: boolean }
export interface DongTra { SanPhamId: string; Ten: string; SoLuong: number }

/** Bỏ khoá bằng 0. */
export const gonHang = (h: Hang): Hang => Object.fromEntries(Object.entries(h).filter(([, n]) => n !== 0))
export const tongHang = (h?: Hang | null) => Object.values(h ?? {}).reduce((s, n) => s + n, 0)

/** Sổ đang mượn (theo NCC) sau khi áp / đảo các phiếu nhập. Lỗi khi hàng mượn của phiếu đã trả lại NCC. */
export function apMuon(so: Record<string, Hang>, phieu: { NCCId: string; Dong: DongMuon[]; dau: 1 | -1 }[]): Record<string, Hang> | string {
  const kq: Record<string, Hang> = Object.fromEntries(Object.entries(so).map(([k, h]) => [k, { ...h }]))
  const ten: Record<string, string> = {}
  for (const p of phieu) for (const d of p.Dong) {
    if (!d.Muon) continue
    ten[d.SanPhamId] = d.Ten
    const h = (kq[p.NCCId] ??= {})
    h[d.SanPhamId] = (h[d.SanPhamId] ?? 0) + p.dau * d.SoLuong
  }
  for (const [ncc, h] of Object.entries(kq)) for (const [sp, n] of Object.entries(h))
    if (n < 0 && n < (so[ncc]?.[sp] ?? 0)) return `${ten[sp] ?? sp}: đã trả lại NCC (hoặc quy ra tiền) ${-n} rồi, không bớt số mượn được. Huỷ phiếu trả / phiếu quy tiền trước.`
  return Object.fromEntries(Object.entries(kq).map(([k, h]) => [k, gonHang(h)]))
}

/** Đọc các dòng trả từ app (dòng 0 bỏ qua). */
export function docDongTra(vao: unknown): DongTra[] | string {
  if (!Array.isArray(vao) || vao.length > 50) return "Phiếu trả không hợp lệ."
  const kq: DongTra[] = []
  for (const x of vao as Record<string, unknown>[]) {
    if (typeof x?.SanPhamId !== "string" || !x.SanPhamId || kq.some((d) => d.SanPhamId === x.SanPhamId)) return "Phiếu trả không hợp lệ."
    const n = x.SoLuong
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return "Số trả phải là số nguyên không âm."
    if (n > 0) kq.push({ SanPhamId: x.SanPhamId, Ten: typeof x.Ten === "string" ? x.Ten : "?", SoLuong: n })
  }
  return kq.length ? kq : "Chưa nhập số bình trả."
}

/** Trả bình đầy cho NCC: bớt kho và bớt sổ đang mượn. */
export function tinhTraMuon(muon: Hang, day: Hang, dong: DongTra[]): { Muon: Hang; Day: Hang } | string {
  const M = { ...muon }, D = { ...day }
  for (const d of dong) {
    const co = M[d.SanPhamId] ?? 0, kho = D[d.SanPhamId] ?? 0
    if (d.SoLuong > co) return `${d.Ten}: chỉ đang mượn ${Math.max(0, co)}, không trả ${d.SoLuong} được.`
    if (d.SoLuong > kho) return `${d.Ten}: kho chỉ còn ${kho} bình đầy, không đủ ${d.SoLuong} để trả.`
    M[d.SanPhamId] = co - d.SoLuong
    D[d.SanPhamId] = kho - d.SoLuong
  }
  return { Muon: gonHang(M), Day: D }
}

export interface DongQuy { SanPhamId: string; Ten: string; SoLuong: number; DonGia: number }

/** Dòng quy ra tiền từ app: số bình + giá mỗi bình (gồm nước và vỏ). Dòng 0 bỏ qua. */
export function docDongQuy(vao: unknown): DongQuy[] | string {
  const d = docDongTra(vao)
  if (typeof d === "string") return d === "Chưa nhập số bình trả." ? "Chưa nhập số bình quy ra tiền." : d.replace("Số trả", "Số quy")
  const kq: DongQuy[] = []
  for (const x of d) {
    const g = (vao as { SanPhamId: string; DonGia?: unknown }[]).find((v) => v.SanPhamId === x.SanPhamId)!.DonGia
    if (typeof g !== "number" || !Number.isInteger(g) || g <= 0 || g > 10_000_000) return `${x.Ten}: nhập giá mỗi bình.`
    kq.push({ ...x, DonGia: g })
  }
  return kq
}

/** Quy hàng mượn còn lại ra tiền: bớt sổ mượn, tiền cộng vào nợ NCC. */
export function tinhQuyMuon(muon: Hang, dong: DongQuy[]): { Muon: Hang; Tien: number } | string {
  const M = { ...muon }
  for (const d of dong) {
    const co = M[d.SanPhamId] ?? 0
    if (d.SoLuong > co) return `${d.Ten}: chỉ đang mượn ${Math.max(0, co)}, không quy ${d.SoLuong} được.`
    M[d.SanPhamId] = co - d.SoLuong
  }
  return { Muon: gonHang(M), Tien: dong.reduce((s, d) => s + d.SoLuong * d.DonGia, 0) }
}

/** Ba ngày cuối tháng (yyyy-mm-dd) — lúc nhắc trả hàng hoặc quy ra tiền. */
export function cuoiThang(ngay: string): boolean {
  const [y, m, d] = ngay.split("-").map(Number)
  return d > new Date(Date.UTC(y, m, 0)).getUTCDate() - 3
}
