// NHẬT KÝ THAY ĐỔI — phần THUẦN (so trước/sau, hiển thị, lọc). Dùng chung
// app + máy chủ. Test: functions/src/nhatKyLogic.test.ts.
//
// Mỗi lần SỬA / NGƯNG / HUỶ / XOÁ một thứ ĐÃ CÓ (danh mục, đơn, chi phí, đầu
// kỳ, tài khoản nhận tiền, nhân viên, phiếu nhập...) → một dòng trong
// `NhatKyThayDoi`: ai, lúc nào, đối tượng nào, trường nào từ gì thành gì, lý
// do. Chứng từ MỚI lập không ghi ở đây (nó đã mang tên người lập).
//
// Khác Mia: firestore.rules BẮT BUỘC — bản ghi sửa phải mang `NhatKyId` mới,
// trỏ tới dòng nhật ký nằm trong CÙNG lần ghi (existsAfter). Xoá: dòng nhật ký
// có mã cố định `xoa-<BoSuuTap>-<id>`. Không kèm nhật ký = bị từ chối.
// Chỉ Admin đọc; không ai sửa / xoá nhật ký.

export type HanhDongNK = "sua" | "trangthai" | "huy" | "xoa" | "datlai"

export const TEN_HANH_DONG: Record<HanhDongNK, string> = {
  sua: "Sửa",
  trangthai: "Ngưng / dùng lại",
  huy: "Huỷ",
  xoa: "Xoá",
  datlai: "Đặt lại",
}

export const TEN_BO_SUU_TAP: Record<string, string> = {
  KhachHang: "Khách hàng",
  SanPham: "Sản phẩm",
  NhaCungCap: "Nhà cung cấp",
  Xe: "Xe",
  NguoiDung: "Nhân viên",
  DonHang: "Đơn hàng",
  ChiPhi: "Chi phí",
  DanhMucChiPhi: "Danh mục chi phí",
  SoQuy: "Sổ quỹ đầu kỳ",
  CongNoNCC: "Nợ đầu kỳ NCC",
  TraNCC: "Phiếu trả NCC",
  CaiDat: "Tài khoản nhận tiền",
  PhieuNhap: "Phiếu nhập",
  Chuyen: "Chuyến / phiếu xuất",
  TonKho: "Tồn kho",
  TrenXe: "Hàng trên xe",
  NoVoNCC: "Nợ vỏ nhà cung cấp",
  ThuNCC: "NCC trả lại tiền",
  NopBu: "Tài xế nộp bù",
  HangMuonNCC: "Hàng mượn NCC",
  PhieuTraMuon: "Trả hàng mượn NCC",
  QuyMuonNCC: "Quy hàng mượn ra tiền",
  CongNoKhach: "Công nợ khách",
  VaiTro: "Quyền theo vai trò",
  ViTriKhach: "Vị trí khách",
  AnhNhaKhach: "Ảnh nhà khách",
  AnhPhieuGiao: "Ảnh phiếu giao",
}

export const NHAN_TRUONG: Record<string, string> = {
  Ten: "Tên", HoTen: "Họ tên", SoDienThoai: "SĐT", DiaChi: "Địa chỉ", GhiChu: "Ghi chú",
  TrangThai: "Trạng thái", VaiTro: "Vai trò", BienSo: "Biển số", TaiTrong: "Tải trọng",
  GiaBan: "Giá bán", CoVo: "Có vỏ", DonVi: "Đơn vị", GiaCocVo: "Giá cọc vỏ",
  Ngay: "Ngày", NgayGiao: "Ngày giao", Nhom: "Nhóm", SoTien: "Số tiền", HinhThuc: "Hình thức",
  XeId: "Xe", NhanVienId: "Nhân viên", TienMat: "Tiền mặt", ChuyenKhoan: "Chuyển khoản",
  TuNgay: "Từ ngày", NoDauKy: "Nợ đầu kỳ", MaNganHang: "Mã ngân hàng", TenNganHang: "Ngân hàng",
  SoTaiKhoan: "Số tài khoản", TenChuTaiKhoan: "Chủ tài khoản", Dong: "Hàng", LyDoHuy: "Lý do huỷ",
  TenKhach: "Khách", KhachHangId: "Mã khách", NCCId: "Nhà cung cấp", TraTienMat: "Trả NCC tiền mặt",
  TraChuyenKhoan: "Trả NCC chuyển khoản", Day: "Hàng đầy", VoRong: "Vỏ rỗng", SoVo: "Số vỏ", MatKhau: "Mật khẩu",
  GopVao: "Gộp vào", NoTien: "Nợ tiền", KhongCocVo: "Theo dõi vỏ, không tính cọc", HayMuon: "Thường là hàng mượn", Hang: "Hàng đang mượn", SoLuong: "Số lượng",
}

