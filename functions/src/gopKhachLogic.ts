// Gộp hai khách trùng (30/12/2026, Vicky): dồn chứng từ + công nợ của khách BỎ vào khách GIỮ.
// Phần thuần, dùng chung app + máy chủ (gopKhach trong index.ts). Test: gopKhachLogic.test.ts.
import { DAU_KY_RONG, type SoDauKy } from './dauKyLogic'
import { tongVo, voMap } from './vo'

/** Mọi nơi chứng từ ghi KhachHangId. Thêm bộ sưu tập mới có KhachHangId thì thêm vào đây. */
export const NOI_CO_KHACH = ['DonHang', 'PhieuGiao', 'PhieuThu', 'PhieuTatToanVo', 'DieuChinhCongNo'] as const
/** Thông tin chỉ điền khi khách giữ còn trống. */
export const TRUONG_DIEN = ['SoDienThoai', 'KhuVuc', 'PhuongXa', 'Nhom', 'NgaySinh', 'GioiTinh', 'Email', 'Facebook', 'GhiChu', 'LoaiNguoiMua', 'TenXuatHD', 'MaSoThue', 'DiaChiXuatHD', 'EmailNhanHD', 'CCCD', 'NganHang', 'SoTaiKhoan'] as const

type K = Record<string, unknown>
const trong = (v: unknown) => v === undefined || v === null || v === ''

export function loiGopKhach(giuId: string, giu: K | undefined, boId: string, bo: K | undefined): string | null {
  if (giuId === boId) return 'Chọn hai khách khác nhau.'
  if (!giu || !bo) return 'Không tìm thấy khách.'
  if (giu.GopVao) return `${String(giu.Ten)} đã được gộp vào khách khác, không dùng làm khách giữ được.`
  if (giu.TrangThai === 'Inactive') return `${String(giu.Ten)} đang ngưng dùng. Bấm "Dùng lại" trước, hoặc giữ khách kia.`
  if (bo.GopVao && bo.GopVao !== giuId) return `${String(bo.Ten)} đã được gộp vào khách khác.`
  if ((giu.KhongCocVo === true) !== (bo.KhongCocVo === true)) return 'Hai khách khác nhau ở ô "Theo dõi vỏ, không tính cọc". Sửa cho giống nhau rồi gộp.'
  return null
}

/** Phần thông tin chép sang khách giữ. Thông tin xuất hoá đơn chỉ chép cả cụm, không trộn hai đơn vị. */
export function dienKhach(giu: K, bo: K): K {
  const HD = ['LoaiNguoiMua', 'TenXuatHD', 'MaSoThue', 'DiaChiXuatHD', 'EmailNhanHD', 'CCCD', 'NganHang', 'SoTaiKhoan']
  const giuCoHD = HD.some((k) => !trong(giu[k]))
  return Object.fromEntries(TRUONG_DIEN.filter((k) => trong(giu[k]) && !trong(bo[k]) && !(HD.includes(k) && giuCoHD)).map((k) => [k, bo[k]]))
}

const cong2 = (a: Partial<SoDauKy> | null | undefined, b: Partial<SoDauKy> | null | undefined): SoDauKy => ({
  NoTien: (a?.NoTien ?? 0) + (b?.NoTien ?? 0),
  NoVo: voMap(tongVo(a?.NoVo) + tongVo(b?.NoVo)),
  CocVo: voMap(tongVo(a?.CocVo) + tongVo(b?.CocVo)),
  TienCoc: (a?.TienCoc ?? 0) + (b?.TienCoc ?? 0),
})
type SoNo = Partial<SoDauKy> & { DauKy?: SoDauKy | null }
/** Công nợ sau khi gộp = cộng hai bên (cả số đầu kỳ). */
export function gopCongNo(a: SoNo | undefined, b: SoNo | undefined): SoDauKy & { DauKy?: SoDauKy } {
  return { ...cong2(a, b), ...(a?.DauKy || b?.DauKy ? { DauKy: cong2(a?.DauKy ?? DAU_KY_RONG, b?.DauKy ?? DAU_KY_RONG) } : {}) }
}
