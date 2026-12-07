import { useEffect, useState, type FormEvent } from 'react'
import { Icon, Logo } from './components/BieuTuong'
import { docChuTo, ghiChuTo, useCoMang } from './lib/mang'
import { dangNhap, dangXuat, guiEmailDatLaiMatKhau, usePhienDangNhap } from './lib/auth'
import { DUOI_EMAIL_NOI_BO, emailDangNhap } from '../functions/src/nhanVienLogic'
import NhanVien from './screens/NhanVien'
import NhatKyThayDoi from './screens/NhatKyThayDoi'
import DanhMuc from './screens/DanhMuc'
import DonHang from './screens/DonHang'
import DieuPhoi from './screens/DieuPhoi'
import Kho from './screens/Kho'
import ChuyenCuaToi from './screens/ChuyenCuaToi'
import KeToan from './screens/KeToan'
import BaoCao from './screens/BaoCao'
import TongQuan from './screens/TongQuan'
import { KHACH_HANG, NHA_CUNG_CAP, SAN_PHAM, XE } from './screens/cauHinhDanhMuc'
import { TEN_VAI_TRO } from './types'

function ManDangNhap() {
  const [tenDN, setTenDN] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [dangGui, setDangGui] = useState(false)
  const [hienMk, setHienMk] = useState(false)

  async function quenMatKhau() {
    setLoi(null)
    setTin(null)
    const email = emailDangNhap(tenDN)
    if (!email) return setLoi('Nhập số điện thoại hoặc email của bạn vào ô trên trước.')
    if (email.endsWith(DUOI_EMAIL_NOI_BO))
      return setTin('Tài khoản đăng nhập bằng số điện thoại: nhờ Admin đặt lại mật khẩu trong màn Nhân viên.')
    try {
      await guiEmailDatLaiMatKhau(email)
    } catch {
      // Không báo email có tồn tại hay không — tránh dò tài khoản.
    }
    setTin(`Nếu ${email} có tài khoản, email đặt lại mật khẩu sẽ tới trong vài phút. Xem cả hộp Spam.`)
  }

  async function gui(e: FormEvent) {
    e.preventDefault()
    setLoi(null)
    setTin(null)
    const email = emailDangNhap(tenDN)
    if (!email) return setLoi('Nhập số điện thoại 10 số, hoặc email.')
    setDangGui(true)
    try {
      await dangNhap(email, matKhau)
    } catch (err) {
      const ma = (err as { code?: string }).code ?? ''
      setLoi(
        ma === 'auth/invalid-credential' || ma === 'auth/wrong-password' || ma === 'auth/user-not-found'
          ? 'Sai số điện thoại/email hoặc mật khẩu.'
          : ma === 'auth/network-request-failed'
            ? 'Không có mạng. Lần đăng nhập đầu tiên cần có mạng.'
            : ma === 'auth/user-disabled'
              ? 'Tài khoản đã bị ngưng. Liên hệ Admin nếu đây là nhầm lẫn.'
              : ma === 'auth/too-many-requests'
              ? 'Thử sai quá nhiều lần. Đợi vài phút rồi thử lại.'
                : 'Không đăng nhập được: ' + ma,
      )
    } finally {
      setDangGui(false)
    }
  }

  return (
    <main className="dn-nen">
      <span className="dn-bong dn-bong-1" aria-hidden="true" />
      <span className="dn-bong dn-bong-2" aria-hidden="true" />
      <div className="dn-khung">
        <div className="dn-gioi-thieu">
          <div className="dn-thuong-hieu"><Logo co={34} /><span className="dn-ten">Đại Phúc Khang</span></div>
          <h1 className="dn-hero">Nước sạch tới tận nơi, đúng giờ mỗi ngày.</h1>
          <p className="dn-phu">Điều phối · giao hàng · kho · thu nợ — một app cho cả đội Đại Phúc Khang.</p>
        </div>
        <div>
          <form className="dn-form" onSubmit={gui}>
            <label className="dn-nhan" htmlFor="dn-ten">Số điện thoại hoặc email</label>
            <input id="dn-ten" className="dn-o" inputMode="email" autoComplete="username" autoCapitalize="none"
              value={tenDN} onChange={(e) => setTenDN(e.target.value)} placeholder="0901234567" required />
            <p className="dn-goi-y">Nhân viên giao hàng dùng số điện thoại quản lý đã cấp.</p>
            <label className="dn-nhan" htmlFor="dn-mk">Mật khẩu</label>
            <div className="dn-o-boc">
              <input id="dn-mk" className="dn-o" type={hienMk ? 'text' : 'password'} autoComplete="current-password"
                value={matKhau} onChange={(e) => setMatKhau(e.target.value)} required />
              <button type="button" className="dn-hien" onClick={() => setHienMk(!hienMk)} aria-pressed={hienMk}>{hienMk ? 'Ẩn' : 'Hiện'}</button>
            </div>
            {loi && <p className="dn-loi" role="alert">{loi}</p>}
            {tin && <p className="tin-tot" role="status">{tin}</p>}
            <button type="submit" className="dn-nut" disabled={dangGui}>{dangGui ? 'Đang vào…' : 'Vào hệ thống'}</button>
            <button type="button" className="dn-quen" onClick={quenMatKhau}>Quên mật khẩu?</button>
          </form>
          <p className="dn-chan">Lần đầu cần có mạng. Sau đó app nhớ phiên đăng nhập và dùng được cả khi mất sóng.</p>
        </div>
      </div>
    </main>
  )
}

