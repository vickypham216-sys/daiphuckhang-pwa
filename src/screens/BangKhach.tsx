// Danh sách khách hàng kiểu KiotViet (15/12/2026, Vicky gửi ảnh mẫu): cột lọc
// trái, bảng có dòng tổng, chọn cột, xuất Excel; bấm dòng mở chi tiết khách.
//   Nợ hiện tại = CongNoKhach.NoTien (đã chốt chuyến). Số ngày nợ: lib/dsKhach.
//   Tổng bán / giao dịch cuối: cộng phiếu giao trong khoảng "Thời gian" chọn —
//   đọc càng dài càng tốn lượt đọc Firestore, nên mặc định 3 tháng.
import { useMemo, useState, type ReactNode } from 'react'
import { collection, limit, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo, docSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import { soNgay } from '../lib/baoCao'
import { tongVo } from '../../functions/src/vo'
import type { DinhNghiaCot } from '../lib/cotBang'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import { sinhNhatSap, tongBanTheoKhach, trongKhoang, tuoiNoTheoKhach, type PhieuKH, type ThuKH, type TongBanKH, type TuoiNo } from '../lib/dsKhach'
import { soTrung, tenGon } from '../lib/trungKhach'
import { coToaDo, type ViTriKhach } from '../lib/viTri'
import { boDau, type BanGhi } from './DanhMuc'

type KH = BanGhi & { id: string }
interface DongKH {
  x: KH
  no: number | null
  noVo: number | null
  cocVo: number | null
  tuoi?: TuoiNo
  tb?: TongBanKH
  ngayTao: string | null
  nguoiTao: string
  /** Đã lưu vị trí trên bản đồ chưa; null = đang tải. */
  coViTri: boolean | null
}
interface CongNo { NoTien?: number; NoVo?: Record<string, number>; CocVo?: Record<string, number> }

const chuoi = (v: unknown) => (v == null ? '' : String(v))
const ngayVNso = (n: string | null | undefined) => (n ? n.split('-').reverse().join('/') : '')
const LOAI: Record<string, string> = { CaNhan: 'Cá nhân', CongTy: 'Công ty' }

const COT_KH: DinhNghiaCot<DongKH>[] = [
  { ma: 'maKH', ten: 'Mã khách hàng', nhom: 'Khách hàng', macDinh: true, lay: ({ x }) => chuoi(x.MaKH) },
  { ma: 'ten', ten: 'Tên khách hàng', nhom: 'Khách hàng', macDinh: true, lay: ({ x }) => chuoi(x.Ten) },
  { ma: 'sdt', ten: 'Điện thoại', nhom: 'Khách hàng', macDinh: true, lay: ({ x }) => chuoi(x.SoDienThoai) },
  { ma: 'ghiChu', ten: 'Ghi chú', nhom: 'Khách hàng', macDinh: true, lay: ({ x }) => chuoi(x.GhiChu) },
  { ma: 'diaChi', ten: 'Địa chỉ', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.DiaChi) },
  { ma: 'viTri', ten: 'Vị trí bản đồ', nhom: 'Khách hàng', lay: ({ coViTri }) => (coViTri == null ? '' : coViTri ? 'Đã có' : 'Chưa có') },
  { ma: 'khuVuc', ten: 'Khu vực', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.KhuVuc) },
  { ma: 'phuongXa', ten: 'Phường / xã', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.PhuongXa) },
  { ma: 'nhom', ten: 'Nhóm khách', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.Nhom) },
  { ma: 'loai', ten: 'Loại khách', nhom: 'Khách hàng', lay: ({ x }) => LOAI[chuoi(x.LoaiNguoiMua)] ?? '' },
  { ma: 'gioiTinh', ten: 'Giới tính', nhom: 'Khách hàng', lay: ({ x }) => (x.GioiTinh === 'Nam' ? 'Nam' : x.GioiTinh === 'Nu' ? 'Nữ' : '') },
  { ma: 'ngaySinh', ten: 'Ngày sinh', nhom: 'Khách hàng', lay: ({ x }) => ngayVNso(chuoi(x.NgaySinh)) },
  { ma: 'email', ten: 'Email', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.Email) },
  { ma: 'mst', ten: 'Mã số thuế', nhom: 'Khách hàng', lay: ({ x }) => chuoi(x.MaSoThue) },
  { ma: 'noHienTai', ten: 'Nợ hiện tại', nhom: 'Công nợ', macDinh: true, lay: ({ no }) => no },
  { ma: 'soNgayNo', ten: 'Số ngày nợ', nhom: 'Công nợ', macDinh: true, lay: ({ tuoi }) => tuoi?.soNgay ?? null },
  { ma: 'noTuNgay', ten: 'Nợ từ ngày', nhom: 'Công nợ', lay: ({ tuoi }) => (tuoi?.tuNgay ? ngayVNso(tuoi.tuNgay) : '') },
  { ma: 'noVo', ten: 'Nợ vỏ', nhom: 'Công nợ', lay: ({ noVo }) => noVo },
  { ma: 'cocVo', ten: 'Cọc vỏ đang giữ', nhom: 'Công nợ', lay: ({ cocVo }) => cocVo },
  { ma: 'tongBan', ten: 'Tổng bán', nhom: 'Bán hàng', macDinh: true, lay: ({ tb }) => tb?.tongBan ?? 0 },
  { ma: 'soLan', ten: 'Số lần mua', nhom: 'Bán hàng', lay: ({ tb }) => tb?.soLan ?? 0 },
  { ma: 'lanCuoi', ten: 'Giao dịch cuối', nhom: 'Bán hàng', lay: ({ tb }) => ngayVNso(tb?.lanCuoi) },
  { ma: 'ngayTao', ten: 'Ngày tạo', nhom: 'Khác', lay: ({ ngayTao }) => ngayVNso(ngayTao) },
  { ma: 'nguoiTao', ten: 'Người tạo', nhom: 'Khác', lay: ({ nguoiTao }) => nguoiTao },
  { ma: 'trangThai', ten: 'Trạng thái', nhom: 'Khác', lay: ({ x }) => (x.TrangThai === 'Inactive' ? 'Ngưng' : 'Đang dùng') },
]
const COT_NO = new Set(['noHienTai', 'soNgayNo', 'noTuNgay', 'noVo', 'cocVo'])
const COT_TONG = new Set(['noHienTai', 'noVo', 'cocVo', 'tongBan', 'soLan'])

