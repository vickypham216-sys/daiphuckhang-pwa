// Xuất huỷ / vỡ (07/12/2026). Admin ghi (function xuatHuy); Thủ kho, Kế toán xem.
import { useState } from 'react'
import { collection, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { LY_DO_HUY, tinhHuy, type DongHuy, type LyDoHuy } from '../../functions/src/huyLogic'

interface SP { id: string; Ten: string; DonVi?: string; CoVo?: boolean }
interface Phieu { Ngay: string; Dong: DongHuy[]; VoHong: number; VoDoi: number; LyDo: string; GhiChu: string | null; TenNguoiTao: string; TaoLuc?: Timestamp }

export default function XuatHuy({ laAdmin, sanPham, tonDay, voKho }: { laAdmin: boolean; sanPham: SP[]; tonDay: Map<string, number>; voKho: number }) {
  const [mo, setMo] = useState(false)
  const [tin, setTin] = useState<string | null>(null)
  const [tu] = useState(() => ngayVN(-30))
  const { ds, loi } = useNghe<Phieu>(() => query(collection(db, 'PhieuHuy'), where('Ngay', '>=', tu)), [tu])
  return (
    <>
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {laAdmin && !mo && <button onClick={() => { setMo(true); setTin(null) }}>+ Ghi xuất huỷ / vỡ</button>}
      {mo && <FormHuy sanPham={sanPham} tonDay={tonDay} voKho={voKho} xong={(t) => { setMo(false); setTin(t) }} huy={() => setMo(false)} />}
      <section className="the the-rong">
        <h2>Phiếu huỷ 30 ngày gần đây</h2>
        {!laAdmin && <p className="ghi-chu">Tài khoản này chưa được giao ghi phiếu huỷ. Có hàng vỡ / hỏng thì báo Admin.</p>}
        {loi && <p className="loi">{loi}</p>}
        {ds && ds.length === 0 && <p className="ghi-chu">Chưa có phiếu huỷ.</p>}
        <ul className="ds-nv">
          {(ds ?? []).slice().sort((a, b) => (b.TaoLuc?.toMillis() ?? 0) - (a.TaoLuc?.toMillis() ?? 0)).map((p) => (
            <li key={p.id} className="dong-nv"><div className="dong-nv-than">
              <p><strong>{hienNgay(p.Ngay)} · {p.LyDo}</strong>{p.GhiChu && <span className="ghi-chu"> — {p.GhiChu}</span>}</p>
              <p className="ghi-chu">
                {[...p.Dong.map((d) => `${d.Ten} × ${d.SoLuong}${d.GiuVo ? ' (giữ vỏ)' : ''}`), p.VoHong > 0 && `${p.VoHong} vỏ rỗng hỏng`].filter(Boolean).join(' · ')}
              </p>
              <p className="ghi-chu">Người ghi: {p.TenNguoiTao}</p>
            </div></li>
          ))}
        </ul>
      </section>
    </>
  )
}

function FormHuy({ sanPham, tonDay, voKho, xong, huy }: { sanPham: SP[]; tonDay: Map<string, number>; voKho: number; xong: (t: string) => void; huy: () => void }) {
  const [ngay, setNgay] = useState(ngayVN())
  const [sl, setSl] = useState<Record<string, string>>({})
  const [giuVo, setGiuVo] = useState<Record<string, boolean>>({})
  const [voHong, setVoHong] = useState('')
  const [lyDo, setLyDo] = useState<LyDoHuy | ''>('')
  const [ghiChu, setGhiChu] = useState('')
  const [xem, setXem] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const dong: DongHuy[] = sanPham.filter((s) => Number(sl[s.id] || 0) > 0).map((s) => ({
    SanPhamId: s.id, Ten: s.Ten, DonVi: s.DonVi ?? '', CoVo: s.CoVo === true, SoLuong: Number(sl[s.id]), GiuVo: s.CoVo === true && giuVo[s.id] === true,
  }))
  const vh = Number(voHong || 0)
  const sau = tinhHuy({ Dong: dong, VoHong: vh }, { Day: Object.fromEntries(sanPham.map((s) => [s.id, tonDay.get(s.id) ?? 0])), Vo: voKho })

  function kiem() {
    setLoi(null)
    if (dong.length === 0 && vh === 0) return setLoi('Chưa nhập số huỷ.')
    if (!lyDo) return setLoi('Chọn lý do huỷ.')
    if (lyDo === 'Khác' && !ghiChu.trim()) return setLoi('Lý do "Khác" — ghi rõ chuyện gì.')
    if (typeof sau === 'string') return setLoi(sau)
    setXem(true)
  }
  async function luu() {
    setBan(true)
    try {
      await goi('xuatHuy', { Ngay: ngay, Dong: dong, VoHong: vh, LyDo: lyDo, GhiChu: ghiChu })
      xong(`Đã ghi phiếu huỷ: ${[...dong.map((d) => `${d.Ten} × ${d.SoLuong}`), vh > 0 && `${vh} vỏ rỗng`].filter(Boolean).join(', ')}.`)
    } catch (e) {
      setLoi(loiMayChu(e)); setXem(false); setBan(false)
    }
  }

  if (xem && typeof sau !== 'string')
    return (
      <section className="the the-rong xac-nhan-nhap">
        <h2>Xác nhận xuất huỷ</h2>
        <p>{hienNgay(ngay)} · <strong>{lyDo}</strong>{ghiChu.trim() && ` — ${ghiChu.trim()}`}</p>
        {dong.map((d) => (
          <p key={d.SanPhamId}><strong>{d.Ten}: huỷ {dinhDangSo(d.SoLuong)} {d.DonVi.toLowerCase()}</strong>
            <small className="ghi-chu"> · kho còn {dinhDangSo(sau.Day[d.SanPhamId])}{d.GiuVo ? ` · giữ ${d.SoLuong} vỏ` : d.CoVo ? ' · mất vỏ' : ''}</small></p>
        ))}
        {vh > 0 && <p><strong>Vỏ rỗng hỏng: {dinhDangSo(vh)}</strong></p>}
        <p className="ghi-chu">Vỏ rỗng trong kho: {dinhDangSo(voKho)} → <strong>{dinhDangSo(sau.Vo)}</strong></p>
        <p className="canh-bao">Phiếu huỷ không sửa được. Nhầm thì phải đặt tồn lại.</p>
        {loi && <p className="loi" role="alert">{loi}</p>}
        <div className="hang-nut">
          <button className="nut-nguy" onClick={luu} disabled={ban}>{ban ? 'Đang ghi…' : '✓ Đúng, ghi phiếu huỷ'}</button>
          <button className="nut-vien" onClick={() => setXem(false)} disabled={ban}>‹ Quay lại sửa</button>
        </div>
      </section>
    )

  return (
    <section className="the the-rong form-dm">
      <h2>Ghi xuất huỷ / vỡ</h2>
      <label>Ngày<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      <label>Lý do *
        <select value={lyDo} onChange={(e) => setLyDo(e.target.value as LyDoHuy)}>
          <option value="">— Chọn —</option>
          {LY_DO_HUY.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </label>
      <label>Ghi chú{lyDo === 'Khác' && ' *'}<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: rơi khi bốc hàng, lô tháng 6…" /></label>
      <h3>Hàng đầy bị huỷ</h3>
      <table className="bang-ton">
        <thead><tr><th>Sản phẩm</th><th>Trong kho</th><th>Số huỷ</th></tr></thead>
        <tbody>
          {sanPham.map((s) => (
            <tr key={s.id}>
              <td>{s.Ten}
                {s.CoVo && Number(sl[s.id] || 0) > 0 && (
                  <label className="o-tick nho"><input type="checkbox" checked={giuVo[s.id] === true} onChange={(e) => setGiuVo({ ...giuVo, [s.id]: e.target.checked })} />
                    Vỏ còn dùng được (cộng vào vỏ rỗng)</label>
                )}
              </td>
              <td>{dinhDangSo(tonDay.get(s.id) ?? 0)}</td>
              <td><input inputMode="numeric" aria-label={`Huỷ ${s.Ten}`} placeholder="0" value={sl[s.id] ?? ''} className="o-so-nho"
                onChange={(e) => setSl({ ...sl, [s.id]: e.target.value.replace(/\D/g, '') })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <label>Vỏ rỗng bị vỡ / hỏng <small className="ghi-chu">(kho đang có {dinhDangSo(voKho)} vỏ)</small>
        <input inputMode="numeric" aria-label="Vỏ rỗng hỏng" placeholder="0" value={voHong} onChange={(e) => setVoHong(e.target.value.replace(/\D/g, ''))} /></label>
      {typeof sau === 'string' && (dong.length > 0 || vh > 0) && <p className="canh-bao">{sau}</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={kiem}>Xem lại & ghi ›</button>
        <button className="nut-vien" onClick={huy}>Huỷ</button>
      </div>
    </section>
  )
}
