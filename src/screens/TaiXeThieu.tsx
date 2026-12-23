// Tiền tài xế còn thiếu, theo từng người + ghi nộp bù (23/12/2026, Vicky). Quy tắc:
// functions/src/nopBuLogic.ts; máy chủ nopBuTaiXe / huyNopBu.
import { useMemo, useState } from 'react'
import { collection, limit, orderBy, query, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo, hoiTienLa } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { soNgay } from '../lib/baoCao'
import { goi, loiMayChu } from '../lib/goiMayChu'
import type { Chuyen } from '../lib/dieuPhoi'
import { conThieu } from '../../functions/src/nopBuLogic'

interface PhieuBu { TaiXeUid: string; HoTen: string; SoTien: number; Ngay: string; GhiChu?: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp | null; Huy?: boolean; LyDoHuy?: string; TenNguoiHuy?: string }

export default function TaiXeThieu({ ds, loi }: { ds: CoId<Chuyen>[] | null; loi: string | null }) {
  const nguoi = useMemo(() => {
    const m = new Map<string, { uid: string; ten: string; tong: number; chuyen: CoId<Chuyen>[] }>()
    for (const c of ds ?? []) {
      const n = m.get(c.TaiXe.uid) ?? { uid: c.TaiXe.uid, ten: c.TaiXe.HoTen, tong: 0, chuyen: [] }
      n.tong += conThieu(c.NopTien); n.chuyen.push(c); m.set(n.uid, n)
    }
    return [...m.values()].sort((a, b) => b.tong - a.tong)
  }, [ds])
  const [tin, setTin] = useState<string | null>(null)
  const tong = nguoi.reduce((t, n) => t + n.tong, 0)
  return (
    <section className="the the-rong">
      <h2>Tài xế còn thiếu tiền{ds && ` (${nguoi.length})`}{tong > 0 && <span className="so-am"> · {dinhDangSo(tong)}đ</span>}</h2>
      {loi && <p className="loi">{loi}</p>}
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {ds && !nguoi.length && <p className="ghi-chu">Không ai còn thiếu.</p>}
      {nguoi.map((n) => <MotNguoi key={n.uid} n={n} xong={setTin} />)}
      <LichSuBu xong={setTin} />
    </section>
  )
}

function MotNguoi({ n, xong }: { n: { uid: string; ten: string; tong: number; chuyen: CoId<Chuyen>[] }; xong: (t: string | null) => void }) {
  const [mo, setMo] = useState(false)
  const [so, setSo] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const ngay = soNgay(n.chuyen[0].Ngay, ngayVN()) - 1 // soNgay tính cả hai đầu
  async function luu() {
    const x = docSo(so)
    if (!x) return setLoi('Nhập số tiền nộp bù.')
    const la = hoiTienLa(x, n.tong)
    if (la && !confirm(la)) return
    setLoi(null); setBan(true); xong(null)
    try {
      await goi('nopBuTaiXe', { TaiXeUid: n.uid, SoTien: x, ThayThieu: n.tong, GhiChu: ghiChu })
      xong(`${n.ten} đã nộp bù ${dinhDangSo(x)}đ${x < n.tong ? `, còn thiếu ${dinhDangSo(n.tong - x)}đ` : ', hết thiếu'}.`)
      setMo(false); setSo(''); setGhiChu('')
    } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  return (
    <div className="dong-soat nhan-tien">
      <div className="tx-thieu-dau"><strong>{n.ten}</strong><b className="so-am">{dinhDangSo(n.tong)}đ</b></div>
      <details>
        <summary>{n.chuyen.length} chuyến · lâu nhất {ngay <= 0 ? 'hôm nay' : `${ngay} ngày`}</summary>
        <ul className="tx-thieu-ds">
          {n.chuyen.map((c) => (
            <li key={c.id}><span>{hienNgay(c.Ngay)} · {c.BienSo} C{c.SoChuyen}
              <small>phải nộp {dinhDangSo(c.NopTien!.PhaiNop)} · đã nhận {dinhDangSo(c.NopTien!.SoNhan ?? 0) || '0'}{c.NopTien!.DaBu ? ` · đã bù ${dinhDangSo(c.NopTien!.DaBu)}` : ''}{c.NopTien!.LyDoLech ? ` · ${c.NopTien!.LyDoLech}` : ''}</small></span>
              <b>{dinhDangSo(conThieu(c.NopTien))}</b></li>
          ))}
        </ul>
      </details>
      {mo ? (
        <>
          <div className="bang-chia bang-chia-hai">
            <label>Số tiền nộp bù<input inputMode="numeric" autoFocus value={so ? dinhDangSo(docSo(so) ?? 0) : ''} onChange={(e) => { setLoi(null); setSo(e.target.value.replace(/\D/g, '')) }} /></label>
            <label>Ghi chú<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} /></label>
          </div>
          <div className="hang-nut">
            <button type="button" onClick={luu} disabled={ban || !so}>{ban ? 'Đang ghi…' : 'Ghi nộp bù'}</button>
            <button type="button" className="nut-vien" onClick={() => { setMo(false); setLoi(null) }} disabled={ban}>Thôi</button>
          </div>
        </>
      ) : <div className="hang-nut"><button type="button" onClick={() => setMo(true)}>Nộp bù</button></div>}
      {loi && <p className="loi" role="alert">{loi}</p>}
    </div>
  )
}