type KyBan = '1thang' | '3thang' | '12thang' | 'tatca'
const KY_BAN: [KyBan, string][] = [['1thang', '30 ngày gần nhất'], ['3thang', '3 tháng gần nhất'], ['12thang', '12 tháng gần nhất'], ['tatca', 'Toàn thời gian']]
const NGAY_KY: Record<KyBan, number | null> = { '1thang': 30, '3thang': 91, '12thang': 365, tatca: null }
type LocGD = '' | '7' | '30' | 'qua30' | 'qua60' | 'chua'
const LOC_GD: [LocGD, string][] = [['', 'Tất cả'], ['7', 'Trong 7 ngày'], ['30', 'Trong 30 ngày'], ['qua30', 'Không mua trên 30 ngày'], ['qua60', 'Không mua trên 60 ngày'], ['chua', 'Không mua trong khoảng đọc']]
type LocSN = '' | 'homnay' | '7' | '30'
const LOC_SN: [LocSN, string][] = [['', 'Tất cả'], ['homnay', 'Hôm nay'], ['7', '7 ngày tới'], ['30', '30 ngày tới']]

/** Hai ô Từ / Tới (số tiền hoặc số ngày). */
function OKhoang({ nhan, gt, dat }: { nhan: string; gt: [string, string]; dat: (v: [string, string]) => void }) {
  return (
    <div className="kh-khoang">
      <span>{nhan}</span>
      <input inputMode="numeric" placeholder="Từ" aria-label={nhan + ' từ'} value={gt[0]} onChange={(e) => dat([e.target.value, gt[1]])} />
      <input inputMode="numeric" placeholder="Tới" aria-label={nhan + ' tới'} value={gt[1]} onChange={(e) => dat([gt[0], e.target.value])} />
    </div>
  )
}
const soO = (s: string) => { const n = docSo(s); return n == null || Number.isNaN(n) ? null : n }

