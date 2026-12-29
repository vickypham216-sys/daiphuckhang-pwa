import ChuongHuy from './components/ChuongHuy'
import { useEffect, useState, type FormEvent } from 'react'
import { Icon, Logo } from './components/BieuTuong'
import { docChuTo, ghiChuTo, useCoMang } from './lib/mang'
import { dangNhap, dangXuat, guiEmailDatLaiMatKhau, usePhienDangNhap } from './lib/auth'
import { DUOI_EMAIL_NOI_BO, emailDangNhap } from '../functions/src/nhanVienLogic'
import NhanVien from './screens/NhanVien'
import NhatKyThayDoi from './screens/NhatKyThayDoi'
import PhanQuyen from './screens/PhanQuyen'
import { CungCapQuyen, useTinhQuyen } from './lib/quyen'
import ChiTietKhach from './screens/ChiTietKhach'
import DanhMuc from './screens/DanhMuc'
import BangKhach from './screens/BangKhach'
import DonHang from './screens/DonHang'
import DieuPhoi from './screens/DieuPhoi'
import Kho from './screens/Kho'
import ChuyenCuaToi from './screens/ChuyenCuaToi'
import KeToan from './screens/KeToan'
import BaoCao from './screens/BaoCao'
import TongQuan from './screens/TongQuan'
import HangHoa from './screens/HangHoa'
import MenuNgang, { BangMenu, UU_TIEN_TAB, MOI_MUC, duongMuc, locMenu, moTabMoi, mucTuDuong, type MucMenu } from './components/MenuNgang'
import { KHACH_HANG, NHA_CUNG_CAP, SAN_PHAM, XE } from './screens/cauHinhDanhMuc'
import { TEN_VAI_TRO } from './types'
import { dangLaApp } from './lib/caiDat'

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
          {!dangLaApp() && <a className="dn-cai" href="/cai-dat">📲 Cài app vào điện thoại</a>}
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

type Man = 'trangchu' | 'hanghoa' | 'ncc' | 'baocao' | 'ketoan' | 'chuyen' | 'kho' | 'dieuphoi' | 'donhang' | 'khach' | 'sanpham' | 'xe' | 'nhanvien' | 'nhatky' | 'phanquyen'

type MucQT = MucMenu

/** Ghi địa chỉ mục đang mở (để Quay lại / tải lại / mở tab mới đúng mục). */
function ghiDuong(hash: string) {
  if (location.hash === hash || (!hash && !location.hash)) return
  history.pushState(null, '', hash || location.pathname + location.search)
}