function ThongBao({ tieuDe, noiDung }: { tieuDe: string; noiDung: string }) {
  return (
    <main className="dn-nen">
      <div className="dn-khung dn-khung-hep">
        <div className="dn-thuong-hieu"><Logo co={34} /><span className="dn-ten">Đại Phúc Khang</span></div>
        <div className="dn-form">
          <h1 className="dn-tb">{tieuDe}</h1>
          <p>{noiDung}</p>
          <button className="dn-nut" onClick={() => dangXuat()}>Đăng xuất</button>
        </div>
      </div>
    </main>
  )
}

type Man = 'trangchu' | 'danhmuc' | 'ncc' | 'baocao' | 'ketoan' | 'chuyen' | 'kho' | 'dieuphoi' | 'donhang' | 'khach' | 'sanpham' | 'xe' | 'nhanvien' | 'nhatky'

// QUẢN TRỊ (Admin, 07/12/2026 — đổi tên từ "Danh mục", sắp theo nhóm như menu
// Quản trị của Mia Water). Mỗi mục mở một màn đã có: màn con của Quản trị
// (danh mục, báo cáo) có nút "‹ Quản trị"; mục thuộc tab khác (Kho, Kế toán,
// Đơn hàng) thì nhảy sang tab đó, mở đúng mục con. Kế toán, Thủ kho không có
// Quản trị nên vẫn giữ tab Báo cáo riêng.
type MucQT = { ten: string; mo: string; icon: string; tim?: string; man: Man; con?: string }
const NHOM_QT: { ten: string; muc: MucQT[] }[] = [
  { ten: 'Bán hàng', muc: [
    { ten: 'Đơn đặt hàng', mo: 'Lên đơn, sửa, huỷ đơn', icon: 'donhang', man: 'donhang' },
    { ten: 'Hoá đơn', mo: 'Phiếu giao, đối chiếu đơn, xuất Excel', icon: 'hoadon', tim: 'bill phiếu giao', man: 'baocao', con: 'hd' },
    { ten: 'Soát giảm giá', mo: 'Tài xế giảm giá, giao thiếu trong ngày', icon: 'giamgia', man: 'ketoan', con: 'soat' },
  ] },
  { ten: 'Hàng hoá', muc: [
    { ten: 'Sản phẩm', mo: 'Đơn vị, giá bán, có vỏ', icon: 'sanpham', tim: 'mặt hàng giá', man: 'sanpham' },
    { ten: 'Tồn kho', mo: 'Còn bao nhiêu, trên xe, có thể bán; đặt tồn đầu kỳ', icon: 'kho', tim: 'kiểm kho vỏ rỗng đầu kỳ', man: 'kho', con: 'ton' },
    { ten: 'Nhập hàng', mo: 'Phiếu nhập NCC, trả vỏ, sửa / huỷ phiếu', icon: 'nhaphang', tim: 'phiếu nhập', man: 'kho', con: 'nhap' },
    { ten: 'Xuất kho', mo: 'Xuất lên xe theo chuyến, chốt chuyến', icon: 'xuatkho', tim: 'chốt chuyến đối soát', man: 'kho', con: 'xuat' },
    { ten: 'Xuất huỷ / vỡ', mo: 'Hàng vỡ, hỏng, hết hạn; vỏ rỗng hỏng', icon: 'thungrac', tim: 'huy vo hong het han', man: 'kho', con: 'huy' },
  ] },
  { ten: 'Đối tác', muc: [
    { ten: 'Khách hàng', mo: 'Tên, SĐT, địa chỉ giao, ghi chú', icon: 'khach', man: 'khach' },
    { ten: 'Nhà cung cấp', mo: 'Nơi nhập hàng, đổi vỏ', icon: 'ncc', tim: 'ncc', man: 'ncc' },
    { ten: 'Công nợ NCC', mo: 'Nợ tiền, nợ vỏ nhà cung cấp; trả tiền NCC', icon: 'noncc', tim: 'tra ncc nha cung cap no tien', man: 'ketoan', con: 'noncc' },
    { ten: 'Công nợ khách', mo: 'Nợ tiền, nợ vỏ, thu nợ, nhập đầu kỳ', icon: 'congno', tim: 'thu nợ vỏ đầu kỳ', man: 'ketoan', con: 'no' },
  ] },
  { ten: 'Tiền', muc: [
    { ten: 'Nhận tiền tài xế', mo: 'Tài xế nộp tiền mặt cuối chuyến', icon: 'tienmat', tim: 'nộp tiền mặt quỹ', man: 'ketoan', con: 'tien' },
    { ten: 'Chuyển khoản', mo: 'Xác nhận khách đã chuyển', icon: 'chuyenkhoan', tim: 'ck ngân hàng', man: 'ketoan', con: 'ck' },
    { ten: 'Sổ quỹ', mo: 'Thu chi tiền mặt, chuyển khoản; kiểm quỹ', icon: 'soquy', tim: 'quy ket tien mat kiem quy ton quy dau ky', man: 'ketoan', con: 'soquy' },
    { ten: 'Chi phí', mo: 'Xăng, sửa xe, lương, khác', icon: 'chiphi', tim: 'xang sua xe luong chi dien thue khac', man: 'ketoan', con: 'cp' },
  ] },
  { ten: 'Báo cáo', muc: [
    { ten: 'Doanh thu', mo: 'Theo ngày, xe, khách, sản phẩm', icon: 'doanhthu', man: 'baocao', con: 'dt' },
    { ten: 'Báo cáo khách', mo: 'Khách lâu không mua, khách đang nợ', icon: 'baocao', tim: 'khách ngủ nợ vỏ', man: 'baocao', con: 'khach' },
    { ten: 'Tồn kho & vỏ', mo: 'Nhập – xuất – tồn theo kỳ, cân vỏ, hao hụt', icon: 'hopvo', tim: 'xnt hao hụt', man: 'baocao', con: 'kho' },
  ] },
  { ten: 'Hệ thống', muc: [
    { ten: 'Nhân viên', mo: 'Tài khoản, vai trò, mật khẩu', icon: 'nhanvien', tim: 'người dùng tài khoản quyền', man: 'nhanvien' },
    { ten: 'Nhật ký thay đổi', mo: 'Ai sửa, huỷ, xoá gì — lúc nào, từ gì thành gì', icon: 'nhatky', tim: 'change log lich su sua audit truy vet', man: 'nhatky' },
    { ten: 'Xe', mo: 'Biển số, sức chở', icon: 'xe', man: 'xe' },
    { ten: 'Danh mục chi phí', mo: 'Thêm, đổi tên, ngưng nhóm chi phí', icon: 'danhmuc', tim: 'nhom chi phi xang luong', man: 'ketoan', con: 'dmcp' },
    { ten: 'Tài khoản nhận tiền', mo: 'Ngân hàng hiện trên mã QR', icon: 'nganhang', tim: 'qr ngân hàng', man: 'ketoan', con: 'tk' },
  ] },
]
const boDau = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

