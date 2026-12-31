// Hoá đơn = PhieuGiao (sổ gốc tài xế lập khi giao). Hàm thuần để test
// (scripts/kiemTraHoaDon.ts). So hoá đơn với đơn đặt: giao khác số đặt, bán
// khác giá đặt, không giao được → "lệch".

export interface DongHD { SanPhamId: string; Ten: string; DonVi: string; SoLuongDon: number; SoLuong: number; GiaDon: number; DonGia: number }
export interface VoHD { SanPhamId: string; Ten: string; VoThu: number; NoVo: number; CocVo: number; GiaCocVo: number; TraNoVo?: number; HoanCocVo?: number }
export interface HoaDon {
  /** Sửa hoá đơn (máy chủ ghi). */
  SoLanSua?: number
  TenNguoiSua?: string
  SuaLuc?: unknown
  Ngay: string
  ChuyenId: string
  BienSo: string
  SoChuyen: number
  DonId: string | null
  TaiCho: boolean
  /** Bán tại kho (22/12/2026): máy chủ ghi, không có đơn đặt, có sẵn mã HĐ. */
  TaiKho?: boolean
  MaHD?: string
  /** Hoá đơn VAT kế toán đã xuất bên phần mềm HĐĐT (22/12/2026). */
  /** Khách cần lấy VAT (tích lúc ra hoá đơn) + thông tin xuất gõ tay. */
  CanVAT?: boolean
  TTVat?: string | null
  HDVat?: { So: string; Ngay: string; TenNguoi?: string } | null
  KhachHangId: string | null
  TenKhach: string
  DiaChi: string
  /** Giao nhiều điểm cho khách của đại lý (17/12/2026) — chép từ đơn. */
  DiemGiao?: { Ten: string; SoDienThoai: string | null; DiaChi: string; Hang?: string | null }[] | null
  GiaoHo?: { Ten: string; SoDienThoai: string | null; DiaChi: string } | null
  Dong: DongHD[]
  Vo: VoHD[]
  TT: { TienMat: number; ChuyenKhoan: number; GhiNo: number }
  TienCoc?: number
  KhongGiao: boolean
  LyDoGiamGia?: string | null
  LyDoGiaoThieu?: string | null
  CK?: { TrangThai: 'ChoXacNhan' | 'DaXacNhan' | 'KhongThay'; NoiDung?: string } | null
  TaoBoi?: string
  TenNguoiTao: string
  GioMay?: number
  /** Tài xế ghi: khách báo đơn bị ghi sai so với khách đã đặt. */
  KhachBaoSai?: boolean
  KhachNoiDaDat?: string | null
  /** Ký nhận (15/12/2026): có ảnh ở ChuKy/{id}; không ký thì có lý do. */
  KyNhan?: boolean
  LyDoKhongKy?: string | null
  /** Ghi chú của tài xế lúc giao (17/12/2026). */
  GhiChuGiao?: string | null
}

/** Phiếu ghi bù cho ngày khác: giờ máy không phải giờ bán → đừng ghép giờ vào ngày của phiếu. */
export const ghiKhacNgay = (h: { Ngay: string; GioMay?: number }) =>
  !!h.GioMay && new Date(h.GioMay + 7 * 3600_000).toISOString().slice(0, 10) !== h.Ngay

/** Mã ngắn dễ đọc. Đơn đặt và hoá đơn của nó dùng chung id → chung đuôi. */
export const maHD = (id: string) => 'HĐ-' + id.slice(0, 6).toUpperCase()
export const maDH = (id: string) => 'ĐH-' + id.slice(0, 6).toUpperCase()

export interface DongSoSanh extends DongHD { thanhTien: number; lechSL: boolean; lechGia: boolean }

export function soSanh(h: Pick<HoaDon, 'Dong' | 'TaiCho' | 'KhongGiao' | 'KhachBaoSai'>) {
  const dong: DongSoSanh[] = h.Dong.map((d) => ({
    ...d,
    thanhTien: d.SoLuong * d.DonGia,
    lechSL: !h.TaiCho && d.SoLuong !== d.SoLuongDon,
    lechGia: d.SoLuong > 0 && d.DonGia !== d.GiaDon,
  }))
  const tienHang = dong.reduce((s, d) => s + d.thanhTien, 0)
  const tienDat = h.TaiCho ? null : h.Dong.reduce((s, d) => s + d.SoLuongDon * d.GiaDon, 0)
  return { dong, tienHang, tienDat, lech: h.KhongGiao || h.KhachBaoSai === true || dong.some((d) => d.lechSL || d.lechGia) }
}

/** Khách cần trả = tiền hàng + cọc. Đã trả = tiền mặt + chuyển khoản (CK "Không thấy" không tính). */
export function thanhToanHD(h: Pick<HoaDon, 'TT' | 'TienCoc' | 'CK'>, tienHang: number) {
  const ck = h.CK?.TrangThai === 'KhongThay' ? 0 : h.TT.ChuyenKhoan
  return { canTra: tienHang + (h.TienCoc ?? 0), daTra: h.TT.TienMat + ck, ghiNo: h.TT.GhiNo + (h.TT.ChuyenKhoan - ck) }
}

