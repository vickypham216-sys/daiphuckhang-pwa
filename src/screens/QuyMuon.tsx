// Cuối tháng không có bình trả → quy hàng mượn ra tiền (26/12/2026, Vicky). Quy tắc: functions/src/muonLogic.ts.
import { useState } from 'react'
import { collection } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import { tinhQuyMuon, type Hang } from '../../functions/src/muonLogic'

const n0 = (s?: string) => Number(s || 0)
const chiSo = (s: string) => s.replace(/\D/g, '')

export default function QuyMuon({ nccId, ten, conNo, hang, xong }: { nccId: string; ten: string; conNo: number; hang: Hang; xong: (t: string) => void }) {
  const { ds: sp } = useNghe<{ Ten: string }>(() => collection(db, 'SanPham'), [])
  const [sl, setSl] = useState<Record<string, string>>({}) // chưa gõ = quy hết
  const [gia, setGia] = useState<Record<string, string>>({})
  const [ngay, setNgay] = useState(ngayVN())
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState('')
  const [ban, setBan] = useState(false)
  const tenSp = (id: string) => sp?.find((s) => s.id === id)?.Ten ?? id
  const dong = Object.entries(hang).map(([id, n]) => ({ SanPhamId: id, Ten: tenSp(id), SoLuong: n0(sl[id] ?? String(n)), DonGia: n0(gia[id]) })).filter((d) => d.SoLuong > 0)
  const kq = dong.length ? tinhQuyMuon(hang, dong) : 'Chưa nhập số bình quy ra tiền.'
  const thieu = dong.filter((d) => !d.DonGia)

  async function luu() {
    if (typeof kq === 'string') return
    if (!confirm(`Quy ${dong.map((d) => `${d.Ten} ${dinhDangSo(d.SoLuong)} × ${dinhDangSo(d.DonGia)}đ`).join(', ')} = ${dinhDangSo(kq.Tien)}đ vào nợ ${ten}? Số bình này không phải trả hàng nữa.`)) return
    setBan(true); setLoi('')
    try {
      await goi('quyMuonNCC', { NCCId: nccId, Ngay: ngay, Dong: dong, GhiChu: ghiChu })
      setSl({}); setGia({}); setGhiChu('')
      xong(`Đã quy hàng mượn của ${ten} ra tiền: +${dinhDangSo(kq.Tien)}đ vào nợ. Trả tiền thật thì ghi ở "Trả tiền".`)
    } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  return (
    <>
      <h3>Quy hàng mượn ra tiền (cuối tháng)</h3>
      <p className="ghi-chu">Dùng khi không có bình để trả. Tiền cộng vào nợ {ten}, số đang mượn giảm, tồn kho giữ nguyên. Có bình thì trả hàng ở màn Nhập hàng.</p>
      {Object.entries(hang).map(([id, n]) => (
        <fieldset key={id} className="tt-xuly qm-dong">
          <legend>{tenSp(id)} · đang mượn {dinhDangSo(n)}</legend>
          <label>Số bình<input inputMode="numeric" aria-label={`Số bình quy ${tenSp(id)}`} placeholder="0" value={dinhDangSo(n0(sl[id] ?? String(n))) } onChange={(e) => setSl({ ...sl, [id]: chiSo(e.target.value) })} /></label>
          <label>Giá mỗi bình (nước + vỏ)<input inputMode="numeric" aria-label={`Giá quy ${tenSp(id)}`} placeholder="0" value={gia[id] ? dinhDangSo(n0(gia[id])) : ''} onChange={(e) => setGia({ ...gia, [id]: chiSo(e.target.value) })} /></label>
        </fieldset>
      ))}
      <label>Ngày<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      <label>Ghi chú<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} /></label>
      {typeof kq !== 'string' && kq.Tien > 0 && !thieu.length && <p className="ghi-chu">Cộng <b>{dinhDangSo(kq.Tien)}đ</b> · còn nợ {dinhDangSo(conNo) || '0'}đ → <b>{dinhDangSo(conNo + kq.Tien)}đ</b></p>}
      {typeof kq === 'string' && <p className="ghi-chu">{kq}</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut"><button disabled={ban || typeof kq === 'string' || thieu.length > 0} onClick={luu}>{ban ? 'Đang ghi…' : 'Quy hàng mượn ra tiền'}</button></div>
    </>
  )
}
