// Khai báo trường của từng danh mục. Xem DanhMuc.tsx.
import { soTrung } from '../lib/trungKhach'
import type { BanGhi, CauHinhDanhMuc } from './DanhMuc'
import { dinhDangSo } from '../lib/so'
import { chuanHoaSdt } from '../../functions/src/nhanVienLogic'
import { KENH_MAC_DINH } from '../lib/dsDon'
import { chuanThuongHieu } from '../lib/thuongHieu'
import { kiemTraXuatHD, TEN_LOAI_NGUOI_MUA, type LoaiNguoiMua, type XuatHD } from '../lib/xuatHD'

/** "51c 12345", "51C-123.45" → "51C-123.45"; "51C 1234" → "51C-1234". Để so trùng. */
export function chuanBienSo(s: string): string {
  const t = s.toUpperCase().replace(/[\s.\-]/g, '')
  // Thử đầu biển chỉ có chữ trước (51C, 51LD), rồi mới tới chữ + số (51C1):
  // thử ngược lại thì "51C12345" bị cắt thành "51C1-2345".
  const m = t.match(/^(\d{2}[A-Z]{1,2})(\d{4,5})$/) ?? t.match(/^(\d{2}[A-Z]\d)(\d{4,5})$/)
  if (!m) return t
  const duoi = m[2].length === 5 ? `${m[2].slice(0, 3)}.${m[2].slice(3)}` : m[2]
  return `${m[1]}-${duoi}`
}

/** Kênh bán (10/12/2026): đơn mới BẮT BUỘC chọn một kênh trong danh sách này. Chỉ Admin sửa. */
export const KENH_BAN: CauHinhDanhMuc = {
  boSuuTap: 'KenhBan',
  tenMot: 'kênh bán',
  truong: [{ ma: 'Ten', nhan: 'Tên kênh', kieu: 'chu', batBuoc: true, goiY: 'Zalo, Shopee, Website…' }],
  tieuDe: (d) => String(d.Ten ?? ''),
  phu: (d) => (KENH_MAC_DINH.some((k) => k.id === d.id) ? 'Kênh có sẵn' : 'Kênh thêm'),
  kiemTra: (d, tatCa) => {
    d.Ten = String(d.Ten).trim().slice(0, 40)
    const t = String(d.Ten).toLowerCase()
    return tatCa.some((x) => x.id !== d.id && String(x.Ten ?? '').trim().toLowerCase() === t) ? `Kênh "${d.Ten}" đã có.` : null
  },
  coSan: KENH_MAC_DINH.map((k) => ({ id: k.id, du: { Ten: k.Ten } })),
}

export const XE: CauHinhDanhMuc = {
  boSuuTap: 'Xe',
  tenMot: 'xe',
  truong: [
    { ma: 'BienSo', nhan: 'Biển số', kieu: 'chu', batBuoc: true, goiY: '51C-123.45' },
    { ma: 'TenXe', nhan: 'Tên gọi', kieu: 'chu', goiY: 'Xe 1, Xe Hino…' },
    { ma: 'TaiTrong', nhan: 'Chở tối đa (bình hoặc thùng)', kieu: 'so', goiY: 'Để trống nếu không cần' },
    { ma: 'GhiChu', nhan: 'Ghi chú', kieu: 'dai' },
  ],
  tieuDe: (d) => String(d.BienSo ?? ''),
  phu: (d) => [d.TenXe, d.TaiTrong ? `chở ${dinhDangSo(d.TaiTrong as number)}` : null].filter(Boolean).join(' · ') || '—',
  kiemTra: (d, tatCa) => {
    d.BienSo = chuanBienSo(String(d.BienSo))
    return tatCa.some((x) => chuanBienSo(String(x.BienSo ?? '')) === d.BienSo) ? `Biển số ${d.BienSo} đã có.` : null
  },
}

const DON_VI = ['Bình', 'Thùng', 'Lốc', 'Chai'].map((x) => ({ giaTri: x, nhan: x }))