export default function BangKhach({ ds, chiTiet, nutThem, loi: loiDs }: {
  ds: BanGhi[] | null
  chiTiet: (x: KH) => ReactNode
  nutThem?: ReactNode
  loi?: string | null
}) {
  const { co, laAdmin } = useQuyen()
  const homNay = ngayVN()
  const [tim, setTim] = useState('')
  const [moLoc, setMoLoc] = useState(false)
  const [mo, setMo] = useState<string | null>(null)
  const [kyBan, setKyBan] = useState<KyBan>('3thang')
  const [nhom, setNhom] = useState('')
  const [khuVuc, setKhuVuc] = useState('')
  const [nguoiTao, setNguoiTao] = useState('')
  const [loai, setLoai] = useState('')
  const [gioiTinh, setGioiTinh] = useState('')
  const [sinhNhat, setSinhNhat] = useState<LocSN>('')
  const [locGD, setLocGD] = useState<LocGD>('')
  const [locVT, setLocVT] = useState<'' | 'co' | 'chua'>('')
  const [locTrung, setLocTrung] = useState<'' | 'trung'>('')
  const [taoTu, setTaoTu] = useState('')
  const [taoDen, setTaoDen] = useState('')
  const [tongBan, setTongBan] = useState<[string, string]>(['', ''])
  const [noHT, setNoHT] = useState<[string, string]>(['', ''])
  const [ngayNo, setNgayNo] = useState<[string, string]>(['', ''])
  const [trangThai, setTrangThai] = useState<'dung' | 'ngung' | 'tatca'>('dung')

  const tuNgay = NGAY_KY[kyBan] == null ? null : ngayVN(-(NGAY_KY[kyBan]! - 1))
  const { ds: phieu, loi: loiPg } = useNghe<PhieuKH>(
    () => (tuNgay ? query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tuNgay)) : collection(db, 'PhieuGiao')), [tuNgay])
  // Hoá đơn ghi nợ mọi thời gian — chỉ để tính số ngày nợ.
  const { ds: phieuNo } = useNghe<PhieuKH>(() => query(collection(db, 'PhieuGiao'), where('TT.GhiNo', '>', 0)), [])
  const { ds: thuChon } = useNghe<ThuKH>(() => query(collection(db, 'PhieuThu'), where('PhanBo', '!=', null)), [])
  const { ds: chuyen } = useNghe<{ TrangThai: string }>(
    () => query(collection(db, 'Chuyen'), where('TrangThai', 'in', ['LapKeHoach', 'DaXuatKho', 'DangGiao', 'VeKho'])), [])
  // Công nợ: vai trò không được đọc → lỗi quyền → ẩn các cột nợ.
  const { ds: congNo, loi: loiNo } = useNghe<CongNo>(() => collection(db, 'CongNoKhach'), [])
  const coNo = !loiNo
  const docTen = laAdmin || co('dieuphoi')
  const { ds: nd } = useNghe<{ HoTen?: string }>(() => query(collection(db, docTen ? 'NguoiDung' : 'KhachHang'), ...(docTen ? [] : [limit(1)])), [docTen])

  const { ds: viTri, loi: loiVT } = useNghe<ViTriKhach>(() => collection(db, 'ViTriKhach'), [])
  const coVT = useMemo(() => viTri && new Set(viTri.filter(coToaDo).map((v) => v.id)), [viTri])

  const tenNguoi = useMemo(() => new Map(docTen ? (nd ?? []).map((n) => [n.id, n.HoTen ?? '']) : []), [nd, docTen])
  const tb = useMemo(() => tongBanTheoKhach(phieu ?? []), [phieu])
  const cnMap = useMemo(() => new Map((congNo ?? []).map((c) => [c.id, c])), [congNo])
  const tuoi = useMemo(() => {
    if (!phieuNo || !phieu || !chuyen || !thuChon) return new Map<string, TuoiNo>() // chưa tải đủ hoá đơn thì chưa tính (kẻo nhầm là nợ đầu kỳ)
    const gop = new Map<string, PhieuKH>()
    for (const p of [...(phieuNo ?? []), ...(phieu ?? [])] as (PhieuKH & { id: string })[]) gop.set(p.id, p)
    return tuoiNoTheoKhach(new Map((congNo ?? []).map((c) => [c.id, c.NoTien ?? 0])), [...gop.values()],
      new Set((chuyen ?? []).map((c) => c.id)), homNay, thuChon)
  }, [phieuNo, phieu, congNo, chuyen, homNay, thuChon])

  const tatCa: DongKH[] = useMemo(() => (ds ?? []).map((k) => {
    const x = k as KH
    const cn = cnMap.get(x.id)
    const tao = (x.TaoLuc as Timestamp | null | undefined)?.toDate?.()
    return {
      x,
      no: coNo ? cn?.NoTien ?? 0 : null,
      noVo: coNo ? tongVo(cn?.NoVo) : null,
      cocVo: coNo ? tongVo(cn?.CocVo) : null,
      tuoi: tuoi.get(x.id),
      tb: tb.get(x.id),
      ngayTao: tao ? ngayVN(0, tao) : null,
      nguoiTao: tenNguoi.get(chuoi(x.TaoBoi)) ?? '',
      coViTri: coVT ? coVT.has(x.id) : null,
    }
  }), [ds, cnMap, coNo, tuoi, tb, tenNguoi, coVT])

  const duyNhat = (f: (d: DongKH) => string) => [...new Set(tatCa.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const dsNhom = duyNhat((d) => chuoi(d.x.Nhom).trim())
  const dsKhuVuc = duyNhat((d) => chuoi(d.x.KhuVuc).trim())
  const dsNguoiTao = docTen ? duyNhat((d) => d.nguoiTao) : []

  // Nghi trùng tên: chỉ tính khi bật lọc (so từng cặp).
  const nghiTrung = useMemo(() => {
    if (!locTrung) return null
    const dung = (ds ?? []).filter((k) => k.TrangThai !== 'Inactive')
    const f = soTrung(dung)
    return new Set(dung.filter((k) => f(String(k.Ten ?? ''), k.id).length).map((k) => k.id!))
  }, [ds, locTrung])

  const q = boDau(tim.trim())
  const nghi = (d: DongKH) => (d.tb?.lanCuoi ? soNgay(d.tb.lanCuoi, homNay) - 1 : null)
  const khopGD = (d: DongKH) => {
    const n = nghi(d)
    switch (locGD) {
      case '7': return n != null && n < 7
      case '30': return n != null && n < 30
      case 'qua30': return n == null || n > 30
      case 'qua60': return n == null || n > 60
      case 'chua': return n == null
      default: return true
    }
  }
  const khopSN = (d: DongKH) => !sinhNhat || sinhNhatSap(chuoi(d.x.NgaySinh) || null, homNay, sinhNhat === 'homnay' ? 1 : Number(sinhNhat))
  const hien = tatCa
    .filter((d) => trangThai === 'tatca' || (trangThai === 'ngung') === (d.x.TrangThai === 'Inactive'))
    .filter((d) => !nhom || chuoi(d.x.Nhom).trim() === nhom)
    .filter((d) => !khuVuc || chuoi(d.x.KhuVuc).trim() === khuVuc)
    .filter((d) => !nguoiTao || d.nguoiTao === nguoiTao)
    .filter((d) => !locVT || d.coViTri === (locVT === 'co'))
    .filter((d) => !nghiTrung || nghiTrung.has(d.x.id))
    .filter((d) => !loai || d.x.LoaiNguoiMua === loai)
    .filter((d) => !gioiTinh || d.x.GioiTinh === gioiTinh)
    .filter((d) => (!taoTu || (d.ngayTao ?? '') >= taoTu) && (!taoDen || (d.ngayTao ?? '9') <= taoDen))
    .filter(khopSN)
    .filter(khopGD)
    .filter((d) => trongKhoang(d.tb?.tongBan, soO(tongBan[0]), soO(tongBan[1])))
    .filter((d) => !coNo || trongKhoang(d.no, soO(noHT[0]), soO(noHT[1])))
    .filter((d) => !coNo || ((soO(ngayNo[0]) == null && soO(ngayNo[1]) == null) || (d.tuoi?.soNgay != null && trongKhoang(d.tuoi.soNgay, soO(ngayNo[0]), soO(ngayNo[1])))))
    .filter((d) => !q || boDau(`${chuoi(d.x.MaKH)} ${chuoi(d.x.Ten)} ${chuoi(d.x.SoDienThoai)} ${chuoi(d.x.DiaChi)}`).includes(q))
    .sort((a, b) => (nghiTrung ? tenGon(chuoi(a.x.Ten)).localeCompare(tenGon(chuoi(b.x.Ten))) : 0) || chuoi(b.x.MaKH).localeCompare(chuoi(a.x.MaKH)) || chuoi(a.x.Ten).localeCompare(chuoi(b.x.Ten), 'vi'))

  const dsCot = coNo ? COT_KH : COT_KH.filter((c) => !COT_NO.has(c.ma))
  const { cot, chon, luu } = useCot('khachhang', dsCot)
  const cotHien = cot.filter((c) => coNo || !COT_NO.has(c.ma))
  const tongCot = (c: DinhNghiaCot<DongKH>) => (COT_TONG.has(c.ma) ? hien.reduce((t, d) => t + (Number(c.lay?.(d)) || 0), 0) : null)

  const soLoc = [nhom, khuVuc, nguoiTao, loai, locVT, locTrung, gioiTinh, sinhNhat, locGD, taoTu || taoDen, tongBan.join(''), noHT.join(''), ngayNo.join('')].filter(Boolean).length
    + (trangThai !== 'dung' ? 1 : 0)
  const xoaLoc = () => {
    setNhom(''); setKhuVuc(''); setNguoiTao(''); setLoai(''); setLocVT(''); setLocTrung(''); setGioiTinh(''); setSinhNhat(''); setLocGD('')
    setTaoTu(''); setTaoDen(''); setTongBan(['', '']); setNoHT(['', '']); setNgayNo(['', '']); setTrangThai('dung')
  }
  const chon1 = (nhan: string, v: string, dat: (v: string) => void, luaChon: [string, string][]) => (
    <label className="dh-loc-o">
      <span>{nhan}</span>
      <select value={v} onChange={(e) => dat(e.target.value)}>
        {luaChon.map(([g, n]) => <option key={g} value={g}>{n}</option>)}
      </select>
    </label>
  )
  const tatCaVa = (ds2: string[]): [string, string][] => [['', 'Tất cả'], ...ds2.map((n): [string, string] => [n, n])]
  const tongNo = hien.reduce((t, d) => t + (d.no ?? 0), 0)
  const tongBanHien = hien.reduce((t, d) => t + (d.tb?.tongBan ?? 0), 0)
  const tenKy = KY_BAN.find(([k]) => k === kyBan)![1].toLowerCase()
  const loi = loiDs ?? loiPg ?? loiVT

  return (
    <div className="man man-rong dh2 kh2">
      {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
      <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label="Bộ lọc khách hàng">
        <div className="dh2-trai-dau chi-dien-thoai">
          <b>Bộ lọc</b>
          <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
        </div>
        <details className="dh2-nhom" open>
          <summary>Khách hàng</summary>
          {chon1('Trạng thái', trangThai, (v) => setTrangThai(v as typeof trangThai), [['dung', 'Đang dùng'], ['ngung', 'Ngưng dùng'], ['tatca', 'Tất cả']])}
          {chon1('Trùng tên', locTrung, (v) => setLocTrung(v as typeof locTrung), [['', 'Tất cả'], ['trung', 'Nghi trùng tên']])}
          {dsNhom.length > 0 && chon1('Nhóm khách hàng', nhom, setNhom, tatCaVa(dsNhom))}
          {dsKhuVuc.length > 0 && chon1('Khu vực', khuVuc, setKhuVuc, tatCaVa(dsKhuVuc))}
          {chon1('Vị trí trên bản đồ', locVT, (v) => setLocVT(v as typeof locVT), [['', 'Tất cả'], ['chua', 'Chưa có vị trí'], ['co', 'Đã có vị trí']])}
          {chon1('Loại khách hàng', loai, setLoai, [['', 'Tất cả'], ['CaNhan', 'Cá nhân'], ['CongTy', 'Công ty']])}
          {chon1('Giới tính', gioiTinh, setGioiTinh, [['', 'Tất cả'], ['Nam', 'Nam'], ['Nu', 'Nữ']])}
          {chon1('Sinh nhật', sinhNhat, (v) => setSinhNhat(v as LocSN), LOC_SN)}
          {dsNguoiTao.length > 0 && chon1('Người tạo', nguoiTao, setNguoiTao, tatCaVa(dsNguoiTao))}
          <div className="kh-khoang">
            <span>Ngày tạo</span>
            <input type="date" aria-label="Tạo từ ngày" value={taoTu} max={homNay} onChange={(e) => setTaoTu(e.target.value)} />
            <input type="date" aria-label="Tạo đến ngày" value={taoDen} max={homNay} onChange={(e) => setTaoDen(e.target.value)} />
          </div>
        </details>
        <details className="dh2-nhom" open>
          <summary>Bán hàng</summary>
          {chon1('Thời gian tính tổng bán', kyBan, (v) => setKyBan(v as KyBan), KY_BAN)}
          <OKhoang nhan="Tổng bán" gt={tongBan} dat={setTongBan} />
          {chon1('Ngày giao dịch cuối', locGD, (v) => setLocGD(v as LocGD), LOC_GD)}
        </details>
        {coNo && (
          <details className="dh2-nhom" open>
            <summary>Công nợ</summary>
            <OKhoang nhan="Nợ hiện tại" gt={noHT} dat={setNoHT} />
            <OKhoang nhan="Số ngày nợ" gt={ngayNo} dat={setNgayNo} />
          </details>
        )}
        {soLoc > 0 && <button className="nut-chu dh2-bo-loc" onClick={xoaLoc}>Bỏ lọc ({soLoc})</button>}
        <div className="dh2-trai-cuoi chi-dien-thoai">
          <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {hien.length} khách</button>
        </div>
      </aside>

      <div className="dh2-phai">
        <section className="the the-rong dh2-dau">
          <div className="dh2-hang">
            <label className="dh2-tim">
              <span className="an-chu">Tìm khách hàng</span>
              <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Theo mã, tên, số điện thoại" />
            </label>
            <div className="dh2-nut">
              {nutThem}
              <button className={'nut-vien dh-nho chi-dien-thoai' + (soLoc ? ' dang-loc' : '')} onClick={() => setMoLoc(true)}>
                Bộ lọc{soLoc ? ` (${soLoc})` : ''}
              </button>
              <span className="chi-may-tinh-flex">
                <NutExcel cot={cotHien} ds={hien} tenFile={`Khach hang ${homNay}`} tenSheet="Khách hàng" />
                <NutCot ds={dsCot} chon={chon.filter((m) => coNo || !COT_NO.has(m))} luu={luu} />
              </span>
            </div>
          </div>
        </section>

        <section className="the the-rong dh2-bang">
          <div className="dh2-tom">
            <span>
              <b>{hien.length}</b> khách{coNo && <> · nợ hiện tại <b className={tongNo > 0 ? 'so-am' : ''}>{dinhDangSo(tongNo)}đ</b></>} · tổng bán {tenKy} <b>{dinhDangSo(tongBanHien)}đ</b>
            </span>
          </div>
          {loi && <p className="loi">{loi}</p>}
          {!ds && !loi && <p>Đang tải…</p>}
          {ds && hien.length === 0 && <p className="ghi-chu">{tim || soLoc ? 'Không có khách nào khớp.' : 'Chưa có khách hàng nào.'}</p>}
          {hien.length > 0 && (
            <div className="chi-may-tinh">
              <div className="bang-cuon dh2-cuon">
                <BangCot cot={cotHien} ds={hien} khoa={(d) => d.x.id} tong={tongCot} dongMo={mo}
                  chonDong={(d) => setMo(mo === d.x.id ? null : d.x.id)} moRong={(d) => <div className="kh-mo">{chiTiet(d.x)}</div>} />
              </div>
              <p className="ghi-chu hh-chu-thich">
                Tổng bán, số lần mua, giao dịch cuối tính trên phiếu giao {tenKy} (đổi ở bộ lọc “Thời gian tính tổng bán”).
                {coNo && ' Nợ hiện tại gồm các chuyến đã chốt. Số ngày nợ: tính từ hoá đơn ghi nợ cũ nhất chưa trả (phiếu thu trừ vào đơn đã chọn, còn lại trừ đơn cũ trước); nợ đầu kỳ coi như từ 01/11/2026.'}
              </p>
            </div>
          )}
          <ul className="dh2-the chi-dien-thoai">
            {hien.map((d) => (
              <li key={d.x.id} className={d.x.TrangThai === 'Inactive' ? 'khong-chon' : ''}>
                <button onClick={() => setMo(mo === d.x.id ? null : d.x.id)} aria-expanded={mo === d.x.id}>
                  <span className="dh2-giua">
                    <span className="dh2-d1"><strong>{chuoi(d.x.Ten)}</strong>{d.no ? <b className={d.no > 0 ? 'so-am' : ''}>{dinhDangSo(d.no)}</b> : null}</span>
                    <span className="dh2-d2">
                      {[chuoi(d.x.MaKH), chuoi(d.x.SoDienThoai), d.tuoi?.soNgay != null ? `nợ ${d.tuoi.soNgay} ngày` : '', d.tb ? `bán ${dinhDangSo(d.tb.tongBan)}` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
                {mo === d.x.id && <div className="kh-mo">{chiTiet(d.x)}</div>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
