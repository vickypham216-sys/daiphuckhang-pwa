// Tab Kế toán (Admin, Kế toán):
//  - Chuyển khoản chờ xác nhận: đối chiếu sao kê rồi bấm xác nhận.
//  - Soát giảm giá / giao thiếu / không giao theo ngày (Vicky: Admin soát mỗi tối).
//  - Tài khoản nhận chuyển khoản (Admin) — để app dựng mã QR.
import { useState } from 'react'
import ChiPhi from './ChiPhi'
import DanhMucChiPhi from './DanhMucChiPhi'
import SoQuy from './SoQuy'
import CongNoNCC from './CongNoNCC'
import { collection, doc, query, serverTimestamp, updateDoc, where } from 'firebase/firestore'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { useQuyen } from '../lib/quyen'
import TatToanVo from './TatToanVo'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { GIA_COC_MAC_DINH } from '../../functions/src/giaoLogic'
import { hienNgay, ngayVN } from '../lib/donHang'
import { taiKhoanHopLe, boDau as boDauQR, type TaiKhoanNhan } from '../lib/vietQR'
import type { Chuyen } from '../lib/dieuPhoi'
import { docSo } from '../lib/so'
import MaQR from '../components/MaQR'
import NhapDauKy from './NhapDauKy'
import FormThuNo from './ThuNo'
import { goi, loiMayChu } from '../lib/goiMayChu'
import type { BanGhi } from './DanhMuc'
import type { DongGiao, ThanhToan } from '../../functions/src/giaoLogic'
import { tongVo } from '../../functions/src/vo'
import KhungLoc, { NhomLoc, ORadio } from '../components/KhungLoc'
import { taiXlsx } from '../lib/xuatExcel'
import { chenhNo, khoangNgay, type BanSua } from '../lib/hoaDonSua'

interface PhieuGiao {
  Ngay: string; BienSo: string; SoChuyen: number; TenKhach: string; TaiCho: boolean; Dong: DongGiao[]; TT: ThanhToan; PhaiThu: number
  CoGiamGia: boolean; CoTangGia?: boolean; LyDoGiamGia: string | null; CoGiaoThieu: boolean; LyDoGiaoThieu: string | null; KhongGiao: boolean
  CK: { TrangThai: 'ChoXacNhan' | 'DaXacNhan' | 'KhongThay'; NoiDung?: string } | null; TenNguoiTao: string
}

const NGAN_HANG: { bin: string; ten: string }[] = [
  { bin: '970407', ten: 'Techcombank' }, { bin: '970436', ten: 'Vietcombank' }, { bin: '970415', ten: 'VietinBank' },
  { bin: '970418', ten: 'BIDV' }, { bin: '970405', ten: 'Agribank' }, { bin: '970422', ten: 'MB Bank' },
  { bin: '970416', ten: 'ACB' }, { bin: '970432', ten: 'VPBank' }, { bin: '970423', ten: 'TPBank' },
  { bin: '970403', ten: 'Sacombank' }, { bin: '970443', ten: 'SHB' }, { bin: '970441', ten: 'VIB' },
  { bin: '970431', ten: 'Eximbank' }, { bin: '970426', ten: 'MSB' }, { bin: '970454', ten: 'VietCapital Bank' },
]

interface KhoanCK { id: string; Loai: 'PhieuGiao' | 'PhieuThu'; Ngay: string; BienSo: string; SoChuyen: number; TenKhach: string; SoTien: number; NoiDung?: string; TenNguoiTao: string }

