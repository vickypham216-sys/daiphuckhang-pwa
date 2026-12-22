// Chọn lại điểm giao hộ cũ của đại lý khi lên đơn (22/12/2026, Vicky) — khỏi gõ lại, tên + địa chỉ
// luôn khớp nên vị trí và ảnh nhà đã lưu tự theo.
import { useEffect, useMemo, useState } from 'react'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { hienNgay, type DonHang } from '../lib/donHang'
import { gomDiemGiao, maDiemGiao, type DiemCu } from '../lib/viTri'
import { boDau } from '../screens/DanhMuc'

const SO_HIEN = 8

export default function ChonDiemCu({ khachId, daCo, day, chon }: {
  khachId: string
  /** Các điểm đang có trong đơn. */
  daCo: { Ten: string; DiaChi: string }[]
  /** Đơn đã đủ số điểm tối đa. */
  day: boolean
  chon: (x: DiemCu) => void
}) {
  const [ds, setDs] = useState<DiemCu[] | null>(null)
  const [loi, setLoi] = useState(false)
  const [tim, setTim] = useState('')
  useEffect(() => {
    let huy = false
    setDs(null); setLoi(false); setTim('')
    getDocs(query(collection(db, 'DonHang'), where('KhachHangId', '==', khachId)))
      .then((s) => { if (!huy) setDs(gomDiemGiao(khachId, s.docs.map((d) => d.data() as DonHang))) })
      .catch(() => { if (!huy) setLoi(true) })
    return () => { huy = true }
  }, [khachId])
  const trongDon = useMemo(() => new Set(daCo.map((x) => maDiemGiao(khachId, x))), [daCo, khachId])
  if (loi) return <p className="ghi-chu">Chưa tải được điểm cũ (kiểm tra mạng) — gõ tay bên dưới.</p>
  if (!ds) return <p className="ghi-chu">Đang tìm điểm giao cũ…</p>
  if (ds.length === 0) return null
  const tu = boDau(tim).split(/\s+/).filter(Boolean)
  const khop = ds.filter((x) => { const t = boDau(`${x.Ten} ${x.DiaChi} ${x.SoDienThoai ?? ''}`); return tu.every((w) => t.includes(w)) })
  return (
    <div className="diem-cu">
      <b>Điểm đã giao trước đây ({ds.length}) <small>bấm để thêm vào đơn</small></b>
      {ds.length > SO_HIEN && <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tên, địa chỉ, SĐT" aria-label="Tìm điểm giao cũ" />}
      <div className="diem-cu-ds">
        {khop.slice(0, SO_HIEN).map((x) => {
          const co = trongDon.has(x.ma)
          return (
            <button key={x.ma} type="button" className="nut-vien" disabled={co || day} onClick={() => chon(x)}>
              <strong>{co ? '✓ ' : '+ '}{x.Ten}</strong>
              <small>{x.DiaChi}</small>
              <small>{co ? 'đã có trong đơn' : `${x.soLan} lần · gần nhất ${hienNgay(x.lanCuoi)}`}</small>
            </button>
          )
        })}
      </div>
      {khop.length === 0 && <p className="ghi-chu">Không thấy điểm nào khớp.</p>}
      {khop.length > SO_HIEN && <p className="ghi-chu">Còn {khop.length - SO_HIEN} điểm nữa — gõ tên để tìm.</p>}
    </div>
  )
}
