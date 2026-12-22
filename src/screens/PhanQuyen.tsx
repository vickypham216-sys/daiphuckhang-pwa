// Màn PHÂN QUYỀN (chỉ Admin) — mỗi vai trò / mỗi người được làm gì.
// Ba tầng + lý do: functions/src/quyenLogic.ts. Mọi lần đổi vào Nhật ký thay đổi.
import { useState } from 'react'
import { collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { auth } from '../lib/auth'
import { BO_CUC_QUYEN, MAC_DINH, TEN_COT, VAI_TRO_GIAO_DUOC, type CotQuyen, chuanQuyen, moRongCu, thayDoiQuyen, tinhQuyen } from '../../functions/src/quyenLogic'
import { TEN_VAI_TRO, type NguoiDung } from '../types'

type Vt = (typeof VAI_TRO_GIAO_DUOC)[number]
const KHO_VIEC = ['nhaphang', 'xuatkho', 'datton', 'xuathuy']

/** Tick một việc kho thì phải xem được kho; bỏ "Xem kho" thì bỏ luôn các việc kho. */
function doi(ds: Set<string>, ma: string, bat: boolean): Set<string> {
  const s = new Set(ds)
  if (bat) { s.add(ma); if (KHO_VIEC.includes(ma)) s.add('kho') }
  else { s.delete(ma); if (ma === 'kho') KHO_VIEC.forEach((m) => s.delete(m)) }
  return s
}

const COT: CotQuyen[] = ['xem', 'tao', 'sua', 'huy', 'khac']
const maPhan = (i: number) => `pq-phan-${i}`

/** Bảng tick kiểu KiotViet: mục lớn → nhóm (tick cả nhóm) → cột Xem / Tạo / Chỉnh sửa / Huỷ / Khác. */
function BangTick({ ds, dat, khoa, tien }: { ds: Set<string>; dat: (s: Set<string>) => void; khoa?: boolean; tien: string }) {
  const [dong, setDong] = useState<Set<string>>(new Set())
  return (
    <div className="pq-khung">
      <nav className="pq-muc" aria-label="Mục phân quyền">
        {BO_CUC_QUYEN.map((p, i) => {
          const ma = p.nhom.flatMap((n) => n.o.map((o) => o.ma)); const co = ma.filter((m) => ds.has(m)).length
          return <a key={p.ten} href={'#' + tien + maPhan(i)}>{p.ten} <small>{co}/{ma.length}</small></a>
        })}
      </nav>
      <div className="pq-bang">
        {BO_CUC_QUYEN.map((p, i) => (
          <section key={p.ten} id={tien + maPhan(i)} className="pq-phan">
            <h3>{p.ten}</h3>
            <p className="ghi-chu">{p.mo}</p>
            {p.nhom.map((n) => {
              const ma = n.o.map((o) => o.ma)
              const co = ma.filter((m) => ds.has(m)).length
              const k = p.ten + '/' + n.ten
              const mo = !dong.has(k)
              const cot = COT.filter((c) => n.o.some((o) => o.cot === c) || n.coDinh?.some((d) => d.cot === c))
              return (
                <fieldset key={n.ten} className="pq-nhom" disabled={khoa}>
                  <div className="pq-nhom-dau">
                    <label className="pq-o">
                      <input type="checkbox" disabled={ma.length === 0} checked={ma.length > 0 && co === ma.length} ref={(el) => { if (el) el.indeterminate = co > 0 && co < ma.length }}
                        onChange={(e) => { let s = new Set(ds); for (const m of ma) s = doi(s, m, e.target.checked); dat(s) }} />
                      <b>{n.ten}</b>
                    </label>
                    <button type="button" className="pq-gap" aria-expanded={mo} aria-label={(mo ? 'Thu gọn ' : 'Mở ') + n.ten}
                      onClick={() => { const s = new Set(dong); if (mo) s.add(k); else s.delete(k); setDong(s) }}>{mo ? '⌃' : '⌄'}</button>
                  </div>
                  {mo && (
                    <div className="pq-cot-ds">
                      {cot.map((c) => (
                        <div key={c} className="pq-cot">
                          <h4>{TEN_COT[c]}</h4>
                          {n.o.filter((o) => o.cot === c).map((o) => (
                            <label key={o.ma} className="pq-o">
                              <input type="checkbox" checked={ds.has(o.ma)} onChange={(e) => dat(doi(ds, o.ma, e.target.checked))} />
                              <span>{o.nhan}{o.mo && <small>{o.mo}</small>}</span>
                            </label>
                          ))}
                          {n.coDinh?.filter((d) => d.cot === c).map((d) => (
                            <p key={d.nhan} className="pq-o pq-codinh"><span aria-hidden>{d.sapCo ? '⏳' : '✓'}</span><span>{d.nhan}</span></p>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </fieldset>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}

export default function PhanQuyen() {
  const mau = useNghe<{ Quyen?: string[] | null }>(() => collection(db, 'VaiTro'), [])
  const nd = useNghe<NguoiDung>(() => collection(db, 'NguoiDung'), [])
  const [tin, setTin] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const mauCua = (vt: string) => (mau.ds ?? []).find((m) => m.id === vt)?.Quyen
  const quyenVt = (vt: Vt) => { const m = mauCua(vt); return Array.isArray(m) ? moRongCu(m) : MAC_DINH[vt] }

  const [vt, setVt] = useState<Vt>('KeToan')
  const [dsVt, setDsVt] = useState<Set<string> | null>(null)
  const dangVt = dsVt ?? new Set(quyenVt(vt))

  const nhanVien = (nd.ds ?? []).filter((x) => x.VaiTro !== 'Admin' && x.TrangThai !== 'Inactive').sort((a, b) => a.HoTen.localeCompare(b.HoTen, 'vi'))
  const [uid, setUid] = useState('')
  const nv = nhanVien.find((x) => x.id === uid)
  const [dsNv, setDsNv] = useState<Set<string> | null>(null)
  const hieuLucNv = nv ? tinhQuyen(nv, mauCua(nv.VaiTro)) : null
  const dangNv = dsNv ?? new Set(hieuLucNv?.ds ?? [])

  async function chay(f: () => Promise<unknown>, t: string) {
    setBan(true); setLoi(null); setTin(null)
    try { await f(); setTin(t); setDsVt(null); setDsNv(null) } catch (e) { setLoi((e as Error).message) }
    setBan(false)
  }
  const luuVt = (moi: string[] | null) => chay(() => suaKemNhatKy('VaiTro', vt, 'set', { Quyen: moi, SuaBoi: auth.currentUser?.uid ?? '', SuaLuc: serverTimestamp() }, {
    hanhDong: 'sua', moTa: moi ? 'Đổi quyền theo vai trò' : 'Quyền vai trò về mặc định', ten: TEN_VAI_TRO[vt] ?? vt,
    thayDoi: thayDoiQuyen(quyenVt(vt), moi ?? MAC_DINH[vt]),
  }), moi ? `Đã lưu quyền cho ${TEN_VAI_TRO[vt]}.` : `${TEN_VAI_TRO[vt]} về quyền mặc định.`)
  const luuNv = (moi: string[] | null) => nv && chay(() => suaKemNhatKy('NguoiDung', nv.id, 'update', { Quyen: moi }, {
    hanhDong: 'sua', moTa: moi ? 'Đặt quyền riêng' : 'Bỏ quyền riêng (theo vai trò)', ten: nv.HoTen,
    thayDoi: thayDoiQuyen([...(hieuLucNv?.ds ?? [])], moi ?? quyenVt(nv.VaiTro as Vt) ?? []),
  }), moi ? `Đã lưu quyền riêng cho ${nv.HoTen}.` : `${nv.HoTen} về quyền theo vai trò.`)

  const soNguoi = (v: string) => nhanVien.filter((x) => x.VaiTro === v)
  const coRieng = (v: string) => soNguoi(v).filter((x) => Array.isArray(x.Quyen)).length

  return (
    <div className="man man-rong">
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {(loi || mau.loi || nd.loi) && <p className="loi">{loi || mau.loi || nd.loi}</p>}
      <section className="the the-rong">
        <h2>Theo vai trò</h2>
        <details className="hd-gon"><summary>ⓘ Quyền hoạt động thế nào?</summary><p className="ghi-chu">Mẫu quyền cho cả vai trò. Người nào có <b>quyền riêng</b> thì theo quyền riêng, không theo mẫu này. Admin luôn đủ quyền. Chỉ Admin mới làm được: Nhân viên, Phân quyền, Nhật ký thay đổi, Tài khoản nhận tiền, Số dư đầu kỳ sổ quỹ.</p></details>
        <div className="dai-chip" role="tablist" aria-label="Vai trò">
          {VAI_TRO_GIAO_DUOC.map((v) => (
            <button key={v} role="tab" aria-selected={vt === v} className={vt === v ? 'chip dang-chon' : 'chip'} onClick={() => { setVt(v); setDsVt(null) }}>{TEN_VAI_TRO[v] ?? v}</button>
          ))}
        </div>
        <p className="ghi-chu">{TEN_VAI_TRO[vt]}: {soNguoi(vt).length} người{coRieng(vt) ? ` (${coRieng(vt)} người có quyền riêng)` : ''} · đang dùng {Array.isArray(mauCua(vt)) ? 'mẫu đã chỉnh' : 'quyền mặc định'}.
          {(vt === 'TaiXe' || vt === 'PhuXe' || vt === 'ThuKho') && ' Việc trên đường (nhận hàng, giao, thu tiền, giảm giá) đi theo chuyến được gán. Cho tăng giá khi giao: Hàng hoá → Thiết lập giá → "Tăng giá khi giao" (không phải Sửa đơn).'}</p>
        {mau.ds && <BangTick tien="vt-" ds={dangVt} dat={setDsVt} khoa={ban} />}
        <div className="hang-nut">
          <button disabled={ban || !dsVt} onClick={() => luuVt(chuanQuyen(dangVt))}>Lưu cho {TEN_VAI_TRO[vt]}</button>
          {dsVt && <button className="nut-vien" disabled={ban} onClick={() => setDsVt(null)}>Bỏ thay đổi</button>}
          {Array.isArray(mauCua(vt)) && !dsVt && <button className="nut-vien" disabled={ban} onClick={() => confirm(`Đưa ${TEN_VAI_TRO[vt]} về quyền mặc định?`) && luuVt(null)}>Về mặc định</button>}
        </div>
      </section>

      <section className="the the-rong">
        <h2>Theo từng người</h2>
        <p className="ghi-chu">Cho một người làm nhiều hơn / ít hơn những người cùng vai trò. Bỏ quyền riêng thì người đó quay về theo vai trò.</p>
        <label>Nhân viên
          <select value={uid} onChange={(e) => { setUid(e.target.value); setDsNv(null) }}>
            <option value="">— Chọn nhân viên —</option>
            {nhanVien.map((x) => <option key={x.id} value={x.id}>{x.HoTen} · {TEN_VAI_TRO[x.VaiTro] ?? x.VaiTro}{Array.isArray(x.Quyen) ? ' · quyền riêng' : ''}</option>)}
          </select>
        </label>
        {nv && (
          <>
            <p className="ghi-chu">{nv.HoTen} đang {Array.isArray(nv.Quyen) ? <b>dùng quyền riêng</b> : <>theo vai trò <b>{TEN_VAI_TRO[nv.VaiTro]}</b></>}. Tick khác đi rồi lưu = đặt quyền riêng.</p>
            <BangTick tien="nv-" ds={dangNv} dat={setDsNv} khoa={ban} />
            <div className="hang-nut">
              <button disabled={ban || !dsNv} onClick={() => luuNv(chuanQuyen(dangNv))}>Lưu quyền riêng</button>
              {dsNv && <button className="nut-vien" disabled={ban} onClick={() => setDsNv(null)}>Bỏ thay đổi</button>}
              {Array.isArray(nv.Quyen) && !dsNv && <button className="nut-vien" disabled={ban} onClick={() => luuNv(null)}>Bỏ quyền riêng</button>}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
