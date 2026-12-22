// Kiểm kho + lịch sử kiểm / chỉnh tồn (21/12/2026, Vicky).
// Phiếu kiểm: đếm nhiều mặt hàng một lần → máy chủ kiemKho (KK000001) thay số sổ
// bằng số thực tế, dòng lệch ghi DieuChinhTon + nhật ký. Lịch sử: PhieuKiemKho +
// DieuChinhTon (điều chỉnh từng dòng, đưa tồn về 0) — chỉ đọc.
import { useEffect, useState } from 'react'
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { boDau } from '../lib/vietQR'
import { VO } from '../../functions/src/vo'

type CoId<T> = T & { id: string }
interface SpKiem { id: string; Ten: string; DonVi: string }
interface Lich { toDate(): Date; toMillis(): number }
interface DongKiem { SanPhamId: string; Ten: string; DonVi: string; Truoc: number; ThucTe: number; Lech: number }
interface PhieuKiem { MaPhieu: string; Dong: DongKiem[]; VoRong: { Truoc: number; ThucTe: number; Lech: number } | null; LyDo: string; SoLech: number; TenNguoi: string; Luc?: Lich }
interface DieuChinh { SanPhamId: string; Ten: string; Truoc: { Day: number; VoRong: number }; Sau: { Day: number; VoRong: number }; LyDo: string; TenNguoi: string; Luc?: Lich; PhieuKiemId?: string }

const NHAP = 'dpk-kiemkho-nhap'
const docNhap = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(NHAP) ?? '{}') } catch { return {} } }
const ghiNhap = (v: Record<string, string>) => { try { localStorage.setItem(NHAP, JSON.stringify(v)) } catch { /* bỏ qua */ } }
const soLech = (n: number) => (n > 0 ? '+' : '') + dinhDangSo(n)
const lucHien = (t?: Lich) => t ? `${hienNgay(t.toDate().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }))} ${t.toDate().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })}` : 'đang ghi…'

