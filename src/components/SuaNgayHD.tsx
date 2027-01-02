// Sửa ngày hoá đơn ghi sai (02/01/2027, Vicky). Máy chủ: suaNgayHoaDon — chỉ đổi ngày, không đụng tiền / kho / nợ.
import { useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { hienNgay, ngayVN } from '../lib/donHang'
import { ghiKhacNgay, type HoaDon } from '../lib/hoaDon'
import { goi, loiMayChu } from '../lib/goiMayChu'

export default function SuaNgayHD({ h, dong }: { h: HoaDon & { id: string; ChuyenId?: string }; dong: (tin: string) => void }) {
  const lucGhi = ghiKhacNgay(h) ? ngayVN(0, new Date(h.GioMay!)) : null
  const [ngay, setNgay] = useState(lucGhi ?? h.Ngay)
  const [ca, setCa] = useState(false)
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const { ds } = useNghe<{ Ngay: string }>(() => query(collection(db, 'PhieuGiao'), where('ChuyenId', '==', h.ChuyenId ?? '-')), [h.ChuyenId])
  const so = (ds ?? []).filter((x) => x.Ngay === h.Ngay).length

  async function luu() {
    setLoi(null)
    if (ngay === h.Ngay) return setLoi('Chưa đổi ngày.')
    if (!lyDo.trim()) return setLoi('Cần ghi lý do sửa.')
    setBan(true)
    try {
      const kq = await goi<{ So: number }>('suaNgayHoaDon', { PhieuId: h.id, Ngay: ngay, CaChuyen: ca, LyDo: lyDo })
      dong(`Đã đổi ${kq.So > 1 ? `${kq.So} hoá đơn` : 'hoá đơn'} sang ngày ${hienNgay(ngay)}.`)
    } catch (e) { setLoi(loiMayChu(e)); setBan(false) }
  }
  return (
    <div className="hd-khoi">
      <h3>Sửa ngày hoá đơn</h3>
      <p className="ghi-chu">Đang ghi {hienNgay(h.Ngay)}.{lucGhi && <> Tài xế ghi giao lúc <b>{hienNgay(lucGhi)}</b>.</>} Chỉ đổi ngày; tiền, kho, công nợ giữ nguyên.</p>
      <label>Ngày đúng<input type="date" value={ngay} min={ngayVN(-31)} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      {so > 1 && <label className="o-tick"><input type="checkbox" checked={ca} onChange={(e) => setCa(e.target.checked)} /> Đổi luôn cả {so} hoá đơn ngày {hienNgay(h.Ngay)} của chuyến này</label>}
      <label>Lý do<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} placeholder="VD: giao sớm hơn ngày đặt" /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button disabled={ban} onClick={luu}>{ban ? 'Đang lưu…' : 'Lưu ngày mới'}</button>
        <button className="nut-vien" disabled={ban} onClick={() => dong('')}>Thôi</button>
      </div>
    </div>
  )
}
