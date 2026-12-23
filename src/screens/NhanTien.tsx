// Kế toán nhận tiền tài xế — ĐẾM TRƯỚC, SỐ SAU (23/12/2026, Vicky): nhập số đếm được,
// app mới hiện số phải nộp. Quy tắc: functions/src/nhanTienLogic.ts, máy chủ nhanTienNop.
import { useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo, docSo, hoiTienLa } from '../lib/so'
import { hienNgay } from '../lib/donHang'
import { goi, loiMayChu } from '../lib/goiMayChu'
import type { Chuyen } from '../lib/dieuPhoi'
import TaiXeThieu from './TaiXeThieu'
import { conThieu, dsThieu } from '../../functions/src/nopBuLogic'
import SuaTienThu from '../components/SuaTienThu'

export default function NhanTien() {
  const { ds, loi } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('NopTien.TrangThai', '==', 'ChoNop')), [])
  const { ds: lech, loi: loiThieu } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('NopTien.ChenhLech', '<', 0)), [])
  const thieu = lech && dsThieu(lech)
  const thieuCua = (uid: string) => (thieu ?? []).filter((x) => x.TaiXe.uid === uid).reduce((t, x) => t + conThieu(x.NopTien), 0)
  const [tin, setTin] = useState<string | null>(null)
  return (<>
    <section className="the the-rong">
      <h2>Tiền mặt chờ nộp ({(ds ?? []).length})</h2>
      <p className="ghi-chu">Đếm tiền tài xế đưa rồi nhập vào. App hiện số phải nộp sau khi bạn nhập.</p>
      {loi && <p className="loi">{loi}</p>}
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {ds && ds.length === 0 && <p className="ghi-chu">Không có chuyến nào chờ nộp tiền.</p>}
      {(ds ?? []).map((c) => <MotChuyen key={c.id} c={c} thieuCu={thieuCua(c.TaiXe.uid)} xong={setTin} />)}
    </section>
    <TaiXeThieu ds={thieu} loi={loiThieu} />
  </>)
}

