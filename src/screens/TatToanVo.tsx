// Màn TẤT TOÁN VỎ — khách nghỉ mua, đóng sổ vỏ với họ. Logic + lý do:
// functions/src/tatToanVoLogic.ts. Số hiện ở đây chỉ là XEM TRƯỚC — máy chủ
// tính lại từ sổ thật trong transaction.
import { useMemo, useState } from 'react'
import { collection, limit, orderBy, query, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay } from '../lib/donHang'
import { tongVo } from '../../functions/src/vo'
import { boDau } from '../../functions/src/nhatKyLogic'
import { tinhTatToan, type XuLyVoMat } from '../../functions/src/tatToanVoLogic'

interface CN { TenKhach?: string; NoTien?: number; NoVo?: Record<string, number>; TienCoc?: number }
interface Phieu {
  Ngay: string; TenKhach: string; NoVoTruoc: number; VoTra: number; VoMat: number; XuLy: XuLyVoMat; DonGiaDen: number; TienDen: number
  NgungKhach: boolean; GhiChu: string | null; TenNguoiTao: string; TaoLuc: Timestamp | null
}

export default function TatToanVo() {
  const cn = useNghe<CN>(() => collection(db, 'CongNoKhach'), [])
  const kh = useNghe<{ Ten: string; SoDienThoai?: string; DiaChi?: string; TrangThai?: string }>(() => collection(db, 'KhachHang'), [])
  const ls = useNghe<Phieu>(() => query(collection(db, 'PhieuTatToanVo'), orderBy('TaoLuc', 'desc'), limit(50)), [])
  const [tim, setTim] = useState('')
  const [chon, setChon] = useState<string | null>(null)
  const [voTra, setVoTra] = useState('')
  const [xuLy, setXuLy] = useState<XuLyVoMat>('Den')
  const [gia, setGia] = useState('')
  const [ngung, setNgung] = useState(true)
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const khMap = useMemo(() => new Map((kh.ds ?? []).map((k) => [k.id, k])), [kh.ds])
  const dangNo = (cn.ds ?? []).filter((c) => tongVo(c.NoVo) > 0)
    .map((c) => ({ ...c, noVo: tongVo(c.NoVo), ten: khMap.get(c.id)?.Ten ?? c.TenKhach ?? c.id, k: khMap.get(c.id) }))
    .sort((a, b) => b.noVo - a.noVo)
  const q = boDau(tim.trim())
  const hien = dangNo.filter((c) => !q || boDau(`${c.ten} ${c.k?.SoDienThoai ?? ''} ${c.k?.DiaChi ?? ''}`).includes(q))
  const c = dangNo.find((x) => x.id === chon)

  const y = { KhachHangId: chon ?? '', VoTra: docSo(voTra) ?? 0, XuLy: xuLy, DonGiaDen: xuLy === 'Den' ? docSo(gia) ?? 0 : 0, NgungKhach: ngung, GhiChu: ghiChu.trim() }
  const xem = c ? tinhTatToan(c.noVo, y) : null
  // Vỏ mất tính riêng — không phụ thuộc xem trước (xem trước báo lỗi khi chưa có giá đền).
  const voMat = c && y.VoTra >= 0 && y.VoTra <= c.noVo ? c.noVo - y.VoTra : 0

  function mo(id: string) {
    const x = dangNo.find((d) => d.id === id)
    setChon(id); setVoTra(x ? String(x.noVo) : ''); setXuLy('Den'); setGia(''); setNgung(true); setGhiChu(''); setLoi(null); setTin(null)
  }
  async function luu() {
    if (!c || !xem) return
    if (typeof xem === 'string') return setLoi(xem)
    const cau = [`Tất toán vỏ ${c.ten}: trả ${xem.VoTra} vỏ, mất ${xem.VoMat} vỏ`,
      xem.VoMat > 0 ? (xuLy === 'Den' ? `→ cộng ${dinhDangSo(xem.TienDen)}đ vào nợ tiền` : '→ xoá nợ, không đền') : '',
      ngung ? '· ngưng khách' : ''].filter(Boolean).join(' ')
    if (!confirm(cau + '?')) return
    setBan(true); setLoi(null)
    try {
      await goi('tatToanVo', y)
      setTin(`Đã tất toán vỏ ${c.ten}.${xem.VoTra ? ` Kho vỏ rỗng +${xem.VoTra}.` : ''}${xem.TienDen ? ` Nợ tiền +${dinhDangSo(xem.TienDen)}đ — thu ở Công nợ.` : ''}`)
      setChon(null)
    } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }

  return (
    <div className="man man-rong">
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      <section className="the the-rong">
        <h2>Tất toán vỏ</h2>
        <details className="hd-gon"><summary>ⓘ Khi nào dùng tất toán vỏ?</summary><p className="ghi-chu">Khách <b>nghỉ hẳn</b> mà còn nợ vỏ: ghi số vỏ khách trả lại (vào kho), phần còn lại là vỏ mất — chọn <b>đền</b> (cộng vào nợ tiền, thu như nợ thường) hoặc <b>xoá nợ</b> (ghi lý do). Khách còn mua đều thì không cần: nợ vỏ tự trừ ở lần giao sau.</p></details>
        {(cn.loi || kh.loi) && <p className="loi">{cn.loi || kh.loi}</p>}
        <label>Tìm khách đang nợ vỏ<input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="tên, SĐT, địa chỉ" /></label>
        {!cn.ds ? <p>Đang tải…</p> : hien.length === 0 ? <p className="ghi-chu">{dangNo.length ? 'Không thấy khách khớp.' : 'Không khách nào đang nợ vỏ.'}</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th style={{ textAlign: 'left' }}>Khách</th><th>Nợ vỏ</th><th>Nợ tiền</th></tr></thead>
            <tbody>
              {hien.slice(0, 100).map((x) => [
                <tr key={x.id} className={'bam-duoc' + (chon === x.id ? ' dang-mo' : '')} onClick={() => (chon === x.id ? setChon(null) : mo(x.id))}>
                  <td style={{ textAlign: 'left' }}><strong>{x.ten}</strong>{x.k?.TrangThai === 'Inactive' && <small className="ghi-chu"> · đã ngưng</small>}
                    {x.k?.DiaChi && <small className="ghi-chu">{x.k.DiaChi}</small>}</td>
                  <td><strong>{dinhDangSo(x.noVo)}</strong></td>
                  <td>{dinhDangSo(x.NoTien ?? 0)}</td>
                </tr>,
                chon === x.id && c && (
                  <tr key={x.id + '-mo'} className="dong-mo-rong"><td colSpan={3}>
                    <div className="form-dm tt-form">
                      {(c.TienCoc ?? 0) > 0 && <p className="canh-bao">⚠ Khách còn tiền cọc vỏ cũ {dinhDangSo(c.TienCoc!)}đ — app không hoàn cọc, xử lý tay rồi ghi chú.</p>}
                      <label>Vỏ khách trả lại (đang nợ {dinhDangSo(c.noVo)})
                        <input inputMode="numeric" aria-label="Vỏ khách trả lại" value={voTra} onChange={(e) => setVoTra(e.target.value)} /></label>
                      {voMat > 0 && (
                        <fieldset className="tt-xuly">
                          <legend>{dinhDangSo(voMat)} vỏ mất — xử lý thế nào?</legend>
                          <label className="o-tick"><input type="radio" name="xl" checked={xuLy === 'Den'} onChange={() => setXuLy('Den')} /> Khách đền tiền</label>
                          {xuLy === 'Den' && <label>Đơn giá đền mỗi vỏ (đ)<input inputMode="numeric" aria-label="Đơn giá đền mỗi vỏ" value={gia} onChange={(e) => setGia(e.target.value)} placeholder="vd 50.000" /></label>}
                          <label className="o-tick"><input type="radio" name="xl" checked={xuLy === 'XoaNo'} onChange={() => setXuLy('XoaNo')} /> Xoá nợ, không đền</label>
                        </fieldset>
                      )}
                      <label className="o-tick"><input type="checkbox" checked={ngung} onChange={(e) => setNgung(e.target.checked)} /> Ngưng khách này (không lên đơn được nữa)</label>
                      <label>Ghi chú{xuLy === 'XoaNo' && voMat > 0 ? ' (bắt buộc — lý do xoá nợ)' : ''}
                        <input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} placeholder="vd: khách chuyển nhà" /></label>
                      {xem && typeof xem !== 'string' && (
                        <p className="ghi-chu tt-xem">Sau tất toán: nợ vỏ <b>0</b> · kho vỏ rỗng <b>+{dinhDangSo(xem.VoTra)}</b>
                          {xem.VoMat > 0 && <> · vỏ mất <b>{dinhDangSo(xem.VoMat)}</b></>}
                          {xem.TienDen > 0 && <> · nợ tiền {dinhDangSo(c.NoTien ?? 0)} → <b>{dinhDangSo((c.NoTien ?? 0) + xem.TienDen)}đ</b></>}</p>
                      )}
                      {(loi || typeof xem === 'string') && <p className="loi" role="alert">{loi ?? (xem as string)}</p>}
                      <div className="hang-nut">
                        <button disabled={ban || typeof xem === 'string'} onClick={luu}>{ban ? 'Đang ghi…' : 'Tất toán'}</button>
                        <button className="nut-vien" disabled={ban} onClick={() => setChon(null)}>Huỷ</button>
                      </div>
                    </div>
                  </td></tr>
                ),
              ])}
            </tbody>
          </table>
        )}
      </section>
      <section className="the the-rong">
        <h2>Đã tất toán gần đây</h2>
        {ls.loi && <p className="loi">{ls.loi}</p>}
        {ls.ds && ls.ds.length === 0 && <p className="ghi-chu">Chưa có phiếu nào.</p>}
        <ul className="cn-ls">
          {(ls.ds ?? []).map((p) => (
            <li key={p.id}><span>{hienNgay(p.Ngay)}</span> <b>{p.TenKhach}</b>: nợ {p.NoVoTruoc} vỏ → trả {p.VoTra}, mất {p.VoMat}
              {p.VoMat > 0 && (p.XuLy === 'Den' ? ` · đền ${dinhDangSo(p.TienDen)}đ (${dinhDangSo(p.DonGiaDen)}đ/vỏ)` : ' · xoá nợ')}
              {p.NgungKhach && ' · ngưng khách'}{p.GhiChu && ` · ${p.GhiChu}`} <span>— {p.TenNguoiTao}</span></li>
          ))}
        </ul>
      </section>
    </div>
  )
}