export const SAN_PHAM: CauHinhDanhMuc = {
  boSuuTap: 'SanPham',
  tenMot: 'sản phẩm',
  truong: [
    { ma: 'MaHang', nhan: 'Mã hàng', kieu: 'chu', goiY: 'VHW20, vb… (không bắt buộc)' },
    { ma: 'Ten', nhan: 'Tên sản phẩm', kieu: 'chu', batBuoc: true, goiY: 'Bình 20L, Thùng 24 chai 500ml…' },
    // Nhập hàng lọc theo thương hiệu (15/12/2026). Trống → app đoán theo tên.
    { ma: 'ThuongHieu', nhan: 'Thương hiệu', kieu: 'chu', goiY: 'Lavie, Viva, Aquafina… (trống: đoán theo tên)' },
    { ma: 'DonVi', nhan: 'Đơn vị bán', kieu: 'chon', batBuoc: true, luaChon: DON_VI },
    { ma: 'GiaBan', nhan: 'Giá bán mặc định (đ)', kieu: 'tien', batBuoc: true },
    // Vỏ chung mọi loại bình, không cọc (vo.ts, 07/12/2026).
    { ma: 'CoVo', nhan: 'Có vỏ phải thu về (vỏ chung mọi loại bình)', kieu: 'co' },
    // Tồn chung (17/12/2026): hàng KM / quà tặng là CHÍNH sản phẩm gốc — tồn kho,
    // xuất kho, hàng trên xe tính chung với gốc (functions/src/tonTheo.ts).
    {
      ma: 'TonTheo', nhan: 'Dùng chung tồn với (hàng KM / quà tặng)', kieu: 'chon',
      luaChonDong: (tatCa, tuId) => [
        { giaTri: '', nhan: '— Tồn riêng (sản phẩm bình thường) —' },
        ...tatCa.filter((x) => x.id !== tuId && !x.TonTheo && x.TrangThai !== 'Inactive')
          .sort((a, b) => String(a.Ten).localeCompare(String(b.Ten), 'vi'))
          .map((x) => ({ giaTri: String(x.id), nhan: String(x.Ten) })),
      ],
      hienO: (x) => String(x.TenTonTheo ?? ''),
    },
  ],
  macDinh: { DonVi: 'Bình', CoVo: false },
  tieuDe: (d) => String(d.Ten ?? ''),
  phu: (d) =>
    [`${dinhDangSo(d.GiaBan as number)}đ / ${String(d.DonVi ?? '').toLowerCase()}`, d.CoVo ? 'có vỏ' : null, d.TonTheo ? `tồn chung với ${String(d.TenTonTheo ?? '')}` : null]
      .filter(Boolean)
      .join(' · '),
  kiemTra: (d, tatCa) => {
    d.ThuongHieu = chuanThuongHieu(d.ThuongHieu)
    const goc = d.TonTheo ? tatCa.find((x) => x.id === d.TonTheo) : undefined
    if (d.TonTheo && (!goc || goc.TonTheo)) return 'Sản phẩm gốc phải là sản phẩm bình thường (không tự dùng chung tồn với mã khác).'
    d.TenTonTheo = goc ? String(goc.Ten ?? '') : null
    return tatCa.some((x) => String(x.Ten ?? '').toLowerCase() === String(d.Ten).toLowerCase()) ? `Đã có sản phẩm tên "${String(d.Ten)}".` : null
  },
}

const TAB_HD = 'Thông tin xuất hoá đơn'

