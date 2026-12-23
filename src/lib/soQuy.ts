// SỔ QUỸ (07/12/2026, theo Mia) — hai quỹ: TIỀN MẶT (két) và CHUYỂN KHOẢN
// (tài khoản công ty). Hàm thuần; test: scripts/kiemTraSoQuy.ts.
//
// KHÔNG LƯU SỐ DƯ. Số dư cộng lại từ chứng từ mỗi lần mở:
//     tồn quỹ = số dư đầu kỳ + Σ thu − Σ chi
// Thêm một document "số dư" là thêm một chỗ để lệch với chứng từ, và khi lệch
// thì không ai biết bên nào đúng.
//
// SỐ DƯ ĐẦU KỲ BẮT BUỘC. Không khai thì con số chỉ là "đã thu bao nhiêu từ lúc
// có sổ", không phải tiền đang có — màn hình phải nói rõ.
//
// TIỀN TỪ ĐÂU RA, ĐI ĐÂU (ĐPK):
//   THU  tiền mặt  Chuyen.NopTien đã nộp — đúng SỐ KẾ TOÁN ĐẾM ĐƯỢC (SoNhan),
//                  ngày = lúc xác nhận. Tiền mặt tài xế thu ngoài đường KHÔNG
//                  vào két lúc giao: còn trong túi tài xế tới khi nộp.
//                  PhieuThu Nguon VanPhong: TienMat (kế toán thu tận tay).
//       chuyển khoản  PhieuGiao / PhieuThu có CK đã xác nhận (DaXacNhan) —
//                  "Chờ xác nhận" / "Không thấy" chưa phải tiền.
//   CHI  tiền mặt / CK  ChiPhi theo HinhThuc (phiếu cũ không có = tiền mặt).
//                  PhieuThu VanPhong: TienHoanCoc (trả cọc vỏ cho khách, tiền mặt).
//   CẢ HAI  KiemQuy — chênh lệch đếm thật vs sổ: thừa = thu, thiếu = chi; mỗi
//                  quỹ một dòng riêng (hai quỹ có thể lệch ngược chiều).
//   CHI  trả NCC  PhieuNhap.TraTienMat / TraChuyenKhoan (trả ngay lúc nhập, ngày
//                  = ngày nhập) + TraNCC (trả sau). Từ 07/12/2026.
//   THU  NopBu — tài xế nộp bù tiền thiếu (tiền mặt, ngày nộp). Từ 23/12/2026.
//   THU  ThuNCC — NCC trả lại tiền (trả dư vỏ / trả dư tiền). Từ 08/12/2026.

export type Quy = 'TienMat' | 'ChuyenKhoan'
export type LoaiCT = 'NopTien' | 'NopBu' | 'GiaoCK' | 'ThuNo' | 'HoanCoc' | 'ChiPhi' | 'TraNCC' | 'ThuNCC' | 'KiemQuy'

export const TEN_LOAI: Record<LoaiCT, string> = {
  NopTien: 'Tài xế nộp tiền', NopBu: 'Tài xế nộp bù', GiaoCK: 'Khách chuyển khoản', ThuNo: 'Thu nợ', HoanCoc: 'Hoàn cọc vỏ', ChiPhi: 'Chi phí', TraNCC: 'Trả nhà cung cấp', ThuNCC: 'NCC trả lại tiền', KiemQuy: 'Kiểm quỹ',
}
export const TEN_QUY: Record<Quy, string> = { TienMat: 'Tiền mặt', ChuyenKhoan: 'Chuyển khoản' }

export interface DongSoQuy {
  Ma: string; Loai: LoaiCT
  /** Ngày VN 'YYYY-MM-DD'. */
  Ngay: string
  /** Thứ tự trong ngày (ms) — 0 nếu không biết. */
  Luc: number
  DienGiai: string; Quy: Quy
  /** Dương = thu, âm = chi. */
  SoTien: number
}

export interface DauKy { TienMat: number; ChuyenKhoan: number; TuNgay: string }

type Ms = { toMillis(): number } | null | undefined
const ms = (t: Ms) => t?.toMillis?.() ?? 0
/** Timestamp → ngày giờ VN. */
export const ngayCuaMs = (n: number) => new Date(n + 7 * 3600_000).toISOString().slice(0, 10)