function ChuyenKhoan() {
  const { ds: dsGiao, loi } = useNghe<PhieuGiao>(() => query(collection(db, 'PhieuGiao'), where('CK.TrangThai', '==', 'ChoXacNhan')), [])
  const { ds: dsThu } = useNghe<{ Ngay: string; BienSo: string; SoChuyen: number; TenKhach: string; ChuyenKhoan: number; CK: { NoiDung?: string }; TenNguoiTao: string }>(
    () => query(collection(db, 'PhieuThu'), where('CK.TrangThai', '==', 'ChoXacNhan')), [])
  const [loiGhi, setLoiGhi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function xacNhan(p: KhoanCK, thay: boolean) {
    if (!thay && !confirm(`Không thấy ${dinhDangSo(p.SoTien)}đ của ${p.TenKhach} trong sao kê? Số này sẽ được CỘNG LẠI vào nợ của khách.`)) return
    setLoiGhi(null)
    setBan(true)
    try {
      await goi('xacNhanCK', { Loai: p.Loai, Id: p.id, Thay: thay })
    } catch (e) {
      setLoiGhi(loiMayChu(e))
    } finally {
      setBan(false)
    }
  }
  const dsSx: KhoanCK[] = [
    ...(dsGiao ?? []).map((p) => ({ id: p.id, Loai: 'PhieuGiao' as const, Ngay: p.Ngay, BienSo: p.BienSo, SoChuyen: p.SoChuyen, TenKhach: p.TenKhach, SoTien: p.TT.ChuyenKhoan, NoiDung: p.CK?.NoiDung, TenNguoiTao: p.TenNguoiTao })),
    ...(dsThu ?? []).map((p) => ({ id: p.id, Loai: 'PhieuThu' as const, Ngay: p.Ngay, BienSo: p.BienSo, SoChuyen: p.SoChuyen, TenKhach: p.TenKhach + ' (thu nợ)', SoTien: p.ChuyenKhoan, NoiDung: p.CK?.NoiDung, TenNguoiTao: p.TenNguoiTao })),
  ].sort((a, b) => (a.Ngay < b.Ngay ? -1 : 1))
  return (
    <section className="the the-rong">
      <h2>Chuyển khoản chờ xác nhận ({dsSx.length})</h2>
      {loi && <p className="loi">{loi}</p>}
      {loiGhi && <p className="loi">{loiGhi}</p>}
      {dsGiao && dsSx.length === 0 && <p className="ghi-chu">Không có khoản nào chờ.</p>}
      <ul className="ds-nv">
        {dsSx.map((p) => (
          <li key={p.id} className="dong-nv">
            <div className="dong-nv-than nen-trang">
              <div className="chuyen-dau"><strong>{p.TenKhach}</strong><strong>{dinhDangSo(p.SoTien)}đ</strong></div>
              <p className="ghi-chu">{hienNgay(p.Ngay)} · {p.BienSo} C{p.SoChuyen} · {p.TenNguoiTao}<br />Nội dung CK: {p.NoiDung}</p>
              <div className="hang-nut">
                <button disabled={ban} onClick={() => xacNhan(p, true)}>Đã thấy tiền</button>
                <button disabled={ban} className="nut-vien nut-nguy-vien" onClick={() => xacNhan(p, false)}>Không thấy</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function NopTien({ uid, tenToi }: { uid: string; tenToi: string }) {
  const { ds, loi } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('NopTien.TrangThai', '==', 'ChoNop')), [])
  const [nhap, setNhap] = useState<Record<string, string>>({})
  const [tin, setTin] = useState<string | null>(null)
  const [loiGhi, setLoiGhi] = useState<string | null>(null)
  async function nhan(c: Chuyen & { id: string }) {
    const n = docSo(nhap[c.id] ?? '')
    if (n === null || Number.isNaN(n)) return setLoiGhi('Nhập số tiền thực nhận.')
    const lech = n - c.NopTien!.PhaiNop
    if (lech !== 0 && !confirm(`Nhận ${dinhDangSo(n)}đ, phải nộp ${dinhDangSo(c.NopTien!.PhaiNop)}đ → ${lech < 0 ? 'THIẾU' : 'DƯ'} ${dinhDangSo(Math.abs(lech))}đ. Ghi nhận?`)) return
    setLoiGhi(null)
    try {
      await updateDoc(doc(db, 'Chuyen', c.id), {
        NopTien: { TrangThai: 'DaNop', PhaiNop: c.NopTien!.PhaiNop, SoNhan: n, ChenhLech: lech, Boi: uid, TenNguoi: tenToi, Luc: serverTimestamp() },
      })
      setTin(`Đã nhận ${dinhDangSo(n)}đ của ${c.TaiXe.HoTen}${lech ? ` (${lech < 0 ? 'thiếu' : 'dư'} ${dinhDangSo(Math.abs(lech))}đ — Admin xử lý)` : ''}.`)
    } catch (e) {
      setLoiGhi(String(e))
    }
  }
  return (
    <section className="the the-rong">
      <h2>Tiền mặt chờ nộp ({(ds ?? []).length})</h2>
      {loi && <p className="loi">{loi}</p>}
      {tin && <p className="tin-tot">{tin}</p>}
      {loiGhi && <p className="loi">{loiGhi}</p>}
      {ds && ds.length === 0 && <p className="ghi-chu">Không có chuyến nào chờ nộp tiền.</p>}
      {(ds ?? []).map((c) => (
        <div key={c.id} className="dong-soat">
          <strong>{c.TaiXe.HoTen} · {c.BienSo} C{c.SoChuyen} · {hienNgay(c.Ngay)}</strong>
          <small>Phải nộp: <strong>{dinhDangSo(c.NopTien!.PhaiNop)}đ</strong></small>
          <div className="hang-nut">
            <input inputMode="numeric" aria-label={`Số nhận ${c.TaiXe.HoTen}`} placeholder="Số thực nhận" value={nhap[c.id] ? dinhDangSo(docSo(nhap[c.id]) ?? 0) : ''}
              onChange={(e) => setNhap({ ...nhap, [c.id]: e.target.value.replace(/\D/g, '') })} />
            <button onClick={() => nhan(c)}>Đã nhận</button>
          </div>
        </div>
      ))}
    </section>
  )
}

interface CongNo { TenKhach: string; NoTien: number; NoVo: Record<string, number>; CocVo: Record<string, number>; TienCoc: number }

function CongNoKhach({ uid, tenToi }: { uid: string; tenToi: string }) {
  const { co } = useQuyen()
  const [moNhap, setMoNhap] = useState(false)
  const [thu, setThu] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const { ds: kh } = useNghe<BanGhi>(() => collection(db, 'KhachHang'), [])
  const { ds: spDu } = useNghe<BanGhi>(() => collection(db, 'SanPham'), [])
  const { ds, loi } = useNghe<CongNo>(() => collection(db, 'CongNoKhach'), [])
  // Vỏ chung (vo.ts): nợ vỏ là một số. Cột cọc chỉ hiện khi còn khách có cọc từ trước.
  const [loc, setLoc] = useState<'tatca' | 'tien' | 'vo' | 'giuvo' | 'tratruoc'>('tatca')
  const [tim, setTim] = useState('')
  const tatCaNo = (ds ?? []).filter((c) => c.NoTien !== 0 || tongVo(c.NoVo) !== 0 || (c.TienCoc ?? 0) !== 0)
  const q = tim.trim().toLowerCase()
  const coNo = tatCaNo.filter((c) => (!q || String(c.TenKhach ?? '').toLowerCase().includes(q))
    && (loc === 'tatca' || (loc === 'tien' ? c.NoTien > 0 : loc === 'vo' ? tongVo(c.NoVo) > 0 : loc === 'giuvo' ? tongVo(c.NoVo) < 0 : c.NoTien < 0)))
    .sort((a, b) => b.NoTien - a.NoTien)
  const tong = coNo.reduce((s, c) => s + c.NoTien, 0)
  const tongNoVo = coNo.reduce((s, c) => s + tongVo(c.NoVo), 0)
  const coCoc = coNo.some((c) => (c.TienCoc ?? 0) !== 0)
  if (moNhap) return <NhapDauKy dong={() => setMoNhap(false)} />
  if (thu)
    return (
      <section className="the the-rong">
        <FormThuNo uid={uid} tenToi={tenToi} khach={kh ?? []} sanPham={(spDu ?? []).filter((x) => x.TrangThai !== 'Inactive')}
          khachId={thu === 'moi' ? undefined : thu} xong={(t) => { setTin(t); setThu(null) }} huy={() => setThu(null)} />
      </section>
    )
  const r = (gt: typeof loc, nhan: string) => <ORadio nhom="cnk-loc" gt={gt} dang={loc} dat={setLoc}>{nhan}</ORadio>
  return (
    <KhungLoc nhan="Bộ lọc công nợ khách" xemNhan={`Xem ${coNo.length} khách`}
      loc={<NhomLoc ten="Loại nợ">{r('tatca', 'Tất cả')}{r('tien', 'Đang nợ tiền')}{r('vo', 'Đang nợ vỏ')}{r('giuvo', 'Công ty giữ dư vỏ')}{r('tratruoc', 'Khách trả dư tiền')}</NhomLoc>}
      dau={(nutLoc) => (
        <div className="dh2-hang">
          <label className="dh2-tim">
            <span className="an-chu">Tìm khách</span>
            <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm theo tên khách" />
          </label>
          <div className="dh2-nut">
            {nutLoc}
            {co('thuno') && <button className="dh-nho" onClick={() => { setThu('moi'); setTin(null) }}>+ Thu nợ</button>}
            {co('dauky') && <button className="nut-vien dh-nho" onClick={() => setMoNhap(true)}>Nhập đầu kỳ</button>}
            <button className="nut-vien dh-nho" disabled={coNo.length === 0} onClick={() => taiXlsx(`Cong no khach ${ngayVN()}`, 'Công nợ khách', ['Khách', 'Nợ tiền', 'Nợ vỏ', 'Cọc vỏ đang giữ'],
              coNo.map((c) => [c.TenKhach, c.NoTien, tongVo(c.NoVo), c.TienCoc ?? 0]))}>⤓ Xuất Excel</button>
          </div>
        </div>
      )}>
      {tin && <p className="tin-tot">{tin}</p>}
      <section className="the the-rong dh2-bang">
        <div className="dh2-tom"><span><b>{coNo.length}</b> khách · nợ tiền <b>{dinhDangSo(tong)}đ</b> · nợ vỏ <b>{dinhDangSo(tongNoVo)}</b></span></div>
        {loi && <p className="loi">{loi}</p>}
        {ds && coNo.length === 0 && <p className="ghi-chu">{tatCaNo.length ? 'Không có khách khớp bộ lọc.' : 'Chưa có khách nào nợ.'}</p>}
        <table className="bang-ton bang-the">
          <thead><tr><th>Khách</th><th>Nợ tiền</th><th>Nợ vỏ</th>{coCoc && <th>Cọc vỏ đang giữ</th>}</tr></thead>
          <tbody>
            {coNo.map((c) => (
              <tr key={c.id} className={co('thuno') ? 'bam-duoc' : ''} onClick={() => { if (co('thuno')) { setThu(c.id); setTin(null) } }}>
                <td>{c.TenKhach}</td>
                <td data-nhan="nợ">{dinhDangSo(c.NoTien)}</td>
                <td data-nhan="vỏ">{tongVo(c.NoVo) ? dinhDangSo(tongVo(c.NoVo)) : '—'}</td>
                {coCoc && <td data-nhan="cọc" className={(c.TienCoc ?? 0) < 0 ? 'so-am' : ''} title={(c.TienCoc ?? 0) < 0 ? 'Âm = đã hoàn cọc khách đóng từ trước khi dùng app' : undefined}>{c.TienCoc ? `${dinhDangSo(c.TienCoc)}đ` : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {co('thuno') && coNo.length > 0 && <p className="ghi-chu">Bấm vào một khách để thu nợ.</p>}
        <details className="hd-gon"><summary>ⓘ Cách tính nợ khách</summary><p className="ghi-chu">Số được cộng khi thủ kho chốt chuyến. Nợ vỏ âm = công ty đang giữ dư vỏ của khách.</p></details>
      </section>
    </KhungLoc>
  )
}

function SoatNgay({ uid, tenToi }: { uid: string; tenToi: string }) {
  const [ngay, setNgay] = useState(ngayVN())
  const { ds, loi } = useNghe<PhieuGiao>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '==', ngay)), [ngay])
  const giam = (ds ?? []).filter((p) => p.CoGiamGia)
  const tang = (ds ?? []).filter((p) => p.CoTangGia)
  const tienTang = tang.reduce((s, p) => s + p.Dong.reduce((t, d) => t + d.SoLuong * Math.max(0, d.DonGia - d.GiaDon), 0), 0)
  const thieu = (ds ?? []).filter((p) => p.CoGiaoThieu || p.KhongGiao)
  const tienGiam = giam.reduce((s, p) => s + p.Dong.reduce((t, d) => t + d.SoLuong * Math.max(0, d.GiaDon - d.DonGia), 0), 0)
  return (
    <section className="the the-rong">
      <div className="hang-ngay">
        <h2>Soát {hienNgay(ngay)}</h2>
        <input type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} aria-label="Chọn ngày" />
      </div>
      {loi && <p className="loi">{loi}</p>}
      <p className="ghi-chu">{(ds ?? []).length} phiếu giao trong ngày.</p>
      <h3>Giảm giá ({giam.length}) · tổng giảm {dinhDangSo(tienGiam)}đ</h3>
      {giam.length === 0 && <p className="ghi-chu">Không có.</p>}
      {giam.map((p) => (
        <div key={p.id} className="dong-soat">
          <strong>{p.TenKhach}</strong> · {p.TenNguoiTao} · {p.BienSo} C{p.SoChuyen}
          {p.Dong.filter((d) => d.DonGia < d.GiaDon).map((d) => (
            <small key={d.SanPhamId}>{d.Ten} × {d.SoLuong}: {dinhDangSo(d.GiaDon)} → {dinhDangSo(d.DonGia)}đ (giảm {dinhDangSo((d.GiaDon - d.DonGia) * d.SoLuong)}đ)</small>
          ))}
          <small>Lý do: {p.LyDoGiamGia}</small>
        </div>
      ))}
      <h3>Tăng giá ({tang.length}) · tổng tăng {dinhDangSo(tienTang)}đ</h3>
      {tang.length === 0 && <p className="ghi-chu">Không có.</p>}
      {tang.map((p) => (
        <div key={p.id} className="dong-soat">
          <strong>{p.TenKhach}</strong> · {p.TenNguoiTao} · {p.BienSo} C{p.SoChuyen}
          {p.Dong.filter((d) => d.SoLuong > 0 && d.DonGia > d.GiaDon).map((d) => (
            <small key={d.SanPhamId}>{d.Ten} × {d.SoLuong}: {dinhDangSo(d.GiaDon)} → {dinhDangSo(d.DonGia)}đ (tăng {dinhDangSo((d.DonGia - d.GiaDon) * d.SoLuong)}đ)</small>
          ))}
          <small>Lý do: {p.LyDoGiamGia}</small>
        </div>
      ))}
      <SuaSauChot ngay={ngay} uid={uid} tenToi={tenToi} />
      <h3>Giao thiếu / không giao ({thieu.length})</h3>
      {thieu.length === 0 && <p className="ghi-chu">Không có.</p>}
      {thieu.map((p) => (
        <div key={p.id} className="dong-soat">
          <strong>{p.TenKhach}</strong> · {p.TenNguoiTao} · {p.KhongGiao ? 'KHÔNG GIAO' : 'giao thiếu'}
          {p.Dong.filter((d) => d.SoLuong < d.SoLuongDon).map((d) => <small key={d.SanPhamId}>{d.Ten}: đơn {d.SoLuongDon}, giao {d.SoLuong}</small>)}
          <small>Lý do: {p.LyDoGiaoThieu}</small>
        </div>
      ))}
    </section>
  )
}

const tongThu = (t?: { TienMat?: number; ChuyenKhoan?: number }) => (t?.TienMat ?? 0) + (t?.ChuyenKhoan ?? 0)

/** Hoá đơn sửa / huỷ SAU khi chuyến đã chốt (17/12/2026): tiền tài xế đã nộp giữ
 *  nguyên, chênh lệch vào công nợ khách — dễ thành đường "xoá nợ", nên soát.
 *  "Chưa soát" lấy MỌI ngày (ChoSoat == true) — không trôi mất khi qua ngày;
 *  ngày đang chọn hiện thêm các bản đã soát. Bấm "Đã soát" = rules ghi người + giờ. */
function SuaSauChot({ ngay, uid, tenToi }: { ngay: string; uid: string; tenToi: string }) {
  const { co, laAdmin } = useQuyen()
  const xem = co('baocao') || co('suahd') || co('huyhd')
  const [tu, den] = khoangNgay(ngay)
  const { ds: trongNgay, loi } = useNghe<BanSua>(() => query(collection(db, 'PhieuGiaoSua'), where('Luc', '>=', tu), where('Luc', '<', den)), [ngay])
  const { ds: cho } = useNghe<BanSua>(() => query(collection(db, 'PhieuGiaoSua'), where('ChoSoat', '==', true)), [])
  const [gc, setGc] = useState<Record<string, string>>({})
  const [dang, setDang] = useState<string | null>(null)
  const [loiSoat, setLoiSoat] = useState<string | null>(null)
  if (!xem) return null
  const moi = (a: BanSua, b: BanSua) => (b.Luc?.toMillis() ?? 0) - (a.Luc?.toMillis() ?? 0)
  // Bản trước khi có ChoSoat (chưa có trường DaSoat) vẫn tính là chưa soát khi xem đúng ngày.
  const chuaSoat = new Map<string, CoId<BanSua>>()
  for (const b of [...(cho ?? []), ...(trongNgay ?? []).filter((b) => b.DaChot && b.DaSoat !== true)]) chuaSoat.set(b.id, b)
  const dsCho = [...chuaSoat.values()].sort(moi)
  const daSoat = (trongNgay ?? []).filter((b) => b.DaChot && b.DaSoat === true).sort(moi)
  const giamNo = dsCho.reduce((s, b) => s + Math.min(0, chenhNo(b)), 0)
  const coSoat = co('ketoan')
  async function soat(b: CoId<BanSua>) {
    setDang(b.id); setLoiSoat(null)
    try {
      await updateDoc(doc(db, 'PhieuGiaoSua', b.id), {
        ChoSoat: false, DaSoat: true, SoatBoi: uid, TenNguoiSoat: tenToi, SoatLuc: serverTimestamp(), GhiChuSoat: gc[b.id]?.trim().slice(0, 300) || null,
      })
    } catch (e) {
      setLoiSoat((e as { code?: string }).code === 'permission-denied' ? 'Không soát được: không tự soát lần sửa của chính mình (trừ Admin), hoặc thiếu quyền Kế toán.' : (e as Error).message)
    }
    setDang(null)
  }
  const dong = (b: CoId<BanSua>, nut: boolean) => {
    const n = chenhNo(b)
    const tuMinh = b.Boi === uid && !laAdmin
    return (
      <div key={b.id} className="dong-soat">
        <strong>{b.Truoc.TenKhach ?? '—'}</strong> · {b.Loai === 'Huy' ? 'HUỶ (khách trả hàng)' : b.LaTienThu ? (b.LaPhieuThu ? 'sửa phiếu thu nợ' : 'sửa tiền thu') : 'sửa'} bởi {b.TenNguoi}{b.Luc ? ` · ${lucNgan(b.Luc)}` : ''}
        <small>{b.LaPhieuThu ? 'Phiếu thu' : 'HĐ'} ngày {b.Truoc.Ngay ? hienNgay(b.Truoc.Ngay) : '?'} · {b.Truoc.BienSo ? `${b.Truoc.BienSo} C${b.Truoc.SoChuyen}` : 'văn phòng'}
          {b.LaTienThu ? ` · đã thu ${dinhDangSo(tongThu(b.Truoc.TT))} → ${dinhDangSo(tongThu(b.Sau?.TT))}đ` : b.Sau ? ` · phải thu ${dinhDangSo(b.Truoc.PhaiThu ?? 0)} → ${dinhDangSo(b.Sau.PhaiThu ?? 0)}đ` : ''}</small>
        <small>Công nợ khách {n >= 0 ? '+' : '−'}{dinhDangSo(Math.abs(n))}đ{b.Loai === 'Huy' ? (b.TraKho ? ` · ${b.TraKho} hàng về kho` : '') : b.TraVeKho ? ' · có tick hàng về kho' : ''}</small>
        <small>Lý do: {b.LyDo}</small>
        {b.DaSoat && <small>✓ Đã soát bởi {b.TenNguoiSoat}{b.SoatLuc ? ` · ${lucNgan(b.SoatLuc)}` : ''}{b.GhiChuSoat ? ` — ${b.GhiChuSoat}` : ''}</small>}
        {nut && coSoat && (tuMinh
          ? <small className="ghi-chu">Bạn là người sửa — người khác phải soát.</small>
          : (
            <div className="hang-nut">
              <input value={gc[b.id] ?? ''} maxLength={300} placeholder="Ghi chú soát (không bắt buộc): đã gọi khách xác nhận…" aria-label="Ghi chú soát"
                onChange={(e) => setGc({ ...gc, [b.id]: e.target.value })} />
              <button className="dh-nho" disabled={dang === b.id} onClick={() => soat(b)}>{dang === b.id ? 'Đang lưu…' : '✓ Đã soát'}</button>
            </div>
          ))}
      </div>
    )
  }
  return (
    <>
      <h3>Hoá đơn sửa / huỷ sau chốt — CHƯA SOÁT ({dsCho.length}){giamNo < 0 && <> · công nợ giảm {dinhDangSo(-giamNo)}đ</>}</h3>
      <p className="ghi-chu">Tính mọi ngày, không chỉ ngày đang chọn. Xem lại công nợ / kho rồi bấm "Đã soát".</p>
      {loi && <p className="loi">{loi}</p>}
      {loiSoat && <p className="loi" role="alert">{loiSoat}</p>}
      {dsCho.length === 0 && <p className="ghi-chu">Không có.</p>}
      {dsCho.map((b) => dong(b, true))}
      {daSoat.length > 0 && (
        <>
          <h3>Đã soát ngày {hienNgay(ngay)} ({daSoat.length})</h3>
          {daSoat.map((b) => dong(b, false))}
        </>
      )}
    </>
  )
}

const lucNgan = (t: { toDate(): Date }) =>
  t.toDate().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })

function TaiKhoanCK() {
  const tk = useNgheMot<TaiKhoanNhan>(() => doc(db, 'CaiDat', 'ThanhToan'), [])
  const [sua, setSua] = useState<TaiKhoanNhan | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const d = sua ?? tk ?? { MaNganHang: '', SoTaiKhoan: '', TenChuTaiKhoan: '', TenNganHang: '' }
  const doi = (x: Partial<TaiKhoanNhan>) => setSua({ ...d, ...x })
  async function luu() {
    setLoi(null)
    const moi = { ...d, SoTaiKhoan: d.SoTaiKhoan.replace(/\s/g, ''), TenChuTaiKhoan: boDauQR(d.TenChuTaiKhoan).toUpperCase() }
    if (!taiKhoanHopLe(moi)) return setLoi('Chọn ngân hàng và nhập số tài khoản (4–19 chữ/số, không dấu cách).')
    if (!moi.TenChuTaiKhoan) return setLoi('Thiếu tên chủ tài khoản.')
    try {
      await suaKemNhatKy('CaiDat', 'ThanhToan', 'set', { MaNganHang: moi.MaNganHang, TenNganHang: moi.TenNganHang, SoTaiKhoan: moi.SoTaiKhoan, TenChuTaiKhoan: moi.TenChuTaiKhoan },
        { hanhDong: 'sua', moTa: tk ? 'Đổi tài khoản nhận tiền' : 'Khai tài khoản nhận tiền', ten: 'Tài khoản nhận chuyển khoản (QR)', truoc: tk })
      setSua(null)
      setTin('Đã lưu. Quét thử mã bên dưới bằng app ngân hàng để chắc đúng tên chủ tài khoản.')
    } catch (e) {
      setLoi(String(e))
    }
  }
  return (
    <section className="the the-rong">
      <h2>Tài khoản nhận chuyển khoản</h2>
      <label>Ngân hàng
        <select value={d.MaNganHang} onChange={(e) => doi({ MaNganHang: e.target.value, TenNganHang: NGAN_HANG.find((n) => n.bin === e.target.value)?.ten ?? '' })}>
          <option value="">— Chọn —</option>
          {NGAN_HANG.map((n) => <option key={n.bin} value={n.bin}>{n.ten}</option>)}
        </select>
      </label>
      <label>Số tài khoản<input value={d.SoTaiKhoan} onChange={(e) => doi({ SoTaiKhoan: e.target.value })} /></label>
      <label>Tên chủ tài khoản (không dấu)<input value={d.TenChuTaiKhoan} onChange={(e) => doi({ TenChuTaiKhoan: e.target.value })} placeholder="CONG TY DAI PHUC KHANG" /></label>
      {loi && <p className="loi">{loi}</p>}
      {tin && <p className="tin-tot">{tin}</p>}
      {sua && <button onClick={luu}>Lưu tài khoản</button>}
      {tk && !sua && <MaQR tk={tk} soTien={1000} noiDung="DPK THU QR" />}
    </section>
  )
}

/** Giá cọc một vỏ (vỏ chung) — CaiDat/Vo.GiaCocVo. 0 / chưa đặt = không thu cọc (thiếu vỏ ghi nợ như cũ). */
function GiaCocVo() {
  const cd = useNgheMot<{ GiaCocVo?: number }>(() => doc(db, 'CaiDat', 'Vo'), [])
  const [go, setGo] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const hien = go ?? (cd === undefined ? '' : String(cd?.GiaCocVo ?? GIA_COC_MAC_DINH))
  async function luu() {
    setLoi(null); setTin(null)
    const gia = Number((go ?? '').replace(/\D/g, '') || 0)
    if (gia > 1000000) return setLoi('Giá cọc quá lớn.')
    try {
      await suaKemNhatKy('CaiDat', 'Vo', 'set', { GiaCocVo: gia },
        { hanhDong: 'sua', moTa: 'Đổi giá cọc vỏ', ten: 'Giá cọc vỏ', truoc: cd ?? null })
      setGo(null); setTin(gia ? `Đã lưu: ${dinhDangSo(gia)}đ / vỏ.` : 'Đã tắt cọc vỏ — thiếu vỏ ghi nợ cho khách.')
    } catch (e) { setLoi(String(e)) }
  }
  return (
    <section className="the the-rong">
      <h2>Cọc vỏ</h2>
      <p className="ghi-chu">Giao hàng: khách giữ thêm vỏ → <b>thu cọc</b> (trừ khi tài xế tick "khách nợ vỏ"); khách trả dư vỏ → <b>xoá nợ vỏ trước</b>, phần còn lại <b>hoàn cọc</b> (trừ vào tiền phải thu). Mặc định 50.000đ. Để 0 = không dùng cọc.</p>
      <label>Giá cọc 1 vỏ (đ)
        <input inputMode="numeric" value={hien ? dinhDangSo(Number(hien.replace(/\D/g, '') || 0)) : ''} placeholder="VD: 50.000" onChange={(e) => setGo(e.target.value.replace(/\D/g, ''))} />
      </label>
      {loi && <p className="loi">{loi}</p>}
      {tin && <p className="tin-tot">{tin}</p>}
      {go !== null && <button onClick={luu}>Lưu giá cọc</button>}
    </section>
  )
}

type MucKT = 'tien' | 'ck' | 'no' | 'soat' | 'tk' | 'cp' | 'dmcp' | 'soquy' | 'noncc' | 'ttvo'

export default function KeToan({ uid, tenToi, mucBanDau, chiMuc }: { uid: string; tenToi: string; mucBanDau?: string; chiMuc?: boolean }) {
  const { co, laAdmin } = useQuyen()
  // Mục con theo quyền — cùng điều kiện với mục tương ứng trong menu Quản trị (App.tsx NHOM_QT).
  const nut: [MucKT, string, boolean][] = [
    ['tien', 'Tiền mặt', co('nhantien')],
    ['ck', 'Chuyển khoản', co('thuno')],
    ['no', 'Công nợ', co('ketoan') || co('thuno') || co('dauky')],
    ['soat', 'Soát đổi giá', co('ketoan')],
    ['cp', 'Chi phí', co('ketoan') || co('chiphi')],
    ['soquy', 'Sổ quỹ', co('ketoan') || co('kiemquy')],
    ['noncc', 'Nợ NCC', co('ketoan') || co('trancc')],
    ['ttvo', 'Tất toán vỏ', co('tattoanvo')],
    ['tk', 'Tài khoản CK & cọc vỏ', laAdmin],
  ]
  const duoc = (m: string) => m === 'dmcp' ? co('ketoan') || co('dmcp') : nut.some(([x, , c]) => x === m && c)
  const [muc, setMuc] = useState<MucKT>(() => (mucBanDau && duoc(mucBanDau) ? mucBanDau : nut.find(([, , c]) => c)?.[0] ?? 'tien') as MucKT)
  return (
    <div className="man">
      {!chiMuc && <div className="hang-nut nho">
        {nut.filter(([, , c]) => c).map(([m, ten]) => (
          <button key={m} className={muc === m ? '' : 'nut-vien'} onClick={() => setMuc(m)}>{ten}</button>
        ))}
      </div>}
      {!duoc(muc) && <p className="ghi-chu">Tài khoản này chưa được giao mục này.</p>}
      {muc === 'tien' && duoc(muc) && <NopTien uid={uid} tenToi={tenToi} />}
      {muc === 'ck' && duoc(muc) && <ChuyenKhoan />}
      {muc === 'no' && duoc(muc) && <CongNoKhach uid={uid} tenToi={tenToi} />}
      {muc === 'soat' && duoc(muc) && <SoatNgay uid={uid} tenToi={tenToi} />}
      {muc === 'cp' && duoc(muc) && <ChiPhi uid={uid} tenToi={tenToi} />}
      {muc === 'tk' && laAdmin && <><TaiKhoanCK /><GiaCocVo /></>}
      {muc === 'dmcp' && duoc(muc) && <DanhMucChiPhi uid={uid} />}
      {muc === 'noncc' && duoc(muc) && <CongNoNCC uid={uid} tenToi={tenToi} />}
      {muc === 'soquy' && duoc(muc) && <SoQuy uid={uid} tenToi={tenToi} />}
      {muc === 'ttvo' && duoc(muc) && <TatToanVo />}
    </div>
  )
}
