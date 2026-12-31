import {QuyDoiNcc} from './QuyDoiNcc'
// Danh sách hàng hóa (09/12/2026, theo mẫu Vicky gửi): bộ lọc bên trái, bảng
// một dòng / sản phẩm: giá bán, giá vốn (giá nhập gần nhất), tồn kho, trên xe,
// khách đặt, bán TB/ngày, dự kiến hết hàng. Dòng tổng ở đầu bảng.
// Chỉ ĐỌC — sửa giá / thêm sản phẩm vẫn ở "Thiết lập giá & sản phẩm".
import { useMemo, useState } from 'react'
import { collection, limit, orderBy, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { dongTon, hangDonCho, hangTrenXe, khopTinhTrang, tomTheoDonVi, type TheoSp, type TinhTrang } from '../lib/tonKho'
import { banTrungBinh, duKienHet, giaNhapGanNhat, type PhieuGiaoSL, type PhieuNhapGV } from '../lib/hangHoa'
import { gopTheoTon, lapBangTon } from '../../functions/src/tonTheo'

interface SP { TonTheo?: string | null; Ten: string; DonVi?: string; GiaBan?: number; CoVo?: boolean; TrangThai?: string; TaoLuc?: { toDate(): Date } }
type LocTon = TinhTrang | 'saphet'
const LOC_TON: [LocTon, string][] = [['tatca', 'Tất cả'], ['con', 'Còn hàng trong kho'], ['het', 'Hết hàng'], ['am', 'Âm kho'], ['saphet', 'Sắp hết (≤ 7 ngày)'], ['vuot', 'Đơn đặt vượt tồn']]
const SO_NGAY_TB = 30

export default function HangHoa() {
  const { co } = useQuyen()
  const xemGiaVon = co('kho')
  const homNay = ngayVN()
  const [tim, setTim] = useState('')
  const [locTon, setLocTon] = useState<LocTon>('tatca')
  const [trangThai, setTrangThai] = useState<'dangban' | 'ngung' | 'tatca'>('dangban')
  const [moLoc, setMoLoc] = useState(false) // điện thoại: bộ lọc thu gọn
  const [tu] = useState(() => ngayVN(-SO_NGAY_TB))

  const { ds: spRaw, loi } = useNghe<SP>(() => collection(db, 'SanPham'), [])
  const { ds: ton } = useNghe<{ Day?: number }>(() => collection(db, 'TonKho'), [])
  const { ds: trenXe } = useNghe<{ Hang?: TheoSp }>(() => collection(db, 'TrenXe'), [])
  const { ds: chuyen } = useNghe<{ XeId: string; TrangThai: string; HangDaChuyen?: boolean }>(
    () => query(collection(db, 'Chuyen'), where('TrangThai', 'in', ['LapKeHoach', 'DaXuatKho', 'DangGiao', 'VeKho'])), [])
  const { ds: don } = useNghe<{ TrangThai: string; ChuyenId?: string | null; Dong: { SanPhamId: string; SoLuong: number }[] }>(
    () => query(collection(db, 'DonHang'), where('TrangThai', 'in', ['Moi', 'DaGan'])), [])
  const { ds: giao } = useNghe<PhieuGiaoSL & { ChuyenId: string }>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tu)), [tu])
  // Hàng đã giao của chuyến đang chạy: lấy theo chuyến (chuyến mở lâu hơn số ngày trên vẫn trừ đủ).
  const idChay = (chuyen ?? []).filter((c) => c.TrangThai !== 'LapKeHoach' && !c.HangDaChuyen).map((c) => c.id).sort().slice(0, 30)
  const { ds: giaoChay } = useNghe<PhieuGiaoSL & { ChuyenId: string }>(
    () => query(collection(db, 'PhieuGiao'), where('ChuyenId', 'in', idChay.length ? idChay : ['-'])), [idChay.join(',')])
  // PhieuNhap chỉ người có quyền Kho đọc được — người khác không mở truy vấn (khỏi lỗi quyền).
  const { ds: nhap } = useNghe<PhieuNhapGV>(
    () => query(collection(db, xemGiaVon ? 'PhieuNhap' : 'SanPham'), ...(xemGiaVon ? [orderBy('Ngay', 'desc'), limit(300)] : [limit(1)])), [xemGiaVon])

  // Hàng KM tồn chung (tonTheo.ts): không có dòng riêng, số (cả bán TB/ngày) nằm ở dòng gốc.
  const bang = useMemo(() => lapBangTon(spRaw ?? []), [spRaw])
  const xe = useMemo(() => hangTrenXe(trenXe ?? [], chuyen ?? [], giaoChay ?? [], bang), [trenXe, chuyen, giaoChay, bang])
  const cho = useMemo(() => hangDonCho(don ?? [], chuyen ?? [], bang), [don, chuyen, bang])
  const gv = useMemo(() => (xemGiaVon ? giaNhapGanNhat(nhap ?? []) : {}), [nhap, xemGiaVon])
  const tb = useMemo(() => gopTheoTon(banTrungBinh((giao ?? []).filter((p) => p.Ngay < homNay), SO_NGAY_TB), bang), [giao, homNay, bang])
  const tonMap = new Map((ton ?? []).map((t) => [t.id, t.Day ?? 0]))

  const tatCa = (spRaw ?? [])
    .filter((s) => !bang[s.id])
    .filter((s) => trangThai === 'tatca' || (trangThai === 'ngung') === (s.TrangThai === 'Inactive'))
    .sort((a, b) => a.Ten.localeCompare(b.Ten, 'vi'))
    .map((s) => {
      const d = dongTon(s.id, tonMap.get(s.id) ?? 0, xe, cho)
      const banNgay = tb[s.id] ?? 0
      return { sp: s, ...d, banNgay, dk: duKienHet(d.ton, banNgay, homNay), gia: gv[s.id] }
    })
  type Dong = (typeof tatCa)[number]
  const khop = (d: Dong, l: LocTon) => (l === 'saphet' ? d.dk.loai === 'ngay' && d.dk.soNgay <= 7 : khopTinhTrang(d, l))
  const dem = Object.fromEntries(LOC_TON.map(([m]) => [m, tatCa.filter((d) => khop(d, m)).length])) as Record<LocTon, number>
  const q = tim.trim().toLowerCase()
  const ds = tatCa.filter((d) => khop(d, locTon) && (!q || `${d.sp.Ten} ${d.sp.DonVi ?? ''}`.toLowerCase().includes(q)))
  const dvt = (d: Dong) => String(d.sp.DonVi ?? '').toLowerCase()
  const giaTriTon = ds.reduce((s, d) => s + Math.max(0, d.ton) * (d.gia?.gia ?? 0), 0)
  const thieuGia = ds.filter((d) => d.ton > 0 && !d.gia).length

  return (
    <div className="man man-rong hh">
      <aside className="hh-loc">
        <section className="the the-rong">
          <label className="hh-tim">
            <span className="an-chu">Tìm hàng</span>
            <input type="search" placeholder="Theo tên, đơn vị" value={tim} onChange={(e) => setTim(e.target.value)} />
          </label>
          <button type="button" className="nut-vien hh-nut-loc" aria-expanded={moLoc} onClick={() => setMoLoc(!moLoc)}>
            Bộ lọc{locTon !== 'tatca' || trangThai !== 'dangban' ? ' •' : ''}
          </button>
        </section>
        <section className={'the the-rong hh-loc-phu' + (moLoc ? ' mo' : '')}>
          <h3>Tồn kho</h3>
          {LOC_TON.map(([m, ten]) => (
            <label key={m} className="hh-chon">
              <input type="radio" name="hh-ton" checked={locTon === m} onChange={() => setLocTon(m)} />
              <span>{ten}</span><small>{dem[m]}</small>
            </label>
          ))}
        </section>
        <section className={'the the-rong hh-loc-phu' + (moLoc ? ' mo' : '')}>
          <h3>Trạng thái hàng</h3>
          {([['dangban', 'Đang kinh doanh'], ['ngung', 'Ngừng kinh doanh'], ['tatca', 'Tất cả']] as const).map(([m, ten]) => (
            <label key={m} className="hh-chon">
              <input type="radio" name="hh-tt" checked={trangThai === m} onChange={() => setTrangThai(m)} />
              <span>{ten}</span>
            </label>
          ))}
        </section>
      </aside>

      <section className="the the-rong hh-bang">
        <div className="tq-dau">
          <h2>Hàng hóa <small className="ghi-chu">· {ds.length} mặt hàng</small></h2>
          {xemGiaVon && <p className="ghi-chu">Giá trị tồn ≈ <b>{dinhDangSo(giaTriTon)}đ</b>{thieuGia ? ` · ${thieuGia} mặt hàng chưa có giá nhập` : ''}</p>}
        </div>
        {co('nhaphang') && <QuyDoiNcc/>}
        {loi && <p className="loi">{loi}</p>}
        {!spRaw ? <p className="ghi-chu">Đang tải…</p> : (
          <div className="bang-cuon">
            <table className="bang-bc hh-tb">
              <thead>
                <tr>
                  <th>Tên hàng</th><th className="an-dt">ĐVT</th><th>Giá bán</th>{xemGiaVon && <th className="an-dt">Giá vốn</th>}<th>Tồn kho</th><th>Trên xe</th><th>Khách đặt</th>
                  <th>Bán TB/ngày</th><th>Dự kiến hết</th><th className="an-hep">Ngày tạo</th>
                </tr>
              </thead>
              <tbody>
                <tr className="hh-tong">
                  <td>Tổng</td><td className="an-dt" />
                  <td />{xemGiaVon && <td className="an-dt" />}
                  <td>{tomTheoDonVi(ds.map((d) => ({ so: d.ton, dvt: dvt(d) })))}</td>
                  <td>{tomTheoDonVi(ds.map((d) => ({ so: d.xe, dvt: dvt(d) })))}</td>
                  <td>{tomTheoDonVi(ds.map((d) => ({ so: d.cho, dvt: dvt(d) })))}</td>
                  <td /><td /><td className="an-hep" />
                </tr>
                {ds.map((d) => (
                  <tr key={d.id} className={d.sp.TrangThai === 'Inactive' ? 'hh-ngung' : ''}>
                    <td><b>{d.sp.Ten}</b>{d.sp.CoVo && <small className="ghi-chu"> · có vỏ</small>}</td>
                    <td className="an-dt">{d.sp.DonVi ?? ''}</td>
                    <td>{dinhDangSo(d.sp.GiaBan ?? 0)}</td>
                    {xemGiaVon && <td className="an-dt">{d.gia ? <span title={`Lần nhập ${hienNgay(d.gia.ngay)}`}>{dinhDangSo(d.gia.gia)}</span> : <span className="ghi-chu">—</span>}</td>}
                    <td className={d.ton < 0 ? 'so-am' : ''}>{dinhDangSo(d.ton)}</td>
                    <td>{d.xe ? dinhDangSo(d.xe) : ''}</td>
                    <td className={d.coTheBan < 0 ? 'so-am' : ''}>{d.cho ? dinhDangSo(d.cho) : ''}</td>
                    <td>{d.banNgay ? (Math.round(d.banNgay * 10) / 10).toLocaleString('vi-VN') : ''}</td>
                    <td>
                      {d.dk.loai === 'het' ? <span className="nhan-tt tt-Huy">Đã hết</span>
                        : d.dk.loai === 'khongban' ? <span className="ghi-chu">—</span>
                        : <span className={d.dk.soNgay <= 7 ? 'so-am' : ''}>{hienNgay(d.dk.ngay)} <small className="ghi-chu">({d.dk.soNgay} ngày)</small></span>}
                    </td>
                    <td className="an-hep">{d.sp.TaoLuc ? d.sp.TaoLuc.toDate().toLocaleDateString('vi-VN') : ''}</td>
                  </tr>
                ))}
                {ds.length === 0 && <tr><td colSpan={10} className="ghi-chu">Không có mặt hàng nào khớp bộ lọc.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <p className="ghi-chu hh-chu-thich">
          {xemGiaVon && 'Giá vốn = đơn giá lần nhập gần nhất (chưa phải giá vốn bình quân). '}
          Bán TB/ngày tính trên {SO_NGAY_TB} ngày gần nhất (không gồm hôm nay). Khách đặt = đơn chưa xuất kho.
        </p>
      </section>
    </div>
  )
}
