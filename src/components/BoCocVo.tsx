// Khách "theo dõi vỏ, không tính cọc" (23/12/2026, Vicky): hoá đơn cũ còn tính cọc →
// tick rồi chuyển sang sổ vỏ. Quy tắc functions/src/boCocVoLogic.ts; máy chủ boCocVoHoaDon.
import { useState } from 'react'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo } from '../lib/so'
import { hienNgay } from '../lib/donHang'
import { useQuyen } from '../lib/quyen'
import type { useNoKhach } from '../lib/noKhach'
import { tienCoc, type VoGiao } from '../../functions/src/giaoLogic'
import { coTinhCoc } from '../../functions/src/boCocVoLogic'

const dau = (n: number) => (n < 0 ? '−' : '+') + dinhDangSo(Math.abs(n))

export default function BoCocVo({ khId, ds, xong }: { khId: string; ds: ReturnType<typeof useNoKhach>['dsHd']; xong: (t: string | null) => void }) {
  const { co } = useQuyen()
  const [bo, setBo] = useState<Set<string>>(new Set())
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const con = ds.map(({ h, ma }) => ({ id: h.id, ma, ngay: h.Ngay, vo: (h.Vo ?? []) as unknown as VoGiao[], bo: h.KhongGiao }))
    .filter((x) => coTinhCoc({ Vo: x.vo, KhongGiao: x.bo })).slice(0, 50)
  if (!con.length || !co('suahd')) return null
  const chon = con.filter((x) => !bo.has(x.id))
  const tien = chon.reduce((t, x) => t - tienCoc(x.vo), 0)
  async function luu() {
    if (!confirm(`Chuyển ${chon.length} hoá đơn sang theo dõi vỏ?\nNợ tiền của khách ${dau(tien)}đ.`)) return
    setLoi(null); setBan(true); xong(null)
    try {
      await goi('boCocVoHoaDon', { KhachHangId: khId, PhieuIds: chon.map((x) => x.id) })
      xong(`Đã bỏ cọc vỏ ở ${chon.length} hoá đơn, nợ tiền ${dau(tien)}đ. Số vỏ đã ghi vào sổ vỏ.`)
    } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  return (
    <div className="bo-coc">
      <b>{con.length} hoá đơn cũ còn tính tiền cọc vỏ</b>
      <ul>
        {con.map((x) => {
          const hoan = x.vo.reduce((t, v) => t + (v.HoanCocVo ?? 0), 0), coc = x.vo.reduce((t, v) => t + v.CocVo, 0)
          return (
            <li key={x.id}><label>
              <input type="checkbox" checked={!bo.has(x.id)} onChange={(e) => { const m = new Set(bo); if (e.target.checked) m.delete(x.id); else m.add(x.id); setBo(m) }} />
              <span>{x.ma} · {hienNgay(x.ngay)}<small>{hoan ? `thu dư ${hoan} vỏ, đã trừ tiền` : `thu thiếu ${coc} vỏ, đã thu cọc`}</small></span>
              <b>{dau(-tienCoc(x.vo))}</b>
            </label></li>
          )
        })}
      </ul>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <button type="button" disabled={ban || !chon.length} onClick={luu}>{ban ? 'Đang chuyển…' : `Chuyển ${chon.length} hoá đơn sang sổ vỏ (nợ tiền ${dau(tien)}đ)`}</button>
    </div>
  )
}