function MotChuyen({ c, thieuCu, xong }: { c: CoId<Chuyen>; thieuCu: number; xong: (t: string | null) => void }) {
  const [so, setSo] = useState('')
  const [demLai, setDemLai] = useState(false)
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const nt = c.NopTien!, dem = nt.Dem
  const lech = dem ? dem.Gan - nt.PhaiNop : 0
  const chay = async (viec: () => Promise<void>) => {
    setLoi(null); setBan(true); xong(null)
    try { await viec() } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  function ghiSo() {
    const n = docSo(so)
    if (n === null || Number.isNaN(n)) return setLoi('Nhập số tiền đếm được.')
    const la = hoiTienLa(n)
    if (la && !confirm(la)) return
    void chay(async () => { await goi('nhanTienNop', { ChuyenId: c.id, Buoc: 'dem', SoDem: n }); setDemLai(false); setSo('') })
  }
  function nhan() {
    if (lech && !lyDo.trim()) return setLoi('Tiền lệch — cần ghi lý do.')
    void chay(async () => {
      await goi('nhanTienNop', { ChuyenId: c.id, Buoc: 'nhan', PhaiNop: nt.PhaiNop, LyDo: lyDo })
      xong(`Đã nhận ${dinhDangSo(dem!.Gan)}đ của ${c.TaiXe.HoTen}${lech ? ` (${lech < 0 ? 'thiếu' : 'dư'} ${dinhDangSo(Math.abs(lech))}đ)` : ', khớp'}.`)
    })
  }
  return (
    <div className="dong-soat nhan-tien">
      <strong>{c.TaiXe.HoTen} · {c.BienSo} C{c.SoChuyen} · {hienNgay(c.Ngay)}</strong>
      {!dem || demLai ? (
        <div className="hang-nut">
          <input inputMode="numeric" aria-label={`Số đếm được của ${c.TaiXe.HoTen}`} placeholder="Số tiền đếm được" value={so ? dinhDangSo(docSo(so) ?? 0) : ''}
            onChange={(e) => { setLoi(null); setSo(e.target.value.replace(/\D/g, '')) }} />
          <button type="button" onClick={ghiSo} disabled={ban || !so}>{ban ? 'Đang ghi…' : 'Đếm xong'}</button>
          {demLai && <button type="button" className="nut-vien" onClick={() => setDemLai(false)}>Thôi</button>}
        </div>
      ) : (
        <>
          <dl className="hd-tien">
            <dt>Đếm được{dem.SoLan > 1 && <small> (lần {dem.SoLan}, lần đầu {dinhDangSo(dem.LanDau)})</small>}</dt><dd>{dinhDangSo(dem.Gan)}</dd>
            <dt>Phải nộp</dt><dd>{dinhDangSo(nt.PhaiNop)}</dd>
            <dt><b>{lech ? (lech < 0 ? 'Thiếu' : 'Dư') : 'Khớp'}</b></dt><dd className={lech ? 'so-am' : ''}><b>{lech ? dinhDangSo(Math.abs(lech)) : '✓'}</b></dd>
          </dl>
          {lech > 0 && thieuCu > 0 && <p className="canh-bao">Tài xế này còn thiếu {dinhDangSo(thieuCu)}đ từ chuyến trước. Nếu đưa chung tiền bù: bấm Đếm lại, chỉ nhập tiền chuyến này, rồi ghi nộp bù ở mục bên dưới.</p>}
          {lech !== 0 && <PhieuCuaChuyen id={c.id} lech={lech} />}
          {lech !== 0 && <label>Lý do lệch *<input value={lyDo} maxLength={300} onChange={(e) => { setLoi(null); setLyDo(e.target.value) }} placeholder="Tài xế đưa thiếu, mai nộp bù…" /></label>}
          <div className="hang-nut">
            <button type="button" onClick={nhan} disabled={ban}>{ban ? 'Đang ghi…' : lech ? `Nhận ${dinhDangSo(dem.Gan)}đ, ghi ${lech < 0 ? 'thiếu' : 'dư'}` : `Nhận ${dinhDangSo(dem.Gan)}đ`}</button>
            <button type="button" className="nut-vien" onClick={() => setDemLai(true)} disabled={ban}>Đếm lại</button>
          </div>
        </>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}
    </div>
  )
}

/** Tiền mặt từng phiếu của chuyến — để tìm phiếu gõ sai khi tiền lệch. */
function PhieuCuaChuyen({ id, lech }: { id: string; lech: number }) {
  const { co } = useQuyen()
  const { ds: g, loi } = useNghe<{ TenKhach: string; KhongGiao?: boolean; TT: { TienMat: number; GhiNo: number } }>(() => query(collection(db, 'PhieuGiao'), where('ChuyenId', '==', id)), [id])
  const { ds: t } = useNghe<{ TenKhach: string; TienMat: number; TienHoanCoc?: number }>(() => query(collection(db, 'PhieuThu'), where('ChuyenId', '==', id)), [id])
  const [sua, setSua] = useState<string | null>(null)
  if (loi) return <p className="loi">{loi}</p>
  if (!g || !t) return <p className="ghi-chu">Đang tải phiếu của chuyến…</p>
  const ds = [
    ...g.filter((p) => !p.KhongGiao && (p.TT.TienMat !== 0 || p.TT.GhiNo > 0)).map((p) => ({ id: p.id, loai: 'PhieuGiao' as const, ten: p.TenKhach, tien: p.TT.TienMat, no: p.TT.GhiNo })),
    ...t.filter((p) => p.TienMat || p.TienHoanCoc).map((p) => ({ id: p.id, loai: 'PhieuThu' as const, ten: `${p.TenKhach} (thu nợ)`, tien: p.TienMat - (p.TienHoanCoc ?? 0), no: 0 })),
  // Nghi gõ sai: số tiền lạ (thiếu số 0), hoặc phần khách ghi nợ đúng bằng số dư.
  ].map((x) => ({ ...x, nghi: hoiTienLa(x.tien) !== null || (lech > 0 && x.no === lech) })).sort((a, b) => Number(b.nghi) - Number(a.nghi) || b.tien - a.tien)
  return (
    <details className="nt-phieu" open>
      <summary>Tiền mặt từng phiếu ({ds.length}) — tìm phiếu gõ sai</summary>
      <ul>
        {ds.map((x) => (
          <li key={x.id} className={x.nghi ? 'nghi' : ''}>
            <span>{x.ten}{x.no > 0 && <small> · ghi nợ {dinhDangSo(x.no)}</small>}{x.nghi && <small className="canh-bao-chu"> · nghi gõ sai</small>}</span>
            <b>{dinhDangSo(x.tien)}</b>
            {co(x.loai === 'PhieuGiao' ? 'suahd' : 'thuno') && <button type="button" className="nut-chu" aria-label={`Sửa tiền thu ${x.ten}`} onClick={() => setSua(sua === x.id ? null : x.id)}>Sửa</button>}
            {sua === x.id && <SuaTienThu loai={x.loai} id={x.id} dong={() => setSua(null)} />}
          </li>
        ))}
      </ul>
    </details>
  )
}