/** Phiếu kiểm kho: ô trống = chưa đếm (giữ số sổ). Bản nháp lưu trên máy này. */
export function FormKiemKho({ sanPham, tonDay, voKho, xong, huy }: {
  sanPham: SpKiem[]; tonDay: Map<string, number>; voKho: number; xong: (t: string) => void; huy: () => void
}) {
  const [dem, setDem] = useState<Record<string, string>>(docNhap)
  const [lyDo, setLyDo] = useState(`Kiểm kho ${hienNgay(ngayVN())}`)
  const [tim, setTim] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  useEffect(() => ghiNhap(dem), [dem])

  const so = (k: string) => { const n = docSo(dem[k] ?? ''); return dem[k] === undefined || dem[k] === '' || n === null || Number.isNaN(n) ? null : n }
  const dong = sanPham.map((s) => ({ ...s, so: tonDay.get(s.id) ?? 0, thuc: so(s.id) }))
  const daDem = dong.filter((d) => d.thuc !== null)
  const lech = daDem.filter((d) => d.thuc !== d.so)
  const voThuc = so('__vo')
  const hien = tim.trim() ? dong.filter((d) => boDau(d.Ten).includes(boDau(tim.trim()))) : dong

  async function luu() {
    setLoi(null)
    if (!daDem.length && voThuc === null) return setLoi('Chưa nhập số đếm nào.')
    if (!lyDo.trim()) return setLoi('Cần ghi chú / lý do.')
    const ds = [...lech.map((d) => `• ${d.Ten}: sổ ${dinhDangSo(d.so)} → thực tế ${dinhDangSo(d.thuc!)} (${soLech(d.thuc! - d.so)})`),
      ...(voThuc !== null && voThuc !== voKho ? [`• Vỏ rỗng: sổ ${dinhDangSo(voKho)} → ${dinhDangSo(voThuc)} (${soLech(voThuc - voKho)})`] : [])]
    if (!confirm(`Lưu phiếu kiểm kho: đã đếm ${daDem.length + (voThuc !== null ? 1 : 0)} dòng.\n${ds.length ? `Tồn sẽ đổi theo số thực tế:\n${ds.slice(0, 15).join('\n')}${ds.length > 15 ? `\n… và ${ds.length - 15} dòng nữa` : ''}` : 'Mọi dòng khớp sổ — tồn không đổi.'}`)) return
    setBan(true)
    try {
      const r = await goi<{ MaPhieu: string; SoLech: number }>('kiemKho', { Dong: daDem.map((d) => ({ SanPhamId: d.id, ThucTe: d.thuc })), VoRong: voThuc, LyDo: lyDo })
      ghiNhap({})
      xong(`Đã lưu phiếu kiểm ${r.MaPhieu} — ${r.SoLech ? `${r.SoLech} dòng lệch đã chỉnh theo thực tế` : 'khớp sổ, tồn không đổi'}.`)
    } catch (e) { setLoi(loiMayChu(e)); setBan(false) }
  }

  return (
    <section className="the the-rong kiem-kho">
      <h2>Phiếu kiểm kho</h2>
      <p className="ghi-chu">Nhập số <b>đếm thực tế</b> trong kho. Ô để trống = không đếm (giữ số sổ). Số sổ lấy lại lúc bấm Lưu — nên kiểm khi không xuất / nhập. Bản nháp tự lưu trên máy này.</p>
      <input type="search" className="kk-tim" aria-label="Tìm mặt hàng" placeholder="Tìm mặt hàng…" value={tim} onChange={(e) => setTim(e.target.value)} />
      <table className="bang-ton bang-kk">
        <thead><tr><th>Mặt hàng</th><th className="so">Sổ</th><th className="so">Thực tế</th><th className="so">Lệch</th></tr></thead>
        <tbody>
          {hien.map((d) => (
            <tr key={d.id} className={d.thuc !== null && d.thuc !== d.so ? 'kk-lech' : undefined}>
              <td>{d.Ten}<small>{d.DonVi}</small></td>
              <td className="so">{dinhDangSo(d.so)}</td>
              <td className="so"><input inputMode="numeric" aria-label={`Thực tế ${d.Ten}`} value={dem[d.id] ?? ''} placeholder="—"
                onChange={(e) => setDem({ ...dem, [d.id]: e.target.value.replace(/\D/g, '') })} /></td>
              <td className="so">{d.thuc === null ? '' : d.thuc === d.so ? '✓' : soLech(d.thuc - d.so)}</td>
            </tr>
          ))}
          {!tim.trim() && (
            <tr className={voThuc !== null && voThuc !== voKho ? 'kk-lech' : undefined}>
              <td>Vỏ rỗng (mọi loại)<small>vỏ</small></td>
              <td className="so">{dinhDangSo(voKho)}</td>
              <td className="so"><input inputMode="numeric" aria-label="Thực tế vỏ rỗng" value={dem.__vo ?? ''} placeholder="—"
                onChange={(e) => setDem({ ...dem, __vo: e.target.value.replace(/\D/g, '') })} /></td>
              <td className="so">{voThuc === null ? '' : voThuc === voKho ? '✓' : soLech(voThuc - voKho)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="kk-tong">Đã đếm <b>{daDem.length + (voThuc !== null ? 1 : 0)}</b>/{sanPham.length + 1} dòng · lệch <b>{lech.length + (voThuc !== null && voThuc !== voKho ? 1 : 0)}</b> dòng</p>
      <label>Ghi chú / lý do *<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : 'Lưu phiếu kiểm'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Đóng (giữ nháp)</button>
        {Object.keys(dem).length > 0 && <button className="nut-lien" disabled={ban} onClick={() => confirm('Xoá hết số đã nhập?') && setDem({})}>Xoá nháp</button>}
      </div>
    </section>
  )
}

/** Lịch sử kiểm kho + điều chỉnh tồn (đọc PhieuKiemKho, DieuChinhTon). */
export function LichSuTon() {
  const [soNgay, setSoNgay] = useState(30)
  const [tim, setTim] = useState('')
  const [mo, setMo] = useState<string | null>(null)
  const [phieu, setPhieu] = useState<CoId<PhieuKiem>[] | null>(null)
  const [dc, setDc] = useState<CoId<DieuChinh>[] | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  useEffect(() => {
    const tu = Timestamp.fromDate(new Date(ngayVN(-soNgay) + 'T00:00:00+07:00'))
    const a = onSnapshot(query(collection(db, 'PhieuKiemKho'), where('Luc', '>=', tu)), (s) => setPhieu(s.docs.map((x) => ({ ...(x.data() as PhieuKiem), id: x.id }))), (e) => setLoi(e.message))
    const b = onSnapshot(query(collection(db, 'DieuChinhTon'), where('Luc', '>=', tu)), (s) => setDc(s.docs.map((x) => ({ ...(x.data() as DieuChinh), id: x.id }))), (e) => setLoi(e.message))
    return () => { a(); b() }
  }, [soNgay])

  const q = boDau(tim.trim())
  const khop = (s: string) => !q || boDau(s).includes(q)
  type Muc = { id: string; luc: number; loai: 'kk'; p: CoId<PhieuKiem> } | { id: string; luc: number; loai: 'dc'; d: CoId<DieuChinh> }
  const muc: Muc[] = [
    ...(phieu ?? []).filter((p) => khop(`${p.MaPhieu} ${p.LyDo} ${p.TenNguoi} ${p.Dong.map((d) => d.Ten).join(' ')}`))
      .map((p) => ({ id: p.id, luc: p.Luc?.toMillis() ?? Date.now(), loai: 'kk' as const, p })),
    ...(dc ?? []).filter((d) => !d.PhieuKiemId && khop(`${d.Ten} ${d.LyDo} ${d.TenNguoi}`))
      .map((d) => ({ id: d.id, luc: d.Luc?.toMillis() ?? Date.now(), loai: 'dc' as const, d })),
  ].sort((a, b) => b.luc - a.luc)

  return (
    <section className="the the-rong">
      <div className="hang-nut nho ls-ky">
        {[7, 30, 90, 365].map((n) => <button key={n} aria-pressed={soNgay === n} className={soNgay === n ? '' : 'nut-vien'} onClick={() => setSoNgay(n)}>{n === 365 ? '1 năm' : `${n} ngày`}</button>)}
      </div>
      <input type="search" className="kk-tim" aria-label="Tìm trong lịch sử" placeholder="Tìm mã phiếu, mặt hàng, người, lý do…" value={tim} onChange={(e) => setTim(e.target.value)} />
      {loi && <p className="loi">{loi}</p>}
      {(!phieu || !dc) && !loi && <p>Đang tải…</p>}
      {phieu && dc && muc.length === 0 && <p className="ghi-chu">Không có lần kiểm / chỉnh tồn nào trong khoảng này.</p>}
      <ul className="ds-nv ls-ton">
        {muc.map((m) => m.loai === 'kk' ? (
          <li key={m.id} className="dong-nv">
            <button className="dong-nv-dau" onClick={() => setMo(mo === m.id ? null : m.id)}>
              <span><strong>📋 {m.p.MaPhieu} · {lucHien(m.p.Luc)}</strong>
                <small>Kiểm kho · {m.p.TenNguoi} · đếm {m.p.Dong.length + (m.p.VoRong ? 1 : 0)} dòng · {m.p.SoLech ? <b className="kk-do">lệch {m.p.SoLech}</b> : 'khớp sổ'} · {m.p.LyDo}</small></span>
            </button>
            {mo === m.id && (
              <div className="dong-nv-than">
                <table className="bang-ton bang-kk">
                  <thead><tr><th>Mặt hàng</th><th className="so">Sổ</th><th className="so">Thực tế</th><th className="so">Lệch</th></tr></thead>
                  <tbody>
                    {[...m.p.Dong].sort((a, b) => Math.abs(b.Lech) - Math.abs(a.Lech)).map((d) => (
                      <tr key={d.SanPhamId} className={d.Lech ? 'kk-lech' : undefined}><td>{d.Ten}</td><td className="so">{dinhDangSo(d.Truoc)}</td><td className="so">{dinhDangSo(d.ThucTe)}</td><td className="so">{d.Lech ? soLech(d.Lech) : '✓'}</td></tr>
                    ))}
                    {m.p.VoRong && <tr className={m.p.VoRong.Lech ? 'kk-lech' : undefined}><td>Vỏ rỗng</td><td className="so">{dinhDangSo(m.p.VoRong.Truoc)}</td><td className="so">{dinhDangSo(m.p.VoRong.ThucTe)}</td><td className="so">{m.p.VoRong.Lech ? soLech(m.p.VoRong.Lech) : '✓'}</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </li>
        ) : (() => {
          const laVo = m.d.SanPhamId === VO
          const t = laVo ? m.d.Truoc.VoRong : m.d.Truoc.Day, s = laVo ? m.d.Sau.VoRong : m.d.Sau.Day
          return (
            <li key={m.id} className="dong-nv">
              <div className="dong-nv-dau">
                <span><strong>✎ {m.d.Ten}: {dinhDangSo(t)} → {dinhDangSo(s)} <b className={s - t < 0 ? 'kk-do' : 'kk-xanh'}>({soLech(s - t)})</b></strong>
                  <small>Điều chỉnh tồn · {lucHien(m.d.Luc)} · {m.d.TenNguoi} · {m.d.LyDo}</small></span>
              </div>
            </li>
          )
        })())}
      </ul>
    </section>
  )
}