function LichSuBu({ xong }: { xong: (t: string | null) => void }) {
  const { ds, loi } = useNghe<PhieuBu>(() => query(collection(db, 'NopBu'), orderBy('TaoLuc', 'desc'), limit(30)), [])
  const [huy, setHuy] = useState<string | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [loiHuy, setLoiHuy] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function lam(p: CoId<PhieuBu>) {
    if (!lyDo.trim()) return setLoiHuy('Cần ghi lý do huỷ.')
    setLoiHuy(null); setBan(true); xong(null)
    try { await goi('huyNopBu', { Id: p.id, LyDo: lyDo }); xong(`Đã huỷ phiếu nộp bù ${dinhDangSo(p.SoTien)}đ của ${p.HoTen}.`); setHuy(null); setLyDo('') }
    catch (e) { setLoiHuy(loiMayChu(e)) }
    setBan(false)
  }
  if (loi) return <p className="loi">{loi}</p>
  if (!ds?.length) return null
  return (
    <details className="nt-phieu">
      <summary>Đã nộp bù ({ds.length}{ds.length === 30 ? ' lần gần nhất' : ''})</summary>
      <ul>
        {ds.map((p) => (
          <li key={p.id} className={p.Huy ? 'da-huy' : ''}>
            <span>{hienNgay(p.Ngay)} · {p.HoTen}<small> · {p.TenNguoiTao} nhận{p.GhiChu ? ` · ${p.GhiChu}` : ''}{p.Huy ? ` · ĐÃ HUỶ: ${p.LyDoHuy}` : ''}</small></span>
            <b>{dinhDangSo(p.SoTien)}</b>
            {!p.Huy && huy !== p.id && <button type="button" className="nut-chu" aria-label={`Huỷ phiếu nộp bù ${p.HoTen}`} onClick={() => { setHuy(p.id); setLyDo(''); setLoiHuy(null) }}>Huỷ</button>}
            {huy === p.id && (
              <div className="tx-huy">
                <label>Lý do huỷ *<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} /></label>
                {loiHuy && <p className="loi" role="alert">{loiHuy}</p>}
                <div className="hang-nut"><button type="button" onClick={() => lam(p)} disabled={ban}>{ban ? 'Đang huỷ…' : 'Huỷ phiếu này'}</button><button type="button" className="nut-vien" onClick={() => setHuy(null)} disabled={ban}>Thôi</button></div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