const TRUONG_TIEN = new Set(["GiaBan", "GiaCocVo", "SoTien", "TienMat", "ChuyenKhoan", "NoDauKy", "NoTien", "TraTienMat", "TraChuyenKhoan"])

const NHAN_GIA_TRI: Record<string, string> = {
  Active: "Đang dùng", Inactive: "Ngưng", Moi: "Mới", DaGan: "Đã gán xe", Huy: "Huỷ",
  Admin: "Quản trị", DieuPhoi: "Điều phối", Sales: "Sales", KeToan: "Kế toán", ThuKho: "Thủ kho",
  TaiXe: "Tài xế", PhuXe: "Phụ xe", TienMat: "Tiền mặt", ChuyenKhoan: "Chuyển khoản", true: "Có", false: "Không",
}

/** Trường kỹ thuật — đổi mỗi lần lưu, người sửa / giờ sửa đã nằm trên dòng nhật ký. */
const BO_QUA = new Set(["SuaLuc", "SuaBoi", "TenNguoiSua", "NhatKyId", "TaoLuc", "TaoBoi", "TenNguoiTao", "id", "SoLanSua", "SuaDonLuc"])

export interface DongThayDoi { Truong: string; Cu: string; Moi: string }

export const DAI_TOI_DA = 500
export const SO_TRUONG_TOI_DA = 40

/** Giá trị → chuỗi để lưu. null/undefined → "". Object lạ (serverTimestamp, deleteField) → bỏ. */
export function giaTriChu(v: unknown): string {
  let s: string
  if (v === undefined || v === null) s = ""
  else if (typeof v === "string") s = v
  else if (typeof v === "number" || typeof v === "boolean") s = String(v)
  else if (Array.isArray(v)) s = v.map((x) => (x && typeof x === "object" ? tomDong(x as Record<string, unknown>) : String(x))).join("; ")
  else if (Object.getPrototypeOf(v) !== Object.prototype) s = ""
  else s = JSON.stringify(v)
  return s.length > DAI_TOI_DA ? s.slice(0, DAI_TOI_DA - 1) + "…" : s
}

/** Một dòng hàng {Ten, SoLuong, DonGia} → "Bình 20L × 10 @20000" — đọc được thay vì JSON. */
function tomDong(x: Record<string, unknown>): string {
  if (typeof x.Ten === "string" && typeof x.SoLuong === "number") return `${x.Ten} × ${x.SoLuong}${typeof x.DonGia === "number" ? ` @${x.DonGia}` : ""}${x.Muon === true ? " (mượn)" : ""}`
  return JSON.stringify(x)
}

/** "Không có gì": thiếu, rỗng, 0, false — coi như nhau (trường mới thêm với giá trị mặc định không phải ai sửa). */
const RONG = new Set(["", "0", "false"])

/**
 * Những trường THẬT SỰ đổi. `toanBo` = ghi đè cả bản ghi (setDoc không merge):
 * trường có ở `truoc` mà mất ở `sau` cũng là thay đổi.
 */
export function soSanh(truoc: Record<string, unknown> | null | undefined, sau: Record<string, unknown>, toanBo = false): DongThayDoi[] {
  const cu = truoc ?? {}
  const khoa = new Set(Object.keys(sau))
  if (toanBo) Object.keys(cu).forEach((k) => khoa.add(k))
  const kq: DongThayDoi[] = []
  for (const k of [...khoa].sort()) {
    if (BO_QUA.has(k)) continue
    const a = giaTriChu(cu[k])
    const b = giaTriChu(sau[k])
    if (a === b || (RONG.has(a) && RONG.has(b))) continue
    kq.push({ Truong: k, Cu: a, Moi: b })
  }
  return kq.slice(0, SO_TRUONG_TOI_DA)
}