export interface NguonSoQuy {
  chuyen: { id: string; BienSo?: string; SoChuyen?: number; Ngay?: string; NopTien?: { TrangThai?: string; SoNhan?: number; Luc?: Ms; TenNguoi?: string } }[]
  giao: { id: string; Ngay: string; TenKhach?: string; BienSo?: string; TT?: { ChuyenKhoan?: number }; CK?: { TrangThai?: string; Luc?: Ms } | null; TaoLuc?: Ms }[]
  thu: { id: string; Ngay?: string; Nguon?: string; TenKhach?: string; TienMat?: number; ChuyenKhoan?: number; TienHoanCoc?: number; CK?: { TrangThai?: string } | null; TaoLuc?: Ms }[]
  chiPhi: { id: string; Ngay: string; Nhom: string; SoTien: number; HinhThuc?: string; GhiChu?: string | null; BienSo?: string | null; TenNhanVien?: string | null; TaoLuc?: Ms }[]
  kiem: { id: string; Ngay: string; ChenhLechTienMat: number; ChenhLechChuyenKhoan: number; Luc?: Ms }[]
  /** Tuỳ chọn (test cũ không phải khai). */
  nhap?: { id: string; Ngay: string; TenNCC?: string; TraTienMat?: number; TraChuyenKhoan?: number; TaoLuc?: Ms }[]
  traNCC?: { id: string; Ngay: string; TenNCC?: string; TienMat: number; ChuyenKhoan: number; GhiChu?: string | null; TaoLuc?: Ms }[]
  thuNCC?: { id: string; Ngay: string; TenNCC?: string; TienMat: number; ChuyenKhoan: number; GhiChu?: string | null; TaoLuc?: Ms }[]
  nopBu?: { id: string; Ngay: string; HoTen?: string; SoTien: number; GhiChu?: string | null; Huy?: boolean; TaoLuc?: Ms }[]
  tenNhom: (ma: string) => string
}

/** Mọi dòng sổ quỹ từ chứng từ (chưa lọc kỳ). */
export function dungSoQuy(n: NguonSoQuy): DongSoQuy[] {
  const d: DongSoQuy[] = []
  const them = (x: Omit<DongSoQuy, 'SoTien'>, so: number) => { if (Number.isFinite(so) && so !== 0) d.push({ ...x, SoTien: so }) }

  for (const c of n.chuyen) {
    const nt = c.NopTien
    if (nt?.TrangThai !== 'DaNop') continue
    const luc = ms(nt.Luc)
    // Đang chờ máy chủ gắn giờ (vừa bấm) → tạm lấy ngày chuyến.
    const ngay = luc ? ngayCuaMs(luc) : c.Ngay ?? ''
    them({ Ma: c.id, Loai: 'NopTien', Ngay: ngay, Luc: luc, Quy: 'TienMat', DienGiai: `${c.BienSo ?? ''} C${c.SoChuyen ?? ''} nộp tiền mặt${nt.TenNguoi ? ` — ${nt.TenNguoi} nhận` : ''}` }, nt.SoNhan ?? 0)
  }
  // Nộp bù khoản thiếu của chuyến cũ: vào két NGÀY NỘP BÙ (không sửa số đã nhận của chuyến).
  for (const b of n.nopBu ?? [])
    if (!b.Huy) them({ Ma: b.id, Loai: 'NopBu', Ngay: b.Ngay, Luc: ms(b.TaoLuc), Quy: 'TienMat', DienGiai: `${b.HoTen ?? ''} nộp bù tiền thiếu${b.GhiChu ? ` · ${b.GhiChu}` : ''}` }, b.SoTien)
  for (const p of n.giao) {
    if (p.CK?.TrangThai !== 'DaXacNhan') continue
    them({ Ma: p.id, Loai: 'GiaoCK', Ngay: p.Ngay, Luc: ms(p.TaoLuc), Quy: 'ChuyenKhoan', DienGiai: `${p.TenKhach ?? ''} — giao hàng${p.BienSo ? ` (${p.BienSo})` : ''}` }, p.TT?.ChuyenKhoan ?? 0)
  }
  for (const p of n.thu) {
    const ngay = p.Ngay ?? (ms(p.TaoLuc) ? ngayCuaMs(ms(p.TaoLuc)) : '')
    if (!ngay) continue
    const goc = { Ma: p.id, Ngay: ngay, Luc: ms(p.TaoLuc) }
    if (p.CK?.TrangThai === 'DaXacNhan') them({ ...goc, Loai: 'ThuNo', Quy: 'ChuyenKhoan', DienGiai: `${p.TenKhach ?? ''} — trả nợ` }, p.ChuyenKhoan ?? 0)
    // Tiền mặt tài xế thu nợ: vào két qua NopTien của chuyến, KHÔNG cộng ở đây.
    if (p.Nguon === 'VanPhong') {
      them({ ...goc, Loai: 'ThuNo', Quy: 'TienMat', DienGiai: `${p.TenKhach ?? ''} — trả nợ tại văn phòng` }, p.TienMat ?? 0)
      them({ ...goc, Loai: 'HoanCoc', Quy: 'TienMat', DienGiai: `${p.TenKhach ?? ''} — hoàn cọc vỏ` }, -(p.TienHoanCoc ?? 0))
    }
  }
  for (const c of n.chiPhi) {
    const quy: Quy = c.HinhThuc === 'ChuyenKhoan' ? 'ChuyenKhoan' : 'TienMat'
    them({ Ma: c.id, Loai: 'ChiPhi', Ngay: c.Ngay, Luc: ms(c.TaoLuc), Quy: quy,
      DienGiai: [n.tenNhom(c.Nhom), c.BienSo, c.TenNhanVien, c.GhiChu].filter(Boolean).join(' · ') }, -Math.abs(c.SoTien))
  }
  for (const p of n.nhap ?? []) {
    const goc = { Ma: p.id, Loai: 'TraNCC' as const, Ngay: p.Ngay, Luc: ms(p.TaoLuc), DienGiai: `${p.TenNCC ?? ''} — trả lúc nhập hàng` }
    them({ ...goc, Quy: 'TienMat' }, -(p.TraTienMat ?? 0))
    them({ ...goc, Quy: 'ChuyenKhoan' }, -(p.TraChuyenKhoan ?? 0))
  }
  for (const t of n.traNCC ?? []) {
    const goc = { Ma: t.id, Loai: 'TraNCC' as const, Ngay: t.Ngay, Luc: ms(t.TaoLuc), DienGiai: [t.TenNCC, t.GhiChu].filter(Boolean).join(' · ') }
    them({ ...goc, Quy: 'TienMat' }, -t.TienMat)
    them({ ...goc, Quy: 'ChuyenKhoan' }, -t.ChuyenKhoan)
  }
  for (const t of n.thuNCC ?? []) {
    const goc = { Ma: t.id, Loai: 'ThuNCC' as const, Ngay: t.Ngay, Luc: ms(t.TaoLuc), DienGiai: [t.TenNCC, t.GhiChu].filter(Boolean).join(' · ') }
    them({ ...goc, Quy: 'TienMat' }, t.TienMat)
    them({ ...goc, Quy: 'ChuyenKhoan' }, t.ChuyenKhoan)
  }
  for (const k of n.kiem) {
    const goc = { Ma: k.id, Loai: 'KiemQuy' as const, Ngay: k.Ngay, Luc: ms(k.Luc) }
    them({ ...goc, Quy: 'TienMat', DienGiai: k.ChenhLechTienMat > 0 ? 'Kiểm quỹ: tiền mặt thừa' : 'Kiểm quỹ: tiền mặt thiếu' }, k.ChenhLechTienMat)
    them({ ...goc, Quy: 'ChuyenKhoan', DienGiai: k.ChenhLechChuyenKhoan > 0 ? 'Kiểm quỹ: tài khoản thừa' : 'Kiểm quỹ: tài khoản thiếu' }, k.ChenhLechChuyenKhoan)
  }
  return d
}

