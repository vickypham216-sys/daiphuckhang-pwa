// Màn NHẬT KÝ THAY ĐỔI (Admin) — ai sửa / ngưng / huỷ / xoá cái gì, lúc nào,
// từ gì thành gì, vì sao. Chỉ đọc: không ai sửa được nhật ký. Logic: functions/src/nhatKyLogic.ts.
import { useMemo, useState } from 'react'
import { collection, limit, orderBy, query, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { taiXlsx } from '../lib/xuatExcel'
import { ngayVN } from '../lib/donHang'
import {
  TEN_BO_SUU_TAP, TEN_HANH_DONG, hienGiaTri, nhanTruong, quaLoc, tomTatThayDoi,
  type DongNhatKy, type HanhDongNK, type LocNhatKy,
} from '../../functions/src/nhatKyLogic'

type Dong = DongNhatKy & { ThoiGian: Timestamp | null }

const BUOC = 300

function gio(t: Timestamp | null): string {
  if (!t) return 'đang gửi…'
  const d = new Date(t.toMillis())
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function NhatKyThayDoi() {
  const [soDong, setSoDong] = useState(BUOC)
  const nk = useNghe<Dong>(() => query(collection(db, 'NhatKyThayDoi'), orderBy('ThoiGian', 'desc'), limit(soDong)), [soDong])
  const nd = useNghe<{ HoTen: string }>(() => collection(db, 'NguoiDung'), [])
  const tenNguoi = useMemo(() => {
    const m = new Map((nd.ds ?? []).map((x) => [x.id, x.HoTen]))
    return (u: string) => m.get(u) ?? (u ? u.slice(0, 6) + '…' : '?')
  }, [nd.ds])
  const [loc, setLoc] = useState<LocNhatKy>({ hanhDong: '', nguoi: '', boSuuTap: '', tim: '' })
  const [mo, setMo] = useState<string | null>(null)

  const tatCa = nk.ds ?? []
  const hien = tatCa.filter((d) => quaLoc(d, loc, tenNguoi))
  const nguoiCo = [...new Set(tatCa.map((d) => d.NguoiSua))].sort((a, b) => tenNguoi(a).localeCompare(tenNguoi(b), 'vi'))
  const bstCo = [...new Set(tatCa.map((d) => d.BoSuuTap))].sort()
  const tenBst = (b: string) => TEN_BO_SUU_TAP[b] ?? b
  const datLoc = (x: Partial<LocNhatKy>) => setLoc({ ...loc, ...x })

  function xuat() {
    taiXlsx(`Nhat ky thay doi ${ngayVN()}`, 'Nhật ký', ['Lúc', 'Người', 'Hành động', 'Đối tượng', 'Tên', 'Mô tả', 'Trường', 'Cũ', 'Mới', 'Lý do', 'Nguồn'],
      hien.flatMap((d) => {
        const dau = [gio(d.ThoiGian), tenNguoi(d.NguoiSua), TEN_HANH_DONG[d.HanhDong] ?? d.HanhDong, tenBst(d.BoSuuTap), d.TenDoiTuong, d.MoTa]
        const cuoi = [d.LyDo, d.Nguon === 'maychu' ? 'Máy chủ' : 'App']
        if (d.ThayDoi.length === 0) return [[...dau, '', '', '', ...cuoi]]
        return d.ThayDoi.map((x) => [...dau, nhanTruong(x.Truong), hienGiaTri(x.Truong, x.Cu, tenNguoi), hienGiaTri(x.Truong, x.Moi, tenNguoi), ...cuoi])
      }))
  }

  return (
    <div className="man man-rong">
      <section className="the the-rong">
        <h2>Nhật ký thay đổi</h2>
        <details className="hd-gon"><summary>ⓘ Nhật ký ghi những gì?</summary><p className="ghi-chu">Mọi lần sửa, ngưng, huỷ, xoá một thứ đã có — ai làm, lúc nào, đổi từ gì thành gì. Không ai sửa hay xoá được nhật ký, kể cả Admin. Chứng từ mới lập không nằm ở đây (đã mang tên người lập).</p></details>
        {nk.loi && <p className="loi">{nk.loi}</p>}
        <div className="nk-loc">
          <label>Hành động
            <select value={loc.hanhDong} onChange={(e) => datLoc({ hanhDong: e.target.value as HanhDongNK | '' })}>
              <option value="">Tất cả</option>
              {(Object.keys(TEN_HANH_DONG) as HanhDongNK[]).map((h) => <option key={h} value={h}>{TEN_HANH_DONG[h]}</option>)}
            </select>
          </label>
          <label>Người
            <select value={loc.nguoi} onChange={(e) => datLoc({ nguoi: e.target.value })}>
              <option value="">Tất cả</option>
              {nguoiCo.map((u) => <option key={u} value={u}>{tenNguoi(u)}</option>)}
            </select>
          </label>
          <label>Đối tượng
            <select value={loc.boSuuTap} onChange={(e) => datLoc({ boSuuTap: e.target.value })}>
              <option value="">Tất cả</option>
              {bstCo.map((b) => <option key={b} value={b}>{tenBst(b)}</option>)}
            </select>
          </label>
          <label>Tìm<input type="search" value={loc.tim} onChange={(e) => datLoc({ tim: e.target.value })} placeholder="tên khách, số tiền, lý do…" /></label>
        </div>
        <div className="tk-dem"><span className="ghi-chu">{nk.ds ? `${hien.length} / ${tatCa.length} dòng` : ''}</span>
          <button className="nut-vien" disabled={hien.length === 0} onClick={xuat}>⤓ Xuất Excel</button></div>
        {!nk.ds ? <p>Đang tải…</p> : hien.length === 0 ? <p className="ghi-chu">Chưa có thay đổi nào{tatCa.length ? ' khớp bộ lọc' : ''}.</p> : (
          <ul className="nk-ds">
            {hien.map((d) => (
              <li key={d.id} className={mo === d.id ? 'dang-mo' : ''}>
                <button className="nk-dau" onClick={() => setMo(mo === d.id ? null : d.id)} aria-expanded={mo === d.id}>
                  <span className="nk-luc">{gio(d.ThoiGian)} · <b>{tenNguoi(d.NguoiSua)}</b></span>
                  <span className="nk-mo"><span className={'nk-nhan nk-' + d.HanhDong}>{TEN_HANH_DONG[d.HanhDong] ?? d.HanhDong}</span> {d.MoTa}{d.TenDoiTuong && <> · <b>{d.TenDoiTuong}</b></>}</span>
                  {d.ThayDoi.length > 0 && d.HanhDong !== 'xoa' && <span className="ghi-chu">{tomTatThayDoi(d.ThayDoi, tenNguoi)}</span>}
                  {d.LyDo && <span className="ghi-chu">Lý do: {d.LyDo}</span>}
                </button>
                {mo === d.id && (
                  <div className="nk-chi-tiet">
                    {d.ThayDoi.length > 0 && (
                      <table className="bang-ton">
                        <thead><tr><th style={{ textAlign: 'left' }}>Trường</th><th style={{ textAlign: 'left' }}>Cũ</th><th style={{ textAlign: 'left' }}>Mới</th></tr></thead>
                        <tbody>{d.ThayDoi.map((x, i) => (
                          <tr key={i}><td style={{ textAlign: 'left' }}>{nhanTruong(x.Truong)}</td>
                            <td style={{ textAlign: 'left' }} className="nk-cu">{hienGiaTri(x.Truong, x.Cu, tenNguoi) || '—'}</td>
                            <td style={{ textAlign: 'left' }}>{hienGiaTri(x.Truong, x.Moi, tenNguoi) || '—'}</td></tr>
                        ))}</tbody>
                      </table>
                    )}
                    <p className="ghi-chu">{tenBst(d.BoSuuTap)} · mã {d.MaDoiTuong} · ghi từ {d.Nguon === 'maychu' ? 'máy chủ' : 'app'}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {nk.ds && tatCa.length >= soDong && <div className="hang-nut"><button className="nut-vien" onClick={() => setSoDong(soDong + BUOC)}>Xem thêm {BUOC} dòng cũ hơn</button></div>}
      </section>
    </div>
  )
}