/** Menu Quản trị (Admin). */
function MenuQuanTri({ mo }: { mo: (m: MucQT) => void }) {
  const [tim, setTim] = useState('')
  const q = boDau(tim.trim())
  const nhom = NHOM_QT.map((n) => ({ ...n, muc: n.muc.filter((m) => !q || boDau(`${m.ten} ${m.mo} ${m.tim ?? ''}`).includes(q)) })).filter((n) => n.muc.length)
  return (
    <div className="man man-rong qt">
      <div className="qt-tim">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" value={tim} onChange={(e) => setTim(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && nhom[0]) { mo(nhom[0].muc[0]) } else if (e.key === 'Escape') setTim('') }}
          placeholder="Tìm chức năng… (vd: nợ, vỏ, chi phí)" aria-label="Tìm chức năng trong Quản trị" enterKeyHint="go" />
      </div>
      {nhom.length === 0 && <p className="ghi-chu qt-rong">Không có chức năng nào khớp "{tim.trim()}".</p>}
      {nhom.map((n) => (
        <section key={n.ten} className="the the-rong qt-the">
          <h2>{n.ten}</h2>
          <div className="qt-luoi">
            {n.muc.map((m) => (
              <button key={m.ten} className="qt-o" title={m.mo} onClick={() => mo(m)}>
                <span className="qt-icon" aria-hidden="true"><Icon ten={m.icon} co={21} /></span>
                <span className="qt-nhan">{m.ten}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

export default function App() {
  const phien = usePhienDangNhap()
  // null = chưa bấm tab nào → mở màn mặc định theo vai trò.
  const [man, setMan] = useState<Man | null>(null)
  // "Chỉ đường" từ Tổng quan: mở tab + mục con. `lanDi` đổi key để màn gắn lại
  // với mục mới (kể cả khi đang đứng sẵn ở tab đó).
  const [mucDi, setMucDi] = useState<string | undefined>(undefined)
  const [lanDi, setLanDi] = useState(0)
  // Mục đang mở TỪ Quản trị (Admin, kiểu Mia): hiện ngay trong Quản trị với
  // đầu màn "‹ Quản trị | tên mục", ẩn dải nút mục con của màn đó, tab Quản
  // trị vẫn sáng — không nhảy sang tab Kế toán / Kho.
  const [qt, setQt] = useState<MucQT | null>(null)
  const di = (m: string, muc?: string) => { setQt(null); setMan(m as Man); setMucDi(muc); setLanDi((x) => x + 1); window.scrollTo(0, 0) }
  const moQT = (m: MucQT) => { setQt(m); setMan(m.man); setMucDi(m.con); setLanDi((x) => x + 1); window.scrollTo(0, 0) }
  const chonTab = (m: Man) => { setQt(null); setMan(m); setMucDi(undefined); window.scrollTo(0, 0) }
  const coMang = useCoMang()
  const [chuTo, setChuTo] = useState(docChuTo)
  useEffect(() => ghiChuTo(chuTo), [chuTo])
  // Bộ màu theo VAI TRÒ (không theo tab): tài xế "Sổ Kho", còn lại "Nhãn Chai".
  const vaiTroHs = phien.hoSo?.VaiTro
  useEffect(() => {
    document.documentElement.setAttribute('data-giaodien', vaiTroHs === 'TaiXe' || vaiTroHs === 'PhuXe' ? 'taixe' : 'admin')
  }, [vaiTroHs])

  if (phien.dangTai)
    return (
      <main className="dn-nen"><div className="dn-thuong-hieu dn-dang-tai" role="status"><Logo co={34} /><span className="dn-ten">Đang mở Đại Phúc Khang…</span></div></main>
    )
  if (!phien.uid) return <ManDangNhap />
  if (phien.loiHoSo) return <ThongBao tieuDe="Không vào được app" noiDung={phien.loiHoSo} />
  if (phien.thieuHoSo || !phien.hoSo)
    return (
      <ThongBao
        tieuDe="Tài khoản chưa được cấp quyền"
        noiDung={`Tài khoản ${phien.email ?? ''} chưa có hồ sơ nhân viên. Nhờ Admin tạo hồ sơ với mã ${phien.uid}.`}
      />
    )
  if (phien.hoSo.TrangThai === 'Inactive')
    return <ThongBao tieuDe="Tài khoản đã ngưng" noiDung="Liên hệ Admin nếu đây là nhầm lẫn." />

  const vaiTro = phien.hoSo.VaiTro
  const laAdmin = vaiTro === 'Admin'
  // Tab theo vai trò. Khách hàng: Sales, Điều phối cũng thêm/sửa được — họ là
  // người gặp khách mới. Xe, Sản phẩm (giá): chỉ Admin.
  // Tài xế / phụ xe: không có Trang chủ — mở app là vào thẳng chuyến của mình
  // (MIA: app tài xế càng ít tab càng tốt).
  const tab: { ma: Man; ten: string; icon: string }[] = [
    ...(vaiTro === 'TaiXe' || vaiTro === 'PhuXe' ? [] : [{ ma: 'trangchu' as Man, ten: 'Tổng quan', icon: 'trangchu' }]),
    ...(laAdmin || vaiTro === 'DieuPhoi' ? [{ ma: 'dieuphoi' as Man, ten: 'Điều phối', icon: 'dieuphoi' }] : []),
    ...(vaiTro === 'TaiXe' || vaiTro === 'PhuXe' ? [{ ma: 'chuyen' as Man, ten: 'Chuyến của tôi', icon: 'chuyen' }] : []),
    ...(laAdmin || vaiTro === 'Sales' || vaiTro === 'DieuPhoi' ? [{ ma: 'donhang' as Man, ten: 'Đơn hàng', icon: 'donhang' }] : []),
    ...(laAdmin || vaiTro === 'ThuKho' || vaiTro === 'KeToan' ? [{ ma: 'kho' as Man, ten: 'Kho', icon: 'kho' }] : []),
    ...(laAdmin || vaiTro === 'KeToan' ? [{ ma: 'ketoan' as Man, ten: 'Kế toán', icon: 'ketoan' }] : []),
    ...(vaiTro === 'KeToan' || vaiTro === 'ThuKho' ? [{ ma: 'baocao' as Man, ten: 'Báo cáo', icon: 'baocao' }] : []),
    ...(vaiTro === 'Sales' || vaiTro === 'DieuPhoi' ? [{ ma: 'khach' as Man, ten: 'Khách hàng', icon: 'khach' }] : []),
    ...(laAdmin ? [{ ma: 'danhmuc' as Man, ten: 'Quản trị', icon: 'danhmuc' }] : []),
  ]
  // Màn con của Quản trị (Admin, gồm cả Báo cáo): không có nút riêng trên dải tab — nút
  // "Quản trị" sáng khi đang ở đó, và có "‹ Quản trị" để quay về.
  const conDanhMuc: Man[] = ['baocao', 'khach', 'sanpham', 'xe', 'nhanvien', 'ncc', 'nhatky']
  const trongDanhMuc = laAdmin && man != null && (qt != null || conDanhMuc.includes(man))
  const chiMuc = trongDanhMuc && qt != null
  const manMacDinh: Man = vaiTro === 'TaiXe' || vaiTro === 'PhuXe' ? 'chuyen' : 'trangchu'
  const manHien: Man = man && (tab.some((t) => t.ma === man) || trongDanhMuc) ? man : manMacDinh
  const nutSang: Man = trongDanhMuc ? 'danhmuc' : manHien

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-row">
          <div className="app-thuong-hieu">
            <Logo />
            <div>
              <div className="app-title">Đại Phúc Khang</div>
              <div className="app-subtitle">{phien.hoSo.HoTen} · {TEN_VAI_TRO[vaiTro] ?? vaiTro}</div>
            </div>
          </div>
          <div className="app-header-phai">
            <span className={'status-pill ' + (coMang ? 'status-online' : 'status-offline')} role="status">
              <span className="dot" />{coMang ? 'Có mạng' : 'Mất mạng'}
            </span>
            <div className="dau-nut">
              <button className={'nut-dau nut-co-chu' + (chuTo ? ' dang' : '')} onClick={() => setChuTo(!chuTo)} aria-pressed={chuTo}
                aria-label="Chữ to" title={chuTo ? 'Đang bật chữ to — bấm để về cỡ thường' : 'Bật chữ to'}>
                <span aria-hidden="true">A<span className="nut-co-chu-to">A</span></span>
              </button>
              <button className="nut-dau nut-in" onClick={() => window.print()} aria-label="In trang này">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="1.5" /><path d="M7 14h10v7H7z" />
                </svg>In
              </button>
              <button className="nut-dau" onClick={() => dangXuat()}>Đăng xuất</button>
            </div>
          </div>
        </div>
      </header>
      {tab.length > 1 && (
        <nav className="tabbar" aria-label="Chức năng">
          {tab.map((t) => (
            <button key={t.ma} className={nutSang === t.ma ? 'active' : ''} aria-current={nutSang === t.ma ? 'page' : undefined} onClick={() => chonTab(t.ma)}>
              <span className="tabbar-boc"><Icon ten={t.icon} /></span>
              <span className="tabbar-nhan">{t.ten}</span>
            </button>
          ))}
        </nav>
      )}
      {trongDanhMuc && (
        <div className="thanh-quay-lai">
          <button className="nut-quay-lai" onClick={() => chonTab('danhmuc')}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>Quản trị
          </button>
          {qt && <h1 className="man-con-tieu-de">{qt.ten}</h1>}
        </div>
      )}
      <main className={'noi-dung' + (tab.length > 1 ? ' co-tabbar' : '')}>
        {manHien === 'baocao' ? (
          <BaoCao key={'bc' + lanDi} vaiTro={vaiTro} mucBanDau={mucDi} chiMuc={chiMuc} />
        ) : manHien === 'ketoan' ? (
          <KeToan key={'kt' + lanDi} uid={phien.uid} tenToi={phien.hoSo.HoTen} laAdmin={laAdmin} mucBanDau={mucDi} chiMuc={chiMuc} />
        ) : manHien === 'chuyen' ? (
          <ChuyenCuaToi uid={phien.uid} tenToi={phien.hoSo.HoTen} />
        ) : manHien === 'kho' ? (
          <Kho key={'kho' + lanDi} vaiTro={vaiTro} mucBanDau={mucDi} chiMuc={chiMuc} />
        ) : manHien === 'dieuphoi' ? (
          <DieuPhoi uid={phien.uid} />
        ) : manHien === 'donhang' ? (
          <DonHang uid={phien.uid} tenToi={phien.hoSo.HoTen} duocGan={laAdmin || vaiTro === 'DieuPhoi'} />
        ) : manHien === 'nhanvien' ? (
          <NhanVien uidToi={phien.uid} emailToi={phien.email} />
        ) : manHien === 'nhatky' ? (
          <NhatKyThayDoi />
        ) : manHien === 'xe' ? (
          <DanhMuc key="xe" ch={XE} uid={phien.uid} duocSua={laAdmin} />
        ) : manHien === 'sanpham' ? (
          <DanhMuc key="sp" ch={SAN_PHAM} uid={phien.uid} duocSua={laAdmin} />
        ) : manHien === 'danhmuc' ? (
          <MenuQuanTri mo={moQT} />
        ) : manHien === 'ncc' ? (
          <DanhMuc key="ncc" ch={NHA_CUNG_CAP} uid={phien.uid} duocSua={laAdmin} />
        ) : manHien === 'khach' ? (
          <DanhMuc key="kh" ch={KHACH_HANG} uid={phien.uid} duocSua />
        ) : (
          <TongQuan vaiTro={vaiTro} di={di} />
        )}
      </main>
    </div>
  )
}
