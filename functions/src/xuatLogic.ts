// Xuất kho theo chuyến — phép tính thuần, để test.
//
// Vicky chốt 20/11/2026: thủ kho xuất SỐ THỰC (có thể > tổng đơn: hàng dư để
// bán dọc đường); tài xế bấm "Đã nhận đủ hàng" làm bằng chứng nhận.
//
// Hàng trên xe tính theo XE (TrenXe/{xeId}), chạy liên tục qua các chuyến —
// vì giữa 2 chuyến có thể để lại hàng trên xe (BOI_CANH "tuỳ chuyến").

export interface DongXuat {
  SanPhamId: string
  Ten: string
  DonVi: string
  CoVo: boolean
  SoLuong: number
  /** Tổng theo đơn của chuyến — để biết bao nhiêu là hàng dư. */
  TheoDon: number
}

const soNguyen = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n)

/** Đọc dòng xuất từ app (chỉ lấy SanPhamId + SoLuong; tên/CoVo máy chủ tự lấy). */
export function docDongXuat(vao: unknown): { SanPhamId: string; SoLuong: number }[] | string {
  if (!Array.isArray(vao)) return "Dữ liệu xuất không hợp lệ."
  const kq: { SanPhamId: string; SoLuong: number }[] = []
  const daCo = new Set<string>()
  for (const x of vao as Record<string, unknown>[]) {
    if (typeof x?.SanPhamId !== "string" || !x.SanPhamId) return "Dòng xuất thiếu mã sản phẩm."
    if (daCo.has(x.SanPhamId)) return "Một sản phẩm bị lặp hai dòng."
    daCo.add(x.SanPhamId)
    if (!soNguyen(x.SoLuong) || x.SoLuong < 0 || x.SoLuong > 100_000) return "Số lượng xuất phải là số nguyên không âm."
    if (x.SoLuong > 0) kq.push({ SanPhamId: x.SanPhamId, SoLuong: x.SoLuong })
  }
  if (kq.length === 0) return "Phiếu xuất chưa có hàng nào."
  if (kq.length > 50) return "Phiếu xuất quá 50 dòng."
  return kq
}

/** Tổng số lượng theo sản phẩm từ các đơn (bỏ đơn huỷ). */
export function tongTheoSanPham(don: { TrangThai: string; Dong: { SanPhamId: string; SoLuong: number }[] }[]): Record<string, number> {
  const kq: Record<string, number> = {}
  for (const d of don) {
    if (d.TrangThai === "Huy") continue
    for (const x of d.Dong) kq[x.SanPhamId] = (kq[x.SanPhamId] ?? 0) + x.SoLuong
  }
  return kq
}

/** Tồn kho sau khi xuất, hoặc lỗi khi kho không đủ hàng đầy. */
export function tinhXuat(dong: { SanPhamId: string; Ten: string; SoLuong: number }[], tonDay: Record<string, number>): Record<string, number> | string {
  const kq: Record<string, number> = {}
  for (const d of dong) {
    const co = tonDay[d.SanPhamId] ?? 0
    if (d.SoLuong > co) return `${d.Ten}: kho chỉ còn ${co}, không xuất ${d.SoLuong} được.`
    kq[d.SanPhamId] = co - d.SoLuong
  }
  return kq
}

/** Cộng hàng vào xe. `hang` = hàng đầy trên xe theo sản phẩm. */
export function congLenXe(hang: Record<string, number>, dong: { SanPhamId: string; SoLuong: number }[], dau = 1): Record<string, number> {
  const kq = { ...hang }
  for (const d of dong) kq[d.SanPhamId] = (kq[d.SanPhamId] ?? 0) + dau * d.SoLuong
  return kq
}

// ── BỎ BƯỚC XUẤT KHO / NHẬN HÀNG (Vicky 10/12/2026) ─────────────────────
// Tài xế bấm Giao lần đầu → máy chủ tự lập phiếu xuất = tổng theo đơn của chuyến
// (TuDong). Hàng thực lên xe không ai ghi, nên khi chốt chuyến (kho đếm hàng về)
// sửa lại phiếu xuất theo số đếm: số thực lên xe = số tự tính + (đếm − phải có).

