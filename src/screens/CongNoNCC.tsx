// Công nợ nhà cung cấp (07/12/2026, theo Mia): nợ TIỀN (tính từ phiếu nhập +
// phiếu trả, không lưu số dư) + nợ VỎ (NoVoNCC). Admin ghi trả NCC, khai nợ
// đầu kỳ; Kế toán xem. Logic: src/lib/congNoNCC.ts.
import { useState } from 'react'
import { addDoc, collection, serverTimestamp, type Timestamp } from 'firebase/firestore'
import { suaKemNhatKy, xoaKemNhatKy } from '../lib/ghiNhatKy'
import { useQuyen } from '../lib/quyen'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { taiXlsx } from '../lib/xuatExcel'
import { daTraLucNhap, kiemTraTraNCC, tinhCongNoNCC, type DongNoNCC, type PhieuNhapTien, type PhieuQuyMuon, type PhieuQuyVo, type PhieuTraNCC } from '../lib/congNoNCC'
import { goi, loiMayChu } from '../lib/goiMayChu'
import KhungLoc, { NhomLoc, ORadio } from '../components/KhungLoc'
import QuyMuon from './QuyMuon'
import { cuoiThang, tongHang, type Hang } from '../../functions/src/muonLogic'
import { tinhQuyVo } from '../../functions/src/quyVoNccLogic'

type Quy = CoId<PhieuQuyVo & { SoVo: number; SoVoNCC?: number; Lech?: number; DonGia: number; GhiChu: string | null; TenNguoiTao?: string }>
type QM = CoId<PhieuQuyMuon & { Dong: { Ten: string; SoLuong: number; DonGia: number }[]; GhiChu: string | null }>
type Tra = CoId<PhieuTraNCC & { GhiChu: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp }>
const tien = (n: number) => dinhDangSo(n) + 'đ'