/** So dòng đơn lúc tạo với lúc giao: sản phẩm nào đã bị sửa số/giá, thêm, bớt. */
export function thayDoiDon(
  banDau: { SanPhamId: string; Ten: string; SoLuong: number; DonGia: number }[],
  hienTai: { SanPhamId: string; Ten: string; SoLuong: number; DonGia: number }[],
): string[] {
  const kq: string[] = []
  const cu = new Map(banDau.map((d) => [d.SanPhamId, d]))
  const moi = new Map(hienTai.map((d) => [d.SanPhamId, d]))
  for (const d of hienTai) {
    const c = cu.get(d.SanPhamId)
    if (!c) kq.push(`Thêm ${d.Ten} × ${d.SoLuong}`)
    else {
      if (c.SoLuong !== d.SoLuong) kq.push(`${d.Ten}: số ${c.SoLuong} → ${d.SoLuong}`)
      if (c.DonGia !== d.DonGia) kq.push(`${d.Ten}: giá ${c.DonGia.toLocaleString('vi-VN')} → ${d.DonGia.toLocaleString('vi-VN')}`)
    }
  }
  for (const c of banDau) if (!moi.has(c.SanPhamId)) kq.push(`Bỏ ${c.Ten} × ${c.SoLuong}`)
  return kq
}

export interface DongNguoiLenDon { ten: string; soDon: number; baoSai: number }

/** Mỗi người lên đơn: bao nhiêu đơn đã giao, bao nhiêu đơn bị khách báo ghi sai. Bỏ đơn tại chỗ. */
export function theoNguoiLenDon(
  ds: Pick<HoaDon, 'DonId' | 'TaiCho' | 'KhachBaoSai'>[],
  nguoiLenDon: (donId: string) => string | undefined,
): DongNguoiLenDon[] {
  const m = new Map<string, DongNguoiLenDon>()
  for (const h of ds) {
    if (h.TaiCho || !h.DonId) continue
    const ten = nguoiLenDon(h.DonId) ?? '(không rõ)'
    const x = m.get(ten) ?? { ten, soDon: 0, baoSai: 0 }
    x.soDon++
    if (h.KhachBaoSai) x.baoSai++
    m.set(ten, x)
  }
  return [...m.values()].sort((a, b) => b.baoSai - a.baoSai || b.soDon - a.soDon || a.ten.localeCompare(b.ten, 'vi'))
}

/** Khách cần VAT mà chưa xuất. */
export const choVAT = (h: { CanVAT?: boolean; HDVat?: unknown; KhongGiao?: boolean }) => h.CanVAT === true && !h.HDVat && !h.KhongGiao

/** Mã hoá đơn trùng số với mã đặt hàng: DH000123 → HD000123. Đơn cũ chưa có mã → HĐ-xxxxxx. */
export function maHoaDon(id: string, maDon?: string | null, maSan?: string | null): string {
  if (maSan) return maSan
  const m = maDon ? /^DH(\d+)$/.exec(maDon) : null
  return m ? 'HD' + m[1] : maHD(id)
}

export type TrangThaiHD = 'dung' | 'lech' | 'taikho' | 'taicho' | 'khonggiao' | 'baosai'
export const TEN_TT_HD: Record<TrangThaiHD, string> = {
  dung: 'Đúng đơn', lech: 'Lệch đơn', taikho: 'Bán tại kho', taicho: 'Bán tại chỗ', khonggiao: 'Không giao được', baosai: 'Khách báo ghi sai',
}
/** Một hoá đơn chỉ thuộc MỘT trạng thái — ưu tiên cái nghiêm trọng hơn. */
export function trangThaiHD(h: Pick<HoaDon, 'KhachBaoSai' | 'KhongGiao' | 'TaiCho' | 'TaiKho'>, lech: boolean): TrangThaiHD {
  return h.KhachBaoSai ? 'baosai' : h.KhongGiao ? 'khonggiao' : lech ? 'lech' : h.TaiKho ? 'taikho' : h.TaiCho ? 'taicho' : 'dung'
}

export type LocThanhToan = '' | 'conno' | 'du' | 'tienmat' | 'ck' | 'ckcho' | 'ckkhongthay'
export const TEN_LOC_TT: Record<LocThanhToan, string> = {
  '': 'Tất cả', conno: 'Còn cần thu', du: 'Đã thu đủ', tienmat: 'Có tiền mặt', ck: 'Có chuyển khoản',
  ckcho: 'CK chờ kế toán xác nhận', ckkhongthay: 'CK không thấy tiền',
}
export function khopThanhToan(h: Pick<HoaDon, 'TT' | 'CK'>, conCanThu: number, loc: LocThanhToan): boolean {
  switch (loc) {
    case '': return true
    case 'conno': return conCanThu > 0
    case 'du': return conCanThu <= 0
    case 'tienmat': return h.TT.TienMat > 0
    case 'ck': return h.TT.ChuyenKhoan > 0
    case 'ckcho': return h.TT.ChuyenKhoan > 0 && h.CK?.TrangThai === 'ChoXacNhan'
    case 'ckkhongthay': return h.CK?.TrangThai === 'KhongThay'
  }
}