/** Tồn kho sau khi xuất TỰ ĐỘNG: không chặn khi kho thiếu (cho âm), trả kèm cảnh báo. */
export function tinhXuatTuDong(dong: { SanPhamId: string; Ten: string; SoLuong: number }[], tonDay: Record<string, number>) {
  const ton: Record<string, number> = {}
  const canhBao: string[] = []
  for (const d of dong) {
    const co = tonDay[d.SanPhamId] ?? 0
    ton[d.SanPhamId] = co - d.SoLuong
    if (d.SoLuong > co) canhBao.push(`${d.Ten}: sổ kho còn ${co}, chuyến lấy ${d.SoLuong}`)
  }
  return { ton, canhBao }
}

/**
 * Chốt chuyến xuất tự động: chỉnh dòng phiếu xuất theo phần đếm lệch (`chinh` = đếm − phải có).
 * Sản phẩm mới (có trên xe mà phiếu không có) thêm dòng TheoDon 0. Không để số âm.
 */
export function apChinhXuat(dong: DongXuat[], chinh: Record<string, number>, tenSp: (id: string) => { Ten: string; DonVi: string; CoVo: boolean }): DongXuat[] {
  const kq = dong.map((d) => ({ ...d }))
  for (const [id, n] of Object.entries(chinh)) {
    if (!n) continue
    const d = kq.find((x) => x.SanPhamId === id)
    if (d) d.SoLuong = Math.max(0, d.SoLuong + n)
    else if (n > 0) kq.push({ SanPhamId: id, ...tenSp(id), SoLuong: n, TheoDon: 0 })
  }
  return kq
}

/**
 * Chuyến tự huỷ khi mọi đơn đã huỷ (Vicky 10/12/2026). Chỉ chuyến CHƯA bắt đầu
 * (LapKeHoach): đã xuất kho / đang giao thì hàng đã rời kho, phải về kho chốt.
 */
export function chuyenNenTuHuy(trangThai: string, trangThaiDon: (string | undefined)[], soPhieuGiao: number): boolean {
  return trangThai === "LapKeHoach" && trangThaiDon.length > 0 && soPhieuGiao === 0 && trangThaiDon.every((t) => t === "Huy")
}

/**
 * Thêm đơn vào chuyến ĐANG CHẠY (30/12/2026, Vicky): thủ kho lên thiếu đơn nhưng hàng đã chất lên xe.
 * `can` = số cần theo mã tồn gốc. layKho = true: hàng lấy thêm từ kho (phiếu xuất + , TheoDon +).
 * false: hàng đã nằm trong số xuất cho xe (hàng dư) — chỉ TheoDon +.
 */
export function themVaoXuat(dong: DongXuat[], can: Record<string, number>, layKho: boolean, tenSp: (id: string) => { Ten: string; DonVi: string; CoVo: boolean }): DongXuat[] {
  const kq = dong.map((d) => ({ ...d }))
  for (const [id, n] of Object.entries(can)) {
    if (n <= 0) continue
    const d = kq.find((x) => x.SanPhamId === id)
    if (d) { d.TheoDon = (d.TheoDon ?? 0) + n; if (layKho) d.SoLuong += n }
    else if (layKho) kq.push({ SanPhamId: id, ...tenSp(id), SoLuong: n, TheoDon: n })
  }
  return kq
}

/** Hàng dư trên xe = còn trên xe − các đơn trong chuyến chưa giao. Thiếu mặt hàng nào thì trả về lỗi. */
export function thieuHangDu(con: Record<string, number>, chuaGiao: Record<string, number>, can: Record<string, number>, ten: (id: string) => string): string | null {
  for (const [id, n] of Object.entries(can)) {
    const du = Math.max(0, (con[id] ?? 0) - (chuaGiao[id] ?? 0))
    if (n > du) return `${ten(id)}: sổ chỉ ghi dư ${du} trên xe, đơn cần ${n}. Nếu hàng đã chất thêm từ kho thì chọn "Lấy thêm từ kho".`
  }
  return null
}