export default function CongNoNCC({ uid, tenToi }: { uid: string; tenToi: string }) {
  const laAdmin = useQuyen().co('trancc') // ghi trả, nợ đầu kỳ NCC
  const ncc = useNghe<{ Ten: string; TrangThai?: string }>(() => collection(db, 'NhaCungCap'), [])
  const nhap = useNghe<PhieuNhapTien>(() => collection(db, 'PhieuNhap'), [])
  const tra = useNghe<Tra>(() => collection(db, 'TraNCC'), [])
  const dk = useNghe<{ NoDauKy: number }>(() => collection(db, 'CongNoNCC'), [])
  const noVo = useNghe<{ NCCId: string; SoVo: number }>(() => collection(db, 'NoVoNCC'), [])
  const quy = useNghe<Quy>(() => collection(db, 'QuyVoNCC'), [])
  const thu = useNghe<Tra>(() => collection(db, 'ThuNCC'), [])
  const muonDs = useNghe<{ Hang?: Hang }>(() => collection(db, 'HangMuonNCC'), [])
  const quyMuon = useNghe<QM>(() => collection(db, 'QuyMuonNCC'), [])
  const muon = Object.fromEntries((muonDs.ds ?? []).map((m) => [m.id, tongHang(m.Hang)]))
  const [mo, setMo] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [loc, setLoc] = useState<'tatca' | 'notien' | 'novo' | 'het'>('tatca')
  const [tim, setTim] = useState('')

  const loi = ncc.loi ?? nhap.loi ?? tra.loi ?? dk.loi ?? noVo.loi ?? quy.loi ?? thu.loi ?? quyMuon.loi ?? muonDs.loi
  const du = ncc.ds && nhap.ds && tra.ds && dk.ds && noVo.ds && quy.ds && thu.ds && quyMuon.ds && muonDs.ds
  const vo: Record<string, number> = {}
  for (const v of noVo.ds ?? []) vo[v.NCCId] = (vo[v.NCCId] ?? 0) + (v.SoVo ?? 0)
  const ds = du ? tinhCongNoNCC((ncc.ds ?? []).map((n) => ({ id: n.id, Ten: n.Ten })), nhap.ds!, tra.ds!,
    Object.fromEntries((dk.ds ?? []).map((d) => [d.id, d.NoDauKy])), quy.ds!, thu.ds!, quyMuon.ds!) : []
  // Ẩn NCC đã ngưng mà không còn nợ gì.
  const ngung = new Set((ncc.ds ?? []).filter((n) => n.TrangThai === 'Inactive').map((n) => n.id))
  const coSo = ds.filter((d) => !ngung.has(d.NCCId) || d.ConNo !== 0 || (vo[d.NCCId] ?? 0) !== 0 || muon[d.NCCId] > 0)
  const q = tim.trim().toLowerCase()
  const hien = coSo.filter((d) => (!q || d.Ten.toLowerCase().includes(q))
    && (loc === 'tatca' || (loc === 'notien' ? d.ConNo > 0 : loc === 'novo' ? (vo[d.NCCId] ?? 0) !== 0 : d.ConNo <= 0 && (vo[d.NCCId] ?? 0) === 0 && !muon[d.NCCId])))
  const tongNo = hien.reduce((s, d) => s + Math.max(0, d.ConNo), 0)
  const thieuGia = hien.reduce((s, d) => s + d.ThieuGia, 0)

  function xuat() {
    taiXlsx(`Cong no NCC ${ngayVN()}`, 'Công nợ NCC', ['Nhà cung cấp', 'Nợ đầu kỳ', 'Tiền hàng nhập', 'Tiền vỏ quy đổi', 'Hàng mượn quy tiền', 'Đã trả', 'NCC trả lại', 'Còn nợ', 'Nợ vỏ', 'Đang mượn (bình đầy)', 'Phiếu thiếu giá'],
      hien.map((d) => [d.Ten, d.DauKy, d.TienHang, d.TienVo, d.TienMuon, d.DaTra, d.DaThu, d.ConNo, vo[d.NCCId] ?? 0, muon[d.NCCId] ?? 0, d.ThieuGia]))
  }

  const r = (gt: typeof loc, nhan: string) => <ORadio nhom="cnncc-loc" gt={gt} dang={loc} dat={setLoc}>{nhan}</ORadio>
  return (
    <KhungLoc nhan="Bộ lọc công nợ NCC" xemNhan={`Xem ${hien.length} nhà cung cấp`}
      loc={<NhomLoc ten="Tình trạng">{r('tatca', 'Tất cả')}{r('notien', 'Đang nợ tiền')}{r('novo', 'Còn nợ / dư vỏ')}{r('het', 'Đã hết nợ')}</NhomLoc>}
      dau={(nutLoc) => (
        <div className="dh2-hang">
          <label className="dh2-tim">
            <span className="an-chu">Tìm nhà cung cấp</span>
            <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm nhà cung cấp" />
          </label>
          <div className="dh2-nut">
            {nutLoc}
            <button className="nut-vien dh-nho" disabled={hien.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
          </div>
        </div>
      )}>
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loi && <p className="loi">{loi}</p>}
      <section className="the the-rong">
        <div className="tk-o tien-hai">
          <div className="o-so-mot"><span>Đang nợ NCC</span><strong>{du ? tien(tongNo) : '—'}</strong></div>
          <div className="o-so-mot"><span>Nợ vỏ NCC</span><strong>{du ? dinhDangSo(hien.reduce((a, d) => a + (vo[d.NCCId] ?? 0), 0)) + ' vỏ' : '—'}</strong></div>
        </div>
        <details className="hd-gon"><summary>ⓘ Cách tính công nợ NCC</summary><p className="ghi-chu">Còn nợ = nợ đầu kỳ + tiền hàng các phiếu nhập + tiền vỏ đã quy đổi + hàng mượn đã quy ra tiền − đã trả (lúc nhập + trả sau). Âm = mình trả dư. Nợ vỏ dương = mình thiếu vỏ NCC; âm = trả dư vỏ.{laAdmin && ' Bấm một nhà cung cấp để ghi trả tiền hoặc khai nợ đầu kỳ.'}</p></details>
        {cuoiThang(ngayVN()) && hien.some((d) => muon[d.NCCId] > 0) && <p className="canh-bao">⚠ Cuối tháng: còn mượn {hien.filter((d) => muon[d.NCCId] > 0).map((d) => `${d.Ten} ${dinhDangSo(muon[d.NCCId])} bình`).join(', ')}. Trả hàng, hoặc bấm vào nhà cung cấp để quy ra tiền.</p>}
        {thieuGia > 0 && <p className="canh-bao">⚠ {thieuGia} phiếu nhập chưa có giá — tiền hàng của các phiếu đó chưa tính vào nợ (nợ đang thấp hơn thật). Sửa phiếu, điền giá nhập.</p>}
      </section>
      <section className="the the-rong dh2-bang">
        {!du ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th style={{ textAlign: 'left' }}>Nhà cung cấp</th><th>Còn nợ</th><th>Nợ vỏ</th></tr></thead>
            <tbody>
              {hien.length === 0 && <tr><td colSpan={3} className="ghi-chu">{coSo.length ? 'Không có nhà cung cấp khớp bộ lọc.' : 'Chưa có nhà cung cấp.'}</td></tr>}
              {hien.map((d) => [
                <tr key={d.NCCId} className={'bam-duoc' + (mo === d.NCCId ? ' dang-mo' : '')} onClick={() => setMo(mo === d.NCCId ? null : d.NCCId)}>
                  <td style={{ textAlign: 'left' }}><strong>{d.Ten}</strong>
                    <small className="ghi-chu">{[d.DauKy > 0 && `đầu kỳ ${dinhDangSo(d.DauKy)}`, `nhập ${dinhDangSo(d.TienHang)}`, d.TienVo !== 0 && `tiền vỏ ${dinhDangSo(d.TienVo)}`, d.TienMuon > 0 && `hàng mượn quy tiền ${dinhDangSo(d.TienMuon)}`, `đã trả ${dinhDangSo(d.DaTra)}`, d.DaThu > 0 && `NCC trả lại ${dinhDangSo(d.DaThu)}`, d.ThieuGia > 0 && `${d.ThieuGia} phiếu thiếu giá`, muon[d.NCCId] > 0 && `đang mượn ${dinhDangSo(muon[d.NCCId])} bình đầy`].filter(Boolean).join(' · ')}</small></td>
                  <td><strong className={d.ConNo < 0 ? 'sq-thu' : ''}>{dinhDangSo(d.ConNo)}</strong></td>
                  <td>{dinhDangSo(vo[d.NCCId] ?? 0)}</td>
                </tr>,
                mo === d.NCCId && (
                  <tr key={d.NCCId + '-mo'} className="dong-mo-rong"><td colSpan={3}>
                    <ChiTiet d={d} laAdmin={laAdmin} uid={uid} tenToi={tenToi} noVo={vo[d.NCCId] ?? 0} hang={muonDs.ds?.find((m) => m.id === d.NCCId)?.Hang ?? {}} quyMuon={(quyMuon.ds ?? []).filter((q) => q.NCCId === d.NCCId && !q.Huy)} quy={(quy.ds ?? []).filter((q) => q.NCCId === d.NCCId)} nhap={(nhap.ds ?? []).filter((p) => p.NCCId === d.NCCId)}
                      tra={(tra.ds ?? []).filter((t) => t.NCCId === d.NCCId)} thu={(thu.ds ?? []).filter((t) => t.NCCId === d.NCCId)} xong={(t) => setTin(t)} />
                  </td></tr>
                ),
              ])}
            </tbody>
          </table>
        )}
      </section>
    </KhungLoc>
  )
}