export const KHACH_HANG: CauHinhDanhMuc = {
  boSuuTap: 'KhachHang',
  tenMot: 'khách hàng',
  giong: soTrung,
  coTimKiem: true,
  truong: [
    // Theo mẫu "Thêm khách hàng" KiotViet (Vicky 09/12/2026). Mã để trống → tự cấp KH000001.
    { ma: 'MaKH', nhan: 'Mã khách hàng', kieu: 'chu', goiY: 'Để trống: tự cấp mã (KH000001…)' },
    { ma: 'Ten', nhan: 'Tên khách / cửa hàng', kieu: 'chu', batBuoc: true, vietHoa: true },
    { ma: 'SoDienThoai', nhan: 'Số điện thoại', kieu: 'sdt' },
    { ma: 'DiaChi', nhan: 'Địa chỉ giao', kieu: 'dai', batBuoc: true, goiY: 'Số nhà, toà nhà, ngõ, đường' },
    { ma: 'KhuVuc', nhan: 'Khu vực', kieu: 'chu', goiY: 'Tỉnh/TP - Quận/Huyện' },
    { ma: 'PhuongXa', nhan: 'Phường / xã', kieu: 'chu' },
    { ma: 'Nhom', nhan: 'Nhóm khách', kieu: 'chu', goiY: 'Đại lý, văn phòng, quán ăn…' },
    { ma: 'NgaySinh', nhan: 'Ngày sinh', kieu: 'ngay' },
    { ma: 'GioiTinh', nhan: 'Giới tính', kieu: 'chon', luaChon: [{ giaTri: '', nhan: '—' }, { giaTri: 'Nam', nhan: 'Nam' }, { giaTri: 'Nu', nhan: 'Nữ' }] },
    { ma: 'Email', nhan: 'Email', kieu: 'email' },
    { ma: 'Facebook', nhan: 'Facebook', kieu: 'chu' },
    { ma: 'GhiChu', nhan: 'Ghi chú cho tài xế', kieu: 'dai', goiY: 'Giờ giao, gửi bảo vệ, tầng mấy…' },
    // Ký nhận (15/12/2026): mặc định không bắt buộc; tick → tài xế phải lấy chữ ký mới lưu được.
    { ma: 'BatBuocKy', nhan: 'Bắt buộc khách ký nhận khi giao', kieu: 'co' },
    // Công ty liên kết (23/12/2026): thiếu / dư vỏ chỉ ghi sổ vỏ, không thu / hoàn tiền cọc — functions/src/boCocVoLogic.ts.
    { ma: 'KhongCocVo', nhan: 'Theo dõi vỏ, không tính cọc (công ty liên kết)', kieu: 'co' },
    // Tab "Thông tin xuất hoá đơn" (KiotViet, 10/12/2026) — xem lib/xuatHD.ts.
    { ma: 'LoaiNguoiMua', nhan: 'Người mua là', kieu: 'chon', tab: TAB_HD,
      luaChon: [{ giaTri: '', nhan: '— Chưa khai —' }, ...(Object.keys(TEN_LOAI_NGUOI_MUA) as LoaiNguoiMua[]).map((k) => ({ giaTri: k, nhan: TEN_LOAI_NGUOI_MUA[k] }))] },
    { ma: 'TenXuatHD', nhan: 'Tên đơn vị / người mua trên hoá đơn', kieu: 'chu', tab: TAB_HD, goiY: 'Công ty TNHH…' },
    { ma: 'MaSoThue', nhan: 'Mã số thuế', kieu: 'chu', tab: TAB_HD, goiY: '10 số, hoặc 10 số-3 số chi nhánh' },
    { ma: 'DiaChiXuatHD', nhan: 'Địa chỉ xuất hoá đơn', kieu: 'dai', tab: TAB_HD, goiY: 'Theo đăng ký kinh doanh' },
    { ma: 'EmailNhanHD', nhan: 'Email nhận hoá đơn', kieu: 'email', tab: TAB_HD },
    { ma: 'CCCD', nhan: 'Số CCCD (người mua cá nhân)', kieu: 'chu', tab: TAB_HD, hienKhi: (d) => d.LoaiNguoiMua !== 'CongTy' },
    { ma: 'NganHang', nhan: 'Ngân hàng', kieu: 'chu', tab: TAB_HD },
    { ma: 'SoTaiKhoan', nhan: 'Số tài khoản', kieu: 'chu', tab: TAB_HD },
  ],
  tabs: ['Thông tin chung', TAB_HD],
  tieuDe: (d) => String(d.Ten ?? ''),
  phu: (d) => [d.MaKH, d.SoDienThoai, d.DiaChi, d.MaSoThue ? `MST ${String(d.MaSoThue)}` : null].filter(Boolean).join(' · ') || '—',
  kiemTra: (d: BanGhi, tatCa) => {
    if (d.MaKH) {
      d.MaKH = String(d.MaKH).toUpperCase().replace(/\s+/g, '')
      const trungMa = tatCa.find((x) => String(x.MaKH ?? '').toUpperCase() === d.MaKH)
      if (trungMa) return `Mã ${String(d.MaKH)} đã là của khách "${String(trungMa.Ten)}".`
    }
    const loiHD = kiemTraXuatHD(d as XuatHD)
    if (loiHD) return loiHD
    if (d.Email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.Email))) return `Email "${String(d.Email)}" không hợp lệ.`
    if (d.SoDienThoai) {
      const s = chuanHoaSdt(String(d.SoDienThoai))
      if (!s) return `Số điện thoại "${String(d.SoDienThoai)}" không hợp lệ (cần 10 số).`
      d.SoDienThoai = s
      const trung = tatCa.find((x) => x.SoDienThoai === s)
      if (trung) return `Số ${s} đã là của khách "${String(trung.Ten)}". Tìm khách đó để sửa thay vì thêm mới.`
    }
    return null
  },
}

export const NHA_CUNG_CAP: CauHinhDanhMuc = {
  boSuuTap: 'NhaCungCap',
  tenMot: 'nhà cung cấp',
  truong: [
    { ma: 'Ten', nhan: 'Tên nhà cung cấp', kieu: 'chu', batBuoc: true },
    { ma: 'SoDienThoai', nhan: 'Số điện thoại', kieu: 'sdt' },
    { ma: 'DiaChi', nhan: 'Địa chỉ', kieu: 'dai' },
    { ma: 'GhiChu', nhan: 'Ghi chú', kieu: 'dai' },
    { ma: 'HayMuon', nhan: 'Thường là hàng mượn (tự tích "Mượn" khi nhập)', kieu: 'co' },
  ],
  tieuDe: (d) => String(d.Ten ?? ''),
  phu: (d) => [d.HayMuon === true && 'hàng mượn', d.SoDienThoai, d.DiaChi].filter(Boolean).join(' · ') || '—',
  kiemTra: (d, tatCa) =>
    tatCa.some((x) => String(x.Ten ?? '').toLowerCase() === String(d.Ten).toLowerCase()) ? `Đã có nhà cung cấp "${String(d.Ten)}".` : null,
}
