// Gộp khách trùng (30/12/2026, Vicky) — chỉ Admin. Máy chủ gopKhach; quy tắc functions/src/gopKhachLogic.ts.
import { useEffect, useState } from 'react'
import { collection } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo } from '../lib/so'
import { boDau } from '../lib/vietQR'
import type { BanGhi } from '../screens/DanhMuc'

type K = BanGhi & { id: string }
interface Xem { Don: number; HoaDon: number; PhieuThu: number; NoGiu: number; NoBo: number; NoTien: number; VoGiu: number; VoBo: number; NoVo: number }
const so = (n: number) => (n < 0 ? '−' : '') + (dinhDangSo(Math.abs(n)) || '0')
const nhan = (k: BanGhi) => [k.MaKH, k.Ten].filter(Boolean).join(' · ')
const gon = (s: unknown) => boDau(String(s ?? '')).toLowerCase()

export default function GopKhach({ kh, xong, huy }: { kh: K; xong: () => void; huy: () => void }) {
  const { ds, loi: loiTai } = useNghe<BanGhi>(() => collection(db, 'KhachHang'), [])
  const [tim, setTim] = useState('')
  // Khách đã gộp dở (chứng từ về muộn): mở lại với đúng khách đã nhận.
  const daGop = kh.GopVao ? String(kh.GopVao) : null
  const [kia, setKia] = useState<string | null>(daGop)
  const [giu, setGiu] = useState(daGop ?? kh.id)
  const [xem, setXem] = useState<Xem | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const k2 = ds?.find((x) => x.id === kia) as K | undefined
  const bo = giu === kh.id ? kia : kh.id

  useEffect(() => {
    if (!bo) return
    let con = true
    setXem(null); setLoi(null)
    goi<Xem>('gopKhach', { GiuId: giu, BoId: bo, XemTruoc: true }).then((x) => con && setXem(x), (e) => con && setLoi(loiMayChu(e)))
    return () => { con = false }
  }, [giu, bo])

  if (!k2) {
    const q = gon(tim).trim()
    const kq = q ? (ds ?? []).filter((x) => x.id !== kh.id && !x.GopVao && [x.Ten, x.MaKH, x.SoDienThoai].some((v) => gon(v).includes(q))).slice(0, 8) : []
    return (
      <div className="gop-khach">
        <b>Gộp {nhan(kh)} với khách nào?</b>
        <input type="search" autoFocus value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm mã, tên, số điện thoại" aria-label="Tìm khách cần gộp" />
        {loiTai && <p className="loi">{loiTai}</p>}
        {q && ds && kq.length === 0 && <p className="ghi-chu">Không tìm thấy khách nào.</p>}
        {kq.map((x) => <button key={x.id} type="button" className="nut-vien gop-chon" onClick={() => setKia(x.id!)}>{nhan(x)}<small>{[x.SoDienThoai, x.DiaChi, x.TrangThai === 'Inactive' && 'ngưng dùng'].filter(Boolean).join(' · ')}</small></button>)}
        <button type="button" className="nut-vien" onClick={huy}>Thôi</button>
      </div>
    )
  }
  const hai = [kh, k2]
  const kGiu = hai.find((x) => x.id === giu)!, kBo = hai.find((x) => x.id !== giu)!
  async function luu() {
    if (!confirm(`Gộp ${nhan(kBo)} vào ${nhan(kGiu)}?\n\nKhông có nút tách lại.`)) return
    setLoi(null); setBan(true)
    try {
      const r = await goi<Xem>('gopKhach', { GiuId: giu, BoId: kBo.id })
      // Hộp báo chứ không phải dòng chữ: danh sách khách tải lại sau khi gộp, dòng chữ sẽ mất.
      alert(`Đã gộp ${nhan(kBo)} vào ${nhan(kGiu)}: ${r.Don} đơn, ${r.HoaDon} hoá đơn, ${r.PhieuThu} phiếu thu. Nợ sau gộp ${so(r.NoTien)}đ, nợ vỏ ${so(r.NoVo)}.`)
      xong()
    } catch (e) { setLoi(loiMayChu(e)); setBan(false) }
  }
  return (
    <div className="gop-khach">
      <b>{daGop ? 'Gộp nốt chứng từ về muộn' : 'Giữ lại khách nào?'}</b>
      {hai.map((x) => (
        <label key={x.id} className="o-tick">
          <input type="radio" name="gop-giu" checked={giu === x.id} disabled={ban || !!daGop} onChange={() => setGiu(x.id)} />
          <span>{nhan(x)}<small>{String(x.SoDienThoai || 'chưa có SĐT')} · {String(x.DiaChi || 'chưa có địa chỉ')}{x.MaSoThue ? ` · MST ${String(x.MaSoThue)}` : ''}</small></span>
        </label>
      ))}
      {!xem && !loi && <p className="ghi-chu" role="status">Đang đếm chứng từ…</p>}
      {xem && (
        <ul>
          <li>Chuyển sang: {xem.Don} đơn, {xem.HoaDon} hoá đơn, {xem.PhieuThu} phiếu thu.</li>
          <li>Nợ tiền: {so(xem.NoGiu)} + {so(xem.NoBo)} = <b>{so(xem.NoTien)}đ</b></li>
          <li>Nợ vỏ: {so(xem.VoGiu)} + {so(xem.VoBo)} = <b>{so(xem.NoVo)}</b></li>
          <li>Tên, SĐT, địa chỉ theo khách giữ lại. Ô nào còn trống thì lấy của khách kia.</li>
          <li>{nhan(kBo)} chuyển sang ngưng dùng.</li>
        </ul>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button type="button" disabled={ban || !xem} onClick={luu}>{ban ? 'Đang gộp…' : `Gộp vào ${String(kGiu.Ten)}`}</button>
        <button type="button" className="nut-vien" disabled={ban} onClick={() => (daGop ? huy() : (setKia(null), setGiu(kh.id), setXem(null), setLoi(null)))}>{daGop ? 'Thôi' : 'Chọn khách khác'}</button>
      </div>
    </div>
  )
}
