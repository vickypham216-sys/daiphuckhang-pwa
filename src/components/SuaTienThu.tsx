// Sửa tiền đã thu gõ sai (23/12/2026, Vicky). Quy tắc ở functions/src/suaThuLogic.ts,
// máy chủ suaTienThu tính lại. Dùng ở Khách hàng → phiếu thu và ở Hoá đơn.
import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNgheMot } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo, docSo, hoiTienLa } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { tinhSuaThu, type NopTien, type PhanBoThu } from '../../functions/src/suaThuLogic'

interface Phieu {
  Ngay?: string; KhachHangId?: string | null; ChuyenId?: string | null; Nguon?: string; DaGhiSo?: boolean
  TT?: { TienMat: number; ChuyenKhoan: number; GhiNo: number }; TienMat?: number; ChuyenKhoan?: number
  CK?: { TrangThai: string } | null; PhanBo?: PhanBoThu[] | null
}

export default function SuaTienThu({ loai, id, dong }: { loai: 'PhieuGiao' | 'PhieuThu'; id: string; dong: (tin: string) => void }) {
  const { co } = useQuyen()
  const p = useNgheMot<Phieu>(() => doc(db, loai, id), [loai, id])
  const khId = p?.KhachHangId ?? null, chId = p?.ChuyenId ?? null
  const cn = useNgheMot<{ NoTien?: number }>(() => (khId ? doc(db, 'CongNoKhach', khId) : null), [khId])
  const c = useNgheMot<{ TrangThai: string; NopTien?: NopTien }>(() => (chId ? doc(db, 'Chuyen', chId) : null), [chId])
  const [tm, setTm] = useState<string>()
  const [ck, setCk] = useState<string>()
  const [doiSoNhan, setDoiSoNhan] = useState(false)
  const [ngayGo, setNgayGo] = useState<string>()
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  if (p === undefined || (khId && cn === undefined) || (chId && c === undefined)) return <p className="ghi-chu">Đang tải…</p>
  if (!p) return <p className="loi">Phiếu không còn (có thể đã huỷ).</p>
  const cu = { TienMat: p.TT?.TienMat ?? p.TienMat ?? 0, ChuyenKhoan: p.TT?.ChuyenKhoan ?? p.ChuyenKhoan ?? 0 }
  const giao = loai === 'PhieuGiao', vanPhong = !giao && p.Nguon === 'VanPhong'
  const daGhiSo = giao ? c?.TrangThai === 'HoanThanh' : p.DaGhiSo === true
  const so = (s: string | undefined, mac: number) => (s === undefined ? mac : docSo(s) ?? 0)
  const moi = { TienMat: so(tm, cu.TienMat), ChuyenKhoan: so(ck, cu.ChuyenKhoan), DoiSoNhan: doiSoNhan }
  const ngay = ngayGo ?? p.Ngay ?? '', doiNgay = vanPhong && !!ngay && ngay !== p.Ngay
  const nopTien = daGhiSo && !vanPhong && c?.TrangThai === 'HoanThanh' ? c.NopTien ?? null : null
  const doi = moi.TienMat !== cu.TienMat || moi.ChuyenKhoan !== cu.ChuyenKhoan
  const noCu = cn?.NoTien ?? 0
  const kq = tinhSuaThu({
    loai, KhachHangId: khId, ...cu, GhiNo: p.TT?.GhiNo ?? 0, ttCK: p.CK?.TrangThai ?? null, daGhiSo, vanPhong, NoTien: noCu, nopTien, PhanBo: p.PhanBo ?? [],
  }, { ...moi, DoiNgay: doiNgay }, { xacNhanCK: co('thuno'), nhanTien: co('nhantien') })
  const nt = typeof kq === 'object' ? kq.nopTien : null
  const daNop = nopTien?.TrangThai === 'DaNop'
  const noMoi = typeof kq === 'object' ? noCu + kq.NoTienThem : noCu

  async function luu() {
    setLoi(null)
    if (typeof kq === 'string') return setLoi(kq)
    if (doiNgay && ngay > ngayVN()) return setLoi('Ngày thanh toán không được sau hôm nay.')
    if (!lyDo.trim()) return setLoi('Cần ghi lý do sửa.')
    const la = hoiTienLa(moi.TienMat) ?? hoiTienLa(moi.ChuyenKhoan)
    if (la && !confirm(la)) return
    setBan(true)
    try {
      await goi('suaTienThu', { Loai: loai, Id: id, ...moi, DoiSoNhan: doiSoNhan && daNop, CuTienMat: cu.TienMat, CuChuyenKhoan: cu.ChuyenKhoan, LyDo: lyDo, ...(doiNgay ? { Ngay: ngay } : {}) })
      dong([doi && `Đã sửa tiền thu: ${dinhDangSo(cu.TienMat + cu.ChuyenKhoan)} → ${dinhDangSo(moi.TienMat + moi.ChuyenKhoan)}đ.`, doiNgay && `Đã đổi ngày thanh toán: ${hienNgay(p!.Ngay ?? '')} → ${hienNgay(ngay)}.`].filter(Boolean).join(' '))
    } catch (e) { setLoi(loiMayChu(e)); setBan(false) }
  }
  const o = (nhan: string, v: string | undefined, mac: number, dat: (s: string) => void) => (
    <label>{nhan}
      <input inputMode="numeric" value={v === undefined ? dinhDangSo(mac) : v ? dinhDangSo(so(v, 0)) : ''} onChange={(e) => { setLoi(null); dat(e.target.value.replace(/\D/g, '')) }} />
      <small className="ghi-chu">đang ghi {dinhDangSo(mac)}đ</small>
    </label>
  )
  return (
    <div className="form-dm sua-thu">
      <h3>{vanPhong ? 'Sửa phiếu thu' : 'Sửa số tiền đã thu'}</h3>
      <div className="bang-chia bang-chia-hai">
        {o('Tiền mặt', tm, cu.TienMat, setTm)}
        {o('Chuyển khoản', ck, cu.ChuyenKhoan, setCk)}
      </div>
      {vanPhong && <label>Ngày thanh toán<input type="date" value={ngay} max={ngayVN()} onChange={(e) => { setLoi(null); setNgayGo(e.target.value) }} />
        <small className="ghi-chu">đang ghi {hienNgay(p.Ngay ?? '')}{doiNgay && <> → <b>{hienNgay(ngay)}</b></>}</small></label>}
      {doi && (typeof kq === 'string' ? <p className="loi">{kq}</p> : (
        <ul className="sua-thu-kq">
          {giao && <li>Hoá đơn còn ghi nợ: {dinhDangSo(p.TT?.GhiNo)} → <b>{dinhDangSo(kq.GhiNo)}đ</b></li>}
          {khId && (daGhiSo || kq.NoTienThem !== 0) && <li>Khách nợ tổng: {dinhDangSo(noCu)} → <b>{dinhDangSo(noMoi)}đ</b></li>}
          {!daGhiSo && <li>Chuyến chưa chốt: lúc chốt sẽ tính theo số mới.</li>}
          {nt && <li>Tài xế phải nộp cả chuyến: {dinhDangSo(nopTien!.PhaiNop)} → <b>{dinhDangSo(nt.PhaiNop)}đ</b></li>}
          {nt && daNop && <li className={nt.ChenhLech ? 'canh-bao-chu' : ''}>Kế toán đã nhận {dinhDangSo(nt.SoNhan)}đ{Number(nt.DaBu) > 0 && ` (+ nộp bù ${dinhDangSo(Number(nt.DaBu))}đ)`} → {nt.ChenhLech ? <b>{nt.ChenhLech < 0 ? 'thiếu' : 'dư'} {dinhDangSo(Math.abs(nt.ChenhLech))}đ</b> : <b>khớp</b>}</li>}
          {kq.ck === 'cho' && <li>Chuyển khoản {dinhDangSo(moi.ChuyenKhoan)}đ chờ kế toán xác nhận{p.CK?.TrangThai === 'DaXacNhan' ? ' lại' : ''}.</li>}
        </ul>
      ))}
      {doi && typeof kq === 'object' && noMoi < 0 && noMoi < noCu && (
        <p className="canh-bao">Sửa xong khách thành trả dư {dinhDangSo(-noMoi)}đ. Xem lại đã có ai lập phiếu thu bù cho khoản này chưa.</p>
      )}
      {doi && daNop && nopTien && moi.TienMat !== cu.TienMat && co('nhantien') && (
        <label className="o-tick"><input type="checkbox" checked={doiSoNhan} onChange={(e) => setDoiSoNhan(e.target.checked)} />
          <span>Tiền thật kế toán đã nhận đúng theo số mới<small> — sổ quỹ {moi.TienMat > cu.TienMat ? 'cộng' : 'trừ'} {dinhDangSo(Math.abs(moi.TienMat - cu.TienMat))}đ. Đã ghi chênh này ở Kiểm quỹ thì đừng tick.</small></span></label>
      )}
      <label>Lý do sửa *<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} placeholder="Gõ thiếu số 0, nhầm tiền mặt / chuyển khoản, sai ngày…" /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button type="button" onClick={luu} disabled={ban || !(doi || doiNgay) || typeof kq === 'string'}>{ban ? 'Đang lưu…' : vanPhong ? 'Lưu phiếu thu' : 'Lưu số tiền'}</button>
        <button type="button" className="nut-vien" onClick={() => dong('')} disabled={ban}>Thôi</button>
      </div>
    </div>
  )
}