/** Dòng nhật ký đúng hình dạng rules chấp nhận (trừ ThoiGian — app / máy chủ gắn giờ máy chủ). */
export interface DongNhatKy {
  NguoiSua: string
  HanhDong: HanhDongNK
  BoSuuTap: string
  MaDoiTuong: string
  TenDoiTuong: string
  MoTa: string
  ThayDoi: DongThayDoi[]
  LyDo: string
  Nguon: "app" | "maychu"
}

export function dungDongNhatKy(d: Omit<DongNhatKy, "ThayDoi" | "LyDo" | "TenDoiTuong"> & { ThayDoi?: DongThayDoi[]; LyDo?: string | null; TenDoiTuong?: string | null }): DongNhatKy {
  return {
    NguoiSua: d.NguoiSua,
    HanhDong: d.HanhDong,
    BoSuuTap: d.BoSuuTap,
    MaDoiTuong: d.MaDoiTuong,
    TenDoiTuong: (d.TenDoiTuong ?? "").slice(0, 200),
    MoTa: d.MoTa.slice(0, 300),
    ThayDoi: (d.ThayDoi ?? []).slice(0, SO_TRUONG_TOI_DA),
    LyDo: (d.LyDo ?? "").slice(0, 300),
    Nguon: d.Nguon,
  }
}

/** Mã cố định của dòng nhật ký đi kèm lần XOÁ — rules kiểm đúng mã này. */
export const maNhatKyXoa = (boSuuTap: string, id: string) => `xoa-${boSuuTap}-${id}`

export function hienGiaTri(truong: string, v: string, tenNguoi: (uid: string) => string = (u) => u): string {
  if (v === "") return ""
  if (TRUONG_TIEN.has(truong) && /^-?\d+$/.test(v)) return Number(v).toLocaleString("vi-VN")
  if (truong === "NhanVienId") return tenNguoi(v)
  return NHAN_GIA_TRI[v] ?? v
}

export const nhanTruong = (t: string) => NHAN_TRUONG[t] ?? t

/** Một dòng tóm tắt hiện ngay trên danh sách. */
export function tomTatThayDoi(ds: DongThayDoi[], tenNguoi?: (uid: string) => string): string {
  if (ds.length === 0) return ""
  const mot = (x: DongThayDoi) => {
    const cu = hienGiaTri(x.Truong, x.Cu, tenNguoi)
    const moi = hienGiaTri(x.Truong, x.Moi, tenNguoi)
    if (cu.length + moi.length > 60) return nhanTruong(x.Truong)
    if (!cu) return `${nhanTruong(x.Truong)}: ${moi}`
    if (!moi) return `${nhanTruong(x.Truong)}: bỏ "${cu}"`
    return `${nhanTruong(x.Truong)}: ${cu} → ${moi}`
  }
  if (ds.length <= 2) return ds.map(mot).join(" · ")
  return `${ds.slice(0, 2).map((x) => nhanTruong(x.Truong)).join(", ")} +${ds.length - 2} thay đổi khác`
}

export interface LocNhatKy { hanhDong: HanhDongNK | ""; nguoi: string; boSuuTap: string; tim: string }

export function boDau(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()
}

export function quaLoc(d: DongNhatKy, loc: LocNhatKy, tenNguoi: (uid: string) => string = (u) => u): boolean {
  if (loc.hanhDong && d.HanhDong !== loc.hanhDong) return false
  if (loc.nguoi && d.NguoiSua !== loc.nguoi) return false
  if (loc.boSuuTap && d.BoSuuTap !== loc.boSuuTap) return false
  const t = boDau(loc.tim.trim())
  if (!t) return true
  const chu = boDau([d.MaDoiTuong, d.TenDoiTuong, d.MoTa, d.LyDo, tenNguoi(d.NguoiSua),
    ...d.ThayDoi.flatMap((x) => [nhanTruong(x.Truong), x.Cu, x.Moi, hienGiaTri(x.Truong, x.Cu, tenNguoi), hienGiaTri(x.Truong, x.Moi, tenNguoi)])].join(" "))
  return chu.includes(t)
}
