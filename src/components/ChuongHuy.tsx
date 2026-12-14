// CHUÔNG "ĐƠN BỊ HUỶ" cho Admin (Vicky 14/12/2026: huỷ đơn thì báo Admin).
// Không cần dịch vụ push: Admin mở app là thấy số đơn người khác huỷ mà mình
// chưa xem (7 ngày gần nhất). "Đã xem" lưu ở DaXem/{uid} → đồng bộ điện thoại ↔ máy tính.
import { useState } from 'react'
import { Timestamp, collection, doc, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { tongTien, type DongDon } from '../lib/donHang'

type DonHuy = {
  MaDon?: string; TenKhach: string; NgayGiao: string; TrangThai: string; LyDoHuy?: string
  SuaBoi?: string; SuaLuc?: Timestamp; Dong?: DongDon[]
}

const BAY_NGAY = 7 * 24 * 3600 * 1000
const gio = (t?: Timestamp) => (t ? t.toDate().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '')

export default function ChuongHuy({ uid }: { uid: string }) {
  const [tu] = useState(() => Timestamp.fromMillis(Date.now() - BAY_NGAY))
  const don = useNghe<DonHuy>(() => query(collection(db, 'DonHang'), where('SuaLuc', '>=', tu)), [tu])
  const nd = useNghe<{ HoTen: string }>(() => collection(db, 'NguoiDung'), [])
  const daXem = useNgheMot<{ HuyDon?: Timestamp }>(() => doc(db, 'DaXem', uid), [uid])
  const [mo, setMo] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)

  const moc = daXem?.HuyDon?.toMillis() ?? 0
  const huy = (don.ds ?? [])
    .filter((d) => d.TrangThai === 'Huy' && d.SuaBoi && d.SuaBoi !== uid)
    .sort((a, b) => (b.SuaLuc?.toMillis() ?? 0) - (a.SuaLuc?.toMillis() ?? 0))
  const moi = huy.filter((d) => (d.SuaLuc?.toMillis() ?? 0) > moc)
  const ten = (id?: string) => nd.ds?.find((x) => x.id === id)?.HoTen ?? 'Ai đó'

  async function xem() {
    setLoi(null)
    try { await setDoc(doc(db, 'DaXem', uid), { HuyDon: serverTimestamp() }); setMo(false) } catch (e) { setLoi((e as Error).message) }
  }

  return (
    <>
      <button className={'nut-dau chuong' + (moi.length ? ' co-moi' : '')} onClick={() => setMo(true)}
        aria-label={moi.length ? `${moi.length} đơn bị huỷ chưa xem` : 'Đơn bị huỷ'} title="Đơn bị huỷ">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {moi.length > 0 && <span className="chuong-so">{moi.length > 9 ? '9+' : moi.length}</span>}
      </button>
      {mo && (
        <div className="hop-nen" role="dialog" aria-modal="true" aria-label="Đơn bị huỷ" onMouseDown={(e) => e.target === e.currentTarget && setMo(false)}>
          <div className="hop hop-nho">
            <div className="hop-dau">
              <h2>Đơn bị huỷ (7 ngày)</h2>
              <button className="hop-dong" onClick={() => setMo(false)} aria-label="Đóng">✕</button>
            </div>
            {don.loi && <p className="loi">{don.loi}</p>}
            {!don.ds && !don.loi && <p>Đang tải…</p>}
            {don.ds && huy.length === 0 && <p className="ghi-chu">Không có đơn nào bị nhân viên huỷ trong 7 ngày qua.</p>}
            <ul className="ch-ds">
              {huy.map((d) => {
                const tien = tongTien(d.Dong ?? [])
                const laMoi = (d.SuaLuc?.toMillis() ?? 0) > moc
                return (
                  <li key={d.id} className={laMoi ? 'ch-moi' : ''}>
                    <div><b>{d.MaDon ?? '—'}</b> {d.TenKhach} · {dinhDangSo(tien)}đ{laMoi && <span className="ch-nhan">Mới</span>}</div>
                    <small>{ten(d.SuaBoi)} huỷ lúc {gio(d.SuaLuc)} · giao {d.NgayGiao.split('-').reverse().slice(0, 2).join('/')}</small>
                    {d.LyDoHuy && <small>Lý do: {d.LyDoHuy}</small>}
                  </li>
                )
              })}
            </ul>
            {loi && <p className="loi">{loi}</p>}
            <div className="hang-nut">
              {moi.length > 0 && <button onClick={xem}>Đánh dấu đã xem ({moi.length})</button>}
              <button className="nut-vien" onClick={() => setMo(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