function ChiTiet({ d, laAdmin, uid, tenToi, noVo, hang, quyMuon, quy, nhap, tra, thu, xong }: {
  d: DongNoNCC; laAdmin: boolean; uid: string; tenToi: string; noVo: number; hang: Hang; quyMuon: QM[]; quy: Quy[]; nhap: PhieuNhapTien[]; tra: Tra[]; thu: Tra[]; xong: (t: string) => void
}) {
  // Chiều tiền: mình trả NCC, hay NCC trả lại mình (đang âm = NCC giữ tiền mình).
  const [chieu, setChieu] = useState<'tra' | 'thu'>(d.ConNo < 0 ? 'thu' : 'tra')
  const [moQuy, setMoQuy] = useState(noVo !== 0)
  const [giaVo, setGiaVo] = useState('')
  // Số vỏ theo NCC (đối chiếu) — mặc định = số app; thiếu / dư như nợ vỏ.
  const [voNcc, setVoNcc] = useState(noVo ? dinhDangSo(Math.abs(noVo)) : '')
  const [thieu, setThieu] = useState(noVo >= 0)
  const [ngayQuy, setNgayQuy] = useState(ngayVN())
  const [ngay, setNgay] = useState(ngayVN())
  const [tm, setTm] = useState('')
  const [ck, setCk] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [suaDk, setSuaDk] = useState(false)
  const [dkMoi, setDkMoi] = useState(d.DauKy ? dinhDangSo(d.DauKy) : '')
  const [suaVo, setSuaVo] = useState(false)
  const [voMoi, setVoMoi] = useState(noVo ? dinhDangSo(Math.abs(noVo)) : '')
  const [voThieu, setVoThieu] = useState(noVo >= 0)
  const [lyDoVo, setLyDoVo] = useState('Nợ vỏ thật khi bắt đầu dùng app')
  const [huyQ, setHuyQ] = useState<string | null>(null)
  const [lyDoQ, setLyDoQ] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const so = (s: string) => { const n = docSo(s); return n !== null && Number.isFinite(n) ? n : 0 }
  const o = (v: string, dat: (s: string) => void, nhan: string) => (
    <label>{nhan}<input inputMode="numeric" value={v} placeholder="0" aria-label={nhan} onChange={(e) => { const n = docSo(e.target.value); dat(n ? dinhDangSo(n) : '') }} /></label>
  )
  async function chay(f: () => Promise<unknown>, t: string) {
    setBan(true); setLoi(null)
    try { await f(); xong(t); setTm(''); setCk(''); setGhiChu(''); setSuaDk(false); setSuaVo(false) } catch (e) { setLoi((e as Error).message) } finally { setBan(false) }
  }
  function traTien() {
    const t = { Ngay: ngay, NCCId: d.NCCId, TienMat: so(tm), ChuyenKhoan: so(ck) }
    const l = kiemTraTraNCC(t, ngayVN())
    if (l) return setLoi(l)
    const tong = t.TienMat + t.ChuyenKhoan
    if (tong > d.ConNo && !confirm(`Trả ${tien(tong)} nhiều hơn số đang nợ ${tien(Math.max(0, d.ConNo))}. Vẫn ghi (trả trước / ứng)?`)) return
    chay(() => addDoc(collection(db, 'TraNCC'), { ...t, TenNCC: d.Ten, GhiChu: ghiChu.trim() || null, TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp() }),
      `Đã ghi trả ${d.Ten} ${tien(tong)} — sổ quỹ đã trừ.`)
  }
  function thuTien() {
    const t = { Ngay: ngay, NCCId: d.NCCId, TienMat: so(tm), ChuyenKhoan: so(ck) }
    const l = kiemTraTraNCC(t, ngayVN())
    if (l) return setLoi(l.replace('trả', 'nhận'))
    const tong = t.TienMat + t.ChuyenKhoan
    if (tong > -d.ConNo && !confirm(`NCC trả ${tien(tong)} nhiều hơn số họ đang giữ của mình ${tien(Math.max(0, -d.ConNo))}. Vẫn ghi?`)) return
    chay(() => addDoc(collection(db, 'ThuNCC'), { ...t, TenNCC: d.Ten, GhiChu: ghiChu.trim() || null, TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp() }),
      `Đã ghi ${d.Ten} trả lại ${tien(tong)} — sổ quỹ đã cộng.`)
  }
  const soNcc = (thieu ? 1 : -1) * so(voNcc)
  const xemQuy = tinhQuyVo(noVo, soNcc, so(giaVo))
  const moTaVo = (n: number) => (n > 0 ? `thiếu ${dinhDangSo(n)} vỏ` : n < 0 ? `dư ${dinhDangSo(-n)} vỏ` : 'không nợ vỏ')
  function quyVo() {
    if (typeof xemQuy === 'string') return setLoi(xemQuy)
    if (!so(giaVo)) return setLoi('Nhập giá mỗi vỏ (theo hoá đơn NCC).')
    const lech = xemQuy.Lech !== 0 ? `\n⚠ LỆCH: app ghi ${moTaVo(noVo)}, NCC tính ${moTaVo(soNcc)} (lệch ${xemQuy.Lech > 0 ? '+' : ''}${xemQuy.Lech}). Tiền tính theo số NCC — nên kiểm lại ô "vỏ trả" trên các phiếu nhập.` : ''
    const cau = `Quy theo NCC: ${moTaVo(soNcc)} × ${tien(so(giaVo))} = ${xemQuy.TienVo >= 0 ? 'cộng' : 'trừ'} ${tien(Math.abs(xemQuy.TienVo))} ${xemQuy.TienVo >= 0 ? 'vào' : 'khỏi'} nợ ${d.Ten}; nợ vỏ về 0?${lech}`
    if (!confirm(cau)) return
    chay(() => goi('quyVoNCC', { NCCId: d.NCCId, DonGia: so(giaVo), SoVoNCC: soNcc, Ngay: ngayQuy, GhiChu: ghiChu.trim() }).catch((e) => { throw new Error(loiMayChu(e)) }),
      `Đã quy nợ vỏ ${d.Ten} ra tiền: ${xemQuy.TienVo > 0 ? '+' : '−'}${tien(Math.abs(xemQuy.TienVo))} vào công nợ. Trả tiền thật thì ghi ở "Trả tiền".`)
    setGiaVo('')
  }
  // Lịch sử: phiếu nhập + phiếu trả + quy vỏ, mới → cũ, 15 dòng.
  const ls = [
    ...nhap.map((p) => ({ k: 'n' as const, Ngay: p.Ngay, mo: `${p.Dong.every((x) => x.Muon) ? 'Mượn hàng' : `Nhập hàng ${dinhDangSo(p.TongTien)}đ${p.Dong.some((x) => x.Muon) ? ' (có hàng mượn)' : ''}`}${daTraLucNhap(p) ? ` · trả ngay ${dinhDangSo(daTraLucNhap(p))}đ` : ''}${p.Dong.some((x) => x.DonGia == null && !x.Muon) ? ' · thiếu giá' : ''}`, t: null as Tra | null })),
    ...quy.map((q) => ({ k: 'q' as const, Ngay: q.Ngay, mo: `Quy vỏ: NCC tính ${moTaVo(q.SoVoNCC ?? q.SoVo)} × ${dinhDangSo(q.DonGia)}đ = ${q.TienVo >= 0 ? '+' : '−'}${dinhDangSo(Math.abs(q.TienVo))}đ${q.Lech ? ` · ⚠ lệch app ${q.Lech > 0 ? '+' : ''}${q.Lech} (app ${moTaVo(q.SoVo)})` : ''}${q.GhiChu ? ` — ${q.GhiChu}` : ''}`, t: null as Tra | null })),
    ...quyMuon.map((q) => ({ k: 'm' as const, Ngay: q.Ngay, mo: `Quy hàng mượn: ${q.Dong.map((x) => `${x.Ten} ${dinhDangSo(x.SoLuong)} × ${dinhDangSo(x.DonGia)}đ`).join(', ')} = +${dinhDangSo(q.Tien)}đ${q.GhiChu ? ` — ${q.GhiChu}` : ''}`, t: null as Tra | null, id: q.id })),
    ...thu.map((t) => ({ k: 'h' as const, Ngay: t.Ngay, mo: `NCC trả lại ${[t.TienMat && `${dinhDangSo(t.TienMat)}đ TM`, t.ChuyenKhoan && `${dinhDangSo(t.ChuyenKhoan)}đ CK`].filter(Boolean).join(' + ')}${t.GhiChu ? ` — ${t.GhiChu}` : ''}`, t })),
    ...tra.map((t) => ({ k: 't' as const, Ngay: t.Ngay, mo: `Trả ${[t.TienMat && `${dinhDangSo(t.TienMat)}đ TM`, t.ChuyenKhoan && `${dinhDangSo(t.ChuyenKhoan)}đ CK`].filter(Boolean).join(' + ')}${t.GhiChu ? ` — ${t.GhiChu}` : ''}`, t })),
  ].sort((a, b) => (a.Ngay < b.Ngay ? 1 : a.Ngay > b.Ngay ? -1 : 0)).slice(0, 15)

  return (
    <div className="form-dm" onClick={(e) => e.stopPropagation()}>
      {laAdmin && (
        <>
          <div className="dai-chip" role="tablist" aria-label="Chiều tiền">
            <button role="tab" aria-selected={chieu === 'tra'} className={chieu === 'tra' ? 'chip dang-chon' : 'chip'} onClick={() => setChieu('tra')}>Mình trả NCC</button>
            <button role="tab" aria-selected={chieu === 'thu'} className={chieu === 'thu' ? 'chip dang-chon' : 'chip'} onClick={() => setChieu('thu')}>NCC trả lại mình</button>
          </div>
          <h3>{chieu === 'tra' ? `Trả tiền ${d.Ten}` : `${d.Ten} trả lại tiền`}</h3>
          {chieu === 'thu' && <p className="ghi-chu">Tiền NCC đưa lại (trả dư vỏ, trả dư tiền…). Sổ quỹ cộng vào{d.ConNo < 0 ? <>; NCC đang giữ của mình <b>{tien(-d.ConNo)}</b></> : ''}.</p>}
          <label>{chieu === 'tra' ? 'Ngày trả' : 'Ngày nhận'}<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
          {o(tm, setTm, 'Tiền mặt (két)')}
          {o(ck, setCk, 'Chuyển khoản')}
          {chieu === 'tra' && d.ConNo > 0 && <button type="button" className="nut-lien" onClick={() => { setTm(dinhDangSo(d.ConNo)); setCk('') }}>Trả hết {tien(d.ConNo)} tiền mặt</button>}
          {chieu === 'thu' && d.ConNo < 0 && <button type="button" className="nut-lien" onClick={() => { setTm(dinhDangSo(-d.ConNo)); setCk('') }}>Nhận đủ {tien(-d.ConNo)} tiền mặt</button>}
          <label>Ghi chú<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: trả nợ tháng 11" /></label>
          {loi && <p className="loi" role="alert">{loi}</p>}
          <div className="hang-nut">
            <button disabled={ban} onClick={chieu === 'tra' ? traTien : thuTien}>{ban ? 'Đang ghi…' : chieu === 'tra' ? 'Ghi trả tiền' : 'Ghi NCC trả lại'}</button>
            <button className="nut-vien" disabled={ban} onClick={() => setSuaDk(!suaDk)}>Nợ đầu kỳ: {tien(d.DauKy)}</button>
            <button className="nut-vien" disabled={ban} onClick={() => setSuaVo(!suaVo)}>Nợ vỏ: {moTaVo(noVo)}</button>
          </div>
          {suaVo && (
            <>
              <p className="ghi-chu">Đặt số vỏ <b>thật</b> đang nợ {d.Ten} (theo biên bản đối chiếu). Ghi đè số app đang có ({moTaVo(noVo)}), có ghi nhật ký. Không đụng tiền.</p>
              <fieldset className="tt-xuly">
                <legend>Nợ vỏ</legend>
                <label className="o-tick"><input type="radio" name={'dv' + d.NCCId} checked={voThieu} onChange={() => setVoThieu(true)} /> Mình thiếu vỏ NCC</label>
                <label className="o-tick"><input type="radio" name={'dv' + d.NCCId} checked={!voThieu} onChange={() => setVoThieu(false)} /> NCC thiếu vỏ mình</label>
                {o(voMoi, setVoMoi, 'Số vỏ (0 = hết nợ)')}
              </fieldset>
              <label>Lý do<input value={lyDoVo} maxLength={300} onChange={(e) => setLyDoVo(e.target.value)} /></label>
              <div className="hang-nut"><button disabled={ban || !lyDoVo.trim()} onClick={() => {
                const sv = (voThieu ? 1 : -1) * so(voMoi)
                if (!confirm(`Đặt nợ vỏ ${d.Ten}: ${moTaVo(noVo)} → ${moTaVo(sv)}?`)) return
                chay(() => goi('datNoVoNCC', { NCCId: d.NCCId, SoVo: sv, LyDo: lyDoVo.trim() }).catch((e) => { throw new Error(loiMayChu(e)) }), `Đã đặt nợ vỏ ${d.Ten}: ${moTaVo(sv)}.`)
              }}>Lưu nợ vỏ</button></div>
            </>
          )}
          {suaDk && (
            <>
              <p className="ghi-chu">Số còn nợ NCC <b>trước khi dùng app</b> (chưa có phiếu nhập trên app).</p>
              {o(dkMoi, setDkMoi, 'Nợ đầu kỳ (đ)')}
              <div className="hang-nut"><button disabled={ban} onClick={() => chay(() => suaKemNhatKy('CongNoNCC', d.NCCId, 'set', { NoDauKy: so(dkMoi), TenNCC: d.Ten, SuaBoi: uid, SuaLuc: serverTimestamp() },
                { hanhDong: 'sua', moTa: 'Sửa nợ đầu kỳ NCC', ten: d.Ten, truoc: { NoDauKy: d.DauKy, TenNCC: d.Ten } }), `Đã lưu nợ đầu kỳ ${d.Ten}.`)}>Lưu nợ đầu kỳ</button></div>
            </>
          )}
        </>
      )}
      {laAdmin && !moQuy && <div className="hang-nut"><button className="nut-vien" onClick={() => setMoQuy(true)}>Quy nợ vỏ ra tiền…</button></div>}
      {laAdmin && moQuy && (
        <>
          <h3>Quy nợ vỏ ra tiền (cuối tháng)</h3>
          <p className="ghi-chu">App đang ghi: <b>{moTaVo(noVo)}</b>. Nhập số vỏ <b>theo hoá đơn NCC</b> để đối chiếu — tiền tính theo số NCC, nợ vỏ về 0.</p>
          <label>Ngày<input type="date" value={ngayQuy} max={ngayVN()} onChange={(e) => e.target.value && setNgayQuy(e.target.value)} /></label>
          <fieldset className="tt-xuly">
            <legend>Số vỏ theo NCC</legend>
            <label className="o-tick"><input type="radio" name={'tv' + d.NCCId} checked={thieu} onChange={() => setThieu(true)} /> Mình thiếu vỏ NCC</label>
            <label className="o-tick"><input type="radio" name={'tv' + d.NCCId} checked={!thieu} onChange={() => setThieu(false)} /> Mình trả dư vỏ</label>
            {o(voNcc, setVoNcc, 'Số vỏ theo NCC')}
          </fieldset>
          {typeof xemQuy !== 'string' && xemQuy.Lech !== 0 && <p className="canh-bao">⚠ Lệch: app {moTaVo(noVo)}, NCC {moTaVo(soNcc)} (lệch {xemQuy.Lech > 0 ? '+' : ''}{xemQuy.Lech} vỏ). Kiểm lại ô "vỏ trả" trên phiếu nhập trước khi quy.</p>}
          {typeof xemQuy !== 'string' && xemQuy.Lech === 0 && so(voNcc) > 0 && <p className="ghi-chu">✓ Khớp số app.</p>}
          {o(giaVo, setGiaVo, 'Giá mỗi vỏ (đ)')}
          {typeof xemQuy !== 'string' && so(giaVo) > 0 && <p className="ghi-chu">{dinhDangSo(Math.abs(soNcc))} vỏ × {tien(so(giaVo))} = <b>{xemQuy.TienVo >= 0 ? '+' : '−'}{tien(Math.abs(xemQuy.TienVo))}</b> vào nợ · còn nợ {tien(d.ConNo)} → <b>{tien(d.ConNo + xemQuy.TienVo)}</b></p>}
          {typeof xemQuy === 'string' && <p className="ghi-chu">{xemQuy}</p>}
          <div className="hang-nut"><button disabled={ban || !so(giaVo) || typeof xemQuy === 'string'} onClick={quyVo}>{ban ? 'Đang ghi…' : 'Quy ra tiền'}</button></div>
        </>
      )}
      {laAdmin && tongHang(hang) > 0 && <QuyMuon nccId={d.NCCId} ten={d.Ten} conNo={d.ConNo} hang={hang} xong={xong} />}
      <h3>Lịch sử gần đây</h3>
      {huyQ && (
        <>
          <label>Lý do huỷ phiếu quy hàng mượn *<input value={lyDoQ} maxLength={300} onChange={(e) => setLyDoQ(e.target.value)} placeholder="VD: nhập sai giá" /></label>
          {loi && <p className="loi" role="alert">{loi}</p>}
          <div className="hang-nut">
            <button className="nut-huy-dac" disabled={ban || !lyDoQ.trim()} onClick={() => chay(async () => { try { await goi('huyQuyMuon', { Id: huyQ, LyDo: lyDoQ.trim() }) } catch (e) { throw new Error(loiMayChu(e)) } setHuyQ(null); setLyDoQ('') }, 'Đã huỷ phiếu quy: số đang mượn tăng lại, nợ tiền bớt đi.')}>Xác nhận huỷ phiếu</button>
            <button className="nut-vien" disabled={ban} onClick={() => setHuyQ(null)}>Không huỷ</button>
          </div>
        </>
      )}
      {ls.length === 0 ? <p className="ghi-chu">Chưa có phiếu nào.</p> : (
        <ul className="cn-ls">
          {ls.map((x, i) => (
            <li key={i}><span>{hienNgay(x.Ngay)}</span> {x.mo}
              {laAdmin && x.k === 'm' && <button className="nut-lien" disabled={ban} onClick={() => { setHuyQ(x.id); setLoi(null) }}> huỷ</button>}
              {x.t && laAdmin && x.k === 't' && <button className="nut-lien" disabled={ban} onClick={() => confirm(`Xoá phiếu trả ${x.mo}? Sổ quỹ sẽ cộng lại số tiền này.`) && chay(() => xoaKemNhatKy('TraNCC', x.t!.id, x.t!, { moTa: 'Xoá phiếu trả NCC', ten: `${d.Ten} · ${x.mo}` }), 'Đã xoá phiếu trả.')}> xoá</button>}
              {x.t && laAdmin && x.k === 'h' && <button className="nut-lien" disabled={ban} onClick={() => confirm(`Xoá phiếu ${x.mo}? Sổ quỹ sẽ trừ lại số tiền này.`) && chay(() => xoaKemNhatKy('ThuNCC', x.t!.id, x.t!, { moTa: 'Xoá phiếu NCC trả lại tiền', ten: `${d.Ten} · ${x.mo}` }), 'Đã xoá phiếu.')}> xoá</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