export default function App() {
  const phien = usePhienDangNhap()
  // null = chưa bấm tab nào → mở màn mặc định theo vai trò.
  const [man, setMan] = useState<Man | null>(null)
  // "Chỉ đường" từ Tổng quan: mở tab + mục con. `lanDi` đổi key để màn gắn lại
  // với mục mới (kể cả khi đang đứng sẵn ở tab đó).
  const [mucDi, setMucDi] = useState<string | undefined>(undefined)
  const [lanDi, setLanDi] = useState(0)
  // Mục đang mở từ menu ngang (null = Tổng quan / Chuyến của tôi).
  const [qt, setQt] = useState<MucQT | null>(null)
  const [moTk, setMoTk] = useState(false)
  const [moBang, setMoBang] = useState(false)
  // "Chỉ đường" từ Tổng quan: tìm mục menu khớp màn + mục con.
  const di = (m: string, muc?: string) => {
    const goc = MOI_MUC.find((x) => x.man === m && x.con === muc) ?? MOI_MUC.find((x) => x.man === m)
    setQt(goc ? { ...goc, con: muc ?? goc.con } : null); setMan(m as Man); setMucDi(muc); setLanDi((x) => x + 1); ghiDuong(goc ? duongMuc(goc) : ''); window.scrollTo(0, 0)
  }
  const moQT = (m: MucQT) => { setQt(m); setMan(m.man as Man); setMucDi(m.con); setLanDi((x) => x + 1); ghiDuong(duongMuc(m)); window.scrollTo(0, 0) }
  const chonTab = (m: Man) => { setQt(null); setMan(m); setMucDi(undefined); ghiDuong(''); window.scrollTo(0, 0) }
  // Mở theo địa chỉ (#m=…): tab mới, tải lại trang, nút Quay lại. Đổi tài khoản → theo
  // địa chỉ hiện tại (không có thì màn mặc định), không giữ mục của người trước.
  useEffect(() => {
    const theoDuong = () => {
      const m = mucTuDuong(location.hash)
      setQt(m); setMan(m ? (m.man as Man) : null); setMucDi(m?.con); setLanDi((x) => x + 1)
    }
    theoDuong()
    window.addEventListener('popstate', theoDuong)
    return () => window.removeEventListener('popstate', theoDuong)
  }, [phien.uid])
  const coMang = useCoMang()
  const [chuTo, setChuTo] = useState(docChuTo)
  useEffect(() => ghiChuTo(chuTo), [chuTo])
  // Bộ màu theo VAI TRÒ (không theo tab): tài xế "Sổ Kho", còn lại "Nhãn Chai".
  const vaiTroHs = phien.hoSo?.VaiTro
  useEffect(() => {
    document.documentElement.setAttribute('data-giaodien', vaiTroHs === 'TaiXe' || vaiTroHs === 'PhuXe' ? 'taixe' : 'admin')
  }, [vaiTroHs])
  const quyen = useTinhQuyen(phien.hoSo)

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
  const { laAdmin, co } = quyen
  const laTaiXe = vaiTro === 'TaiXe' || vaiTro === 'PhuXe'
  // Thủ kho cũng đi giao (22/12/2026, Vicky): có thêm "Chuyến của tôi", vẫn giữ màn kho.
  const diGiao = laTaiXe || vaiTro === 'ThuKho'
  const duocMuc = (m: MucQT) => m.q.some((x) => (x === 'admin' ? laAdmin : co(x)))
  const nhom = locMenu(duocMuc)
  const manMacDinh: Man = laTaiXe ? 'chuyen' : 'trangchu'
  const manHien: Man = qt && duocMuc(qt) ? (qt.man as Man) : man === 'chuyen' && diGiao ? 'chuyen' : manMacDinh
  const chiMuc = qt != null
  const nhomSang = qt ? nhom.find((n) => n.cot.some((c) => c.muc.some((m) => m.ten === qt.ten)))?.ten ?? null : manHien === 'trangchu' ? 'Tổng quan' : null
  const coMenu = nhom.length > 0
  // Thanh tab đáy (chỉ điện thoại): Tổng quan + 3 lối tắt theo quyền + Menu.
  const loiTat = UU_TIEN_TAB.map((t) => ({ ...t, muc: MOI_MUC.find((m) => m.ten === t.ten)! })).filter((t) => t.muc && duocMuc(t.muc)).slice(0, diGiao && !laTaiXe ? 2 : 3)
  const trongLoiTat = qt != null && loiTat.some((t) => t.muc.ten === qt.ten)

  return (
    <CungCapQuyen q={quyen}>
    <div className="app">
      <header className={'app-header' + (coMenu ? ' co-menu' : '')}>
        <div className="app-header-row">
          <button className="app-thuong-hieu" onClick={() => chonTab(manMacDinh)} aria-label="Về trang đầu">
            <Logo />
            <span className="app-chu">
              <span className="app-title">Đại Phúc Khang</span>
              <span className="app-subtitle">{phien.hoSo.HoTen} · {TEN_VAI_TRO[vaiTro] ?? vaiTro}</span>
            </span>
          </button>
          {coMenu && <MenuNgang nhom={nhom} dang={qt} nhomSang={nhomSang} mo={moQT} tongQuan={laTaiXe ? undefined : () => chonTab('trangchu')} />}
          <div className="app-header-phai">
            {diGiao && coMenu && <button className={'nut-dau' + (manHien === 'chuyen' ? ' dang' : '')} onClick={() => chonTab('chuyen')}>Chuyến của tôi</button>}
            {laAdmin && <ChuongHuy uid={phien.uid} />}
            {co('donhang') && (
              <button className="nut-ban-hang" onClick={() => moQT(MOI_MUC.find((m) => m.man === 'donhang')!)}>
                <Icon ten="donhang" co={18} />Bán hàng
              </button>
            )}
            <div className="tk">
              <button className="nut-dau nut-tk" aria-expanded={moTk} aria-haspopup="menu" onClick={() => setMoTk(!moTk)}
                aria-label={`Tài khoản ${phien.hoSo.HoTen} — ${coMang ? 'có mạng' : 'mất mạng'}`}>
                <span className={'dot ' + (coMang ? 'on' : 'off')} aria-hidden="true" />
                <span className="nut-tk-ten">{phien.hoSo.HoTen.split(' ').slice(-1)[0]}</span>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {moTk && (
                <div className="tk-tha" role="menu">
                  <p className="tk-dau"><b>{phien.hoSo.HoTen}</b><small>{TEN_VAI_TRO[vaiTro] ?? vaiTro} · {coMang ? 'Có mạng' : 'Mất mạng'}</small></p>
                  <button role="menuitem" onClick={() => setChuTo(!chuTo)} aria-pressed={chuTo}>{chuTo ? '✓ Chữ to (đang bật)' : 'Chữ to'}</button>
                  <button role="menuitem" onClick={() => { setMoTk(false); window.print() }}>In trang này</button>
                  <button role="menuitem" onClick={() => location.assign('/cai-dat')}>Cài app / gửi link cài</button>
                  <button role="menuitem" onClick={() => dangXuat()}>Đăng xuất</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      {coMenu && (
        <nav className="tabbar" aria-label="Chức năng">
          {!laTaiXe && (
            <button className={manHien === 'trangchu' && !moBang ? 'active' : ''} onClick={() => { setMoBang(false); chonTab('trangchu') }}>
              <span className="tabbar-boc"><Icon ten="trangchu" /></span><span className="tabbar-nhan">Tổng quan</span>
            </button>
          )}
          {diGiao && (
            <button className={manHien === 'chuyen' && !moBang ? 'active' : ''} onClick={() => { setMoBang(false); chonTab('chuyen') }}>
              <span className="tabbar-boc"><Icon ten="chuyen" /></span><span className="tabbar-nhan">Chuyến</span>
            </button>
          )}
          {loiTat.map((t) => (
            <button key={t.ten} className={qt?.ten === t.ten && !moBang ? 'active' : ''} onClick={() => { setMoBang(false); moQT(t.muc) }}>
              <span className="tabbar-boc"><Icon ten={t.icon} /></span><span className="tabbar-nhan">{t.nhan}</span>
            </button>
          ))}
          <button className={moBang || (qt != null && !trongLoiTat) ? 'active' : ''} aria-expanded={moBang} onClick={() => setMoBang(!moBang)}>
            <span className="tabbar-boc"><Icon ten="danhmuc" /></span><span className="tabbar-nhan">Menu</span>
          </button>
        </nav>
      )}
      {moBang && <BangMenu nhom={nhom} dang={qt} mo={moQT} dong={() => setMoBang(false)} />}
      {qt && duocMuc(qt) && <div className="thanh-tieu-de"><h1 className="man-con-tieu-de">{qt.ten}</h1>
        <button type="button" className="nut-tab-moi" onClick={() => moTabMoi(qt)} title="Mở mục này trong tab / cửa sổ mới để xem song song">⧉ Mở tab mới</button></div>}
      <main className={'noi-dung' + (coMenu ? ' co-tabbar' : '')} onClick={() => moTk && setMoTk(false)}>
        {manHien === 'baocao' ? (
          <BaoCao key={'bc' + lanDi} mucBanDau={mucDi} chiMuc={chiMuc} uid={phien.uid} tenToi={phien.hoSo.HoTen} />
        ) : manHien === 'ketoan' ? (
          <KeToan key={'kt' + lanDi} uid={phien.uid} tenToi={phien.hoSo.HoTen} mucBanDau={mucDi} chiMuc={chiMuc} />
        ) : manHien === 'chuyen' ? (
          <ChuyenCuaToi uid={phien.uid} tenToi={phien.hoSo.HoTen} />
        ) : manHien === 'kho' ? (
          <Kho key={'kho' + lanDi} mucBanDau={mucDi} chiMuc={chiMuc} />
        ) : manHien === 'dieuphoi' ? (
          <DieuPhoi uid={phien.uid} />
        ) : manHien === 'donhang' ? (
          <DonHang uid={phien.uid} tenToi={phien.hoSo.HoTen} duocGan={co('dieuphoi')} />
        ) : manHien === 'nhanvien' ? (
          <NhanVien uidToi={phien.uid} emailToi={phien.email} />
        ) : manHien === 'phanquyen' ? (
          <PhanQuyen />
        ) : manHien === 'nhatky' ? (
          <NhatKyThayDoi />
        ) : manHien === 'xe' ? (
          <DanhMuc key="xe" ch={XE} uid={phien.uid} duocSua={co('xe')} bangKV />
        ) : manHien === 'sanpham' ? (
          <DanhMuc key="sp" ch={SAN_PHAM} uid={phien.uid} duocSua={co('sanpham')} duocSuaGhi={co('sanpham') || co('suagia')}
            chiSuaTruong={!co('sanpham') && co('suagia') ? ['GiaBan'] : undefined} bangKV />
        ) : manHien === 'hanghoa' ? (
          <HangHoa />
        ) : manHien === 'ncc' ? (
          <DanhMuc key="ncc" ch={NHA_CUNG_CAP} uid={phien.uid} duocSua={co('ncc')} bangKV />
        ) : manHien === 'khach' ? (
          <DanhMuc key="kh" ch={KHACH_HANG} uid={phien.uid} duocSua={co('khach')} duocSuaGhi={co('suakhach')} duocNgung={co('ngungkhach')} chiTiet={(x, sua) => <ChiTietKhach key={x.id} kh={x} sua={sua} tenToi={phien.hoSo!.HoTen} />}
            bang={(a) => <BangKhach ds={a.ds} loi={a.loi} nutThem={a.nutThem} chiTiet={a.moDong} />} />
        ) : (
          <TongQuan di={di} />
        )}
      </main>
    </div>
    </CungCapQuyen>
  )
}