const cuTruoc = (a: DongSoQuy, b: DongSoQuy) => (a.Ngay < b.Ngay ? -1 : a.Ngay > b.Ngay ? 1 : a.Luc - b.Luc)

export interface DongKy extends DongSoQuy { TonSau: number }
export interface SoQuyKy { dauKy: number; thu: number; chi: number; cuoiKy: number; dong: DongKy[] }

/**
 * Sổ một kỳ [tu, den] của một quỹ (hoặc cả hai). Chỉ tính chứng từ TỪ mốc đầu kỳ.
 * Quỹ đầu kỳ của kỳ xem = số dư đã khai + phát sinh từ mốc tới TRƯỚC `tu`.
 * Dòng trả về: mới → cũ, mỗi dòng có tồn quỹ sau nó.
 */
export function soQuyTheoKy(tatCa: DongSoQuy[], dk: DauKy, quy: Quy | 'tatca', tu: string, den: string): SoQuyKy {
  const ds = tatCa.filter((d) => d.Ngay >= dk.TuNgay && (quy === 'tatca' || d.Quy === quy)).sort(cuTruoc)
  const tu2 = tu < dk.TuNgay ? dk.TuNgay : tu
  let ton = (quy === 'tatca' ? dk.TienMat + dk.ChuyenKhoan : dk[quy]) + ds.filter((d) => d.Ngay < tu2).reduce((s, d) => s + d.SoTien, 0)
  const dauKy = ton
  let thu = 0, chi = 0
  const dong: DongKy[] = []
  for (const d of ds) {
    if (d.Ngay < tu2 || d.Ngay > den) continue
    ton += d.SoTien
    if (d.SoTien > 0) thu += d.SoTien; else chi -= d.SoTien
    dong.push({ ...d, TonSau: ton })
  }
  return { dauKy, thu, chi, cuoiKy: ton, dong: dong.reverse() }
}

/** Số dư hiện tại từng quỹ (từ mốc đầu kỳ tới hết). */
export function soDuHienTai(tatCa: DongSoQuy[], dk: DauKy): Record<Quy, number> {
  const r = { TienMat: dk.TienMat, ChuyenKhoan: dk.ChuyenKhoan }
  for (const d of tatCa) if (d.Ngay >= dk.TuNgay) r[d.Quy] += d.SoTien
  return r
}

/** Chênh lệch kiểm quỹ: ô bỏ trống = không kiểm quỹ đó (lệch 0). */
export function tinhKiemQuy(dem: { TienMat: number | null; ChuyenKhoan: number | null }, theoSo: Record<Quy, number>) {
  const dTM = dem.TienMat ?? theoSo.TienMat, dCK = dem.ChuyenKhoan ?? theoSo.ChuyenKhoan
  return { DemTienMat: dTM, DemChuyenKhoan: dCK, TheoSoTienMat: theoSo.TienMat, TheoSoChuyenKhoan: theoSo.ChuyenKhoan,
    ChenhLechTienMat: dTM - theoSo.TienMat, ChenhLechChuyenKhoan: dCK - theoSo.ChuyenKhoan }
}
