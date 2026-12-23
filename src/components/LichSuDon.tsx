// "Đã sửa" + lịch sử sửa của một đơn hàng / hoá đơn (22/12/2026, Vicky).
//   Quản trị: từng lần sửa, từ nhật ký thay đổi (rules: chỉ Admin đọc nhật ký).
//   Hoá đơn, người có quyền báo cáo / sửa / huỷ hoá đơn: từng lần sửa (PhieuGiaoSua).
//   Người khác: lần sửa cuối + khác gì so với lúc tạo đơn (nằm ngay trên đơn).
import { useMemo, useState } from 'react'
import { collection, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { thayDoiDon } from '../lib/hoaDon'
import type { BanSua } from '../lib/hoaDonSua'
import { cauThayDoi, mucTuBanSua, type MucLichSu } from '../lib/lichSuDon'
import type { DongNhatKy } from '../../functions/src/nhatKyLogic'

type Dong = Parameters<typeof thayDoiDon>[0]
export interface BiSua { SoLanSua?: number; TenNguoiSua?: string; SuaDonLuc?: unknown; SuaLuc?: unknown; DongBanDau?: Dong; Dong?: Dong }
const ms = (t: unknown) => (t as Timestamp | null | undefined)?.toMillis?.() ?? null
const luc = (m: number | null) => (m == null ? 'đang gửi…'
  : new Date(m).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }))

/** Nhãn nhỏ cạnh mã đơn / mã hoá đơn. */
export const chuDaSua = (n?: number) => (n ? `✎ Đã sửa${n > 1 ? ` ${n} lần` : ''}` : null)
export function NhanDaSua({ d }: { d: { SoLanSua?: number } }) {
  const chu = chuDaSua(d.SoLanSua)
  return chu ? <span className="nhan-sua">{chu}</span> : null
}

export default function LichSuDon({ loai, id, d }: { loai: 'DonHang' | 'PhieuGiao' | 'PhieuThu'; id: string; d: BiSua }) {
  const { co, laAdmin } = useQuyen()
  const [mo, setMo] = useState(false)
  const chiTiet = laAdmin || (loai !== 'DonHang' && ['baocao', 'suahd', 'huyhd'].some(co))
  const n = d.SoLanSua ?? 0
  const khac = !chiTiet && n && d.DongBanDau && d.Dong ? thayDoiDon(d.DongBanDau, d.Dong) : []
  if (!n && !laAdmin) return null
  return (
    <div className={'ls-don' + (n ? ' da-sua' : '')}>
      {n > 0 && <p><b>{chuDaSua(n)}</b> · lần cuối {d.TenNguoiSua ?? '?'}, {luc(ms(loai === 'DonHang' ? d.SuaDonLuc : d.SuaLuc))}</p>}
      {khac.length > 0 && <><small>So với lúc tạo:</small><ul>{khac.map((t) => <li key={t}>{t}</li>)}</ul></>}
      {chiTiet && <button type="button" className="nut-lien" aria-expanded={mo} onClick={() => setMo(!mo)}>{mo ? 'Ẩn lịch sử sửa' : 'Xem lịch sử sửa'}</button>}
      {mo && (laAdmin ? <TuNhatKy loai={loai} id={id} /> : <TuBanSua id={id} />)}
    </div>
  )
}

/** Đơn: gồm cả lần sửa hoá đơn của đơn đó (hoá đơn mang cùng mã với đơn). */
function TuNhatKy({ loai, id }: { loai: string; id: string }) {
  const { ds, loi } = useNghe<DongNhatKy & { ThoiGian: Timestamp | null }>(() => query(collection(db, 'NhatKyThayDoi'), where('MaDoiTuong', '==', id)), [id])
  const { ds: nd } = useNghe<{ HoTen?: string }>(() => collection(db, 'NguoiDung'), [])
  const muc = useMemo(() => {
    const ten = new Map((nd ?? []).map((x) => [x.id, x.HoTen ?? '?']))
    const goi = (u: string) => ten.get(u) ?? '…'
    return ds && ds.filter((x) => x.BoSuuTap === loai || (loai === 'DonHang' && x.BoSuuTap === 'PhieuGiao')).map((x): MucLichSu => ({
      id: x.id, luc: ms(x.ThoiGian), nguoi: goi(x.NguoiSua), viec: x.MoTa, lyDo: x.LyDo,
      // "Đổi xe: A → B" đã nằm trong mô tả.
      cau: x.ThayDoi.filter((t) => t.Truong !== 'XeGan').flatMap((t) => cauThayDoi(t, goi)),
    }))
  }, [ds, nd, loai])
  return <Ds muc={muc} loi={loi} />
}
function TuBanSua({ id }: { id: string }) {
  const { ds, loi } = useNghe<BanSua>(() => query(collection(db, 'PhieuGiaoSua'), where('PhieuId', '==', id)), [id])
  return <Ds muc={ds && ds.map(mucTuBanSua)} loi={loi} />
}

function Ds({ muc, loi }: { muc: MucLichSu[] | null; loi: string | null }) {
  if (loi) return <p className="loi">{loi}</p>
  if (!muc) return <p className="ghi-chu">Đang tải…</p>
  if (!muc.length) return <p className="ghi-chu">Chưa có lần sửa nào được ghi lại.</p>
  return (
    <ol className="ls-ds">
      {[...muc].sort((a, b) => (b.luc ?? Infinity) - (a.luc ?? Infinity)).map((m) => (
        <li key={m.id}>
          <p><b>{luc(m.luc)}</b> · {m.nguoi}<br />{m.viec}</p>
          {m.cau.length > 0 && <ul>{m.cau.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          {m.lyDo && <small>Lý do: {m.lyDo}</small>}
        </li>
      ))}
    </ol>
  )
}
