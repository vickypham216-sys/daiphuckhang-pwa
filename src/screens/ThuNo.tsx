// Form thu nợ khách — dùng ở 2 nơi:
//  - Tài xế trên chuyến: ghi PhieuThu bằng writeBatch (được khi MẤT SÓNG), máy
//    chủ áp vào công nợ lúc chốt chuyến; tiền mặt cộng vào số phải nộp.
//  - Kế toán / Admin ở văn phòng: gọi máy chủ (thuNoVanPhong), áp ngay.
// Chọn hoá đơn để thu (như KiotViet, 10/12/2026): danh sách hoá đơn còn nợ, điền sẵn
// cũ trước, sửa từng dòng được → lưu PhanBo (chỉ để xem; nợ máy chủ là tổng).
import { useMemo, useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo, hoiTienLa } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { inPhieu, useNoKhach } from '../lib/noKhach'
import { maPhieuThu } from '../lib/soNoKhach'
import { tuPhanBo } from '../lib/phanBoNo'
import { noiDungChuyenKhoan, type TaiKhoanNhan } from '../lib/vietQR'
import type { Chuyen } from '../lib/dieuPhoi'
import MaQR from '../components/MaQR'
import { boDau, type BanGhi } from './DanhMuc'
import { kiemTraPhieuThu, type CongNo } from '../../functions/src/thuNoLogic'
import { tongVo, voMap } from '../../functions/src/vo'

const so = (s: string | undefined) => {
  const n = docSo(s ?? '')
  return n === null || Number.isNaN(n) ? 0 : n
}

interface Props {
  /** Có = tài xế thu trên chuyến; không = văn phòng. */
  c?: CoId<Chuyen>
  uid: string
  tenToi: string
  khach: CoId<BanGhi>[]
  sanPham: CoId<BanGhi>[]
  /** Chọn sẵn khách (bấm từ dòng công nợ / dòng giao). */
  khachId?: string
  tk?: TaiKhoanNhan | null
  xong: (tin: string) => void
  huy: () => void
}

export default function FormThuNo({ c, uid, tenToi, khach, khachId, tk, xong, huy }: Props) {
  const [khId, setKhId] = useState<string | null>(khachId ?? null)
  const [tim, setTim] = useState('')
  const no = useNgheMot<CongNo & { TenKhach: string }>(() => (khId ? doc(db, 'CongNoKhach', khId) : null), [khId])
  const kh = khach.find((k) => k.id === khId)
  // Vỏ chung, không cọc (vo.ts): khách trả MỘT số vỏ.
  const noVo = Math.max(0, tongVo(no?.NoVo))
  const { pb } = useNoKhach(khId ?? '-')
  // Hoá đơn còn nợ, cũ trước (gồm nợ đầu kỳ, id '').
  const conNo = useMemo(() => (khId && pb ? pb.hoaDon.filter((h) => h.conNo > 0) : []), [khId, pb])

  const [tm, setTm] = useState('')
  const [ck, setCk] = useState('')
  const [traVo, setTraVo] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [phanBoHD, setPhanBoHD] = useState(true)
  /** Số người thu gõ từng dòng; null = tự điền cũ trước theo tổng tiền thu. */
  const [tay, setTay] = useState<Record<string, string> | null>(null)
  /** Gõ từ các dòng (chưa gõ tổng) → tổng tiền mặt chạy theo tổng các dòng. */
  const [theoDong, setTheoDong] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const TraVo = voMap(so(traVo))
  const p = { TienMat: so(tm), ChuyenKhoan: so(ck), TraVo, HoanCocVo: {}, TienHoanCoc: 0 }
  const noiDung = noiDungChuyenKhoan(String(kh?.Ten ?? ''), 'NO')
  const tongThu = p.TienMat + p.ChuyenKhoan
  const tuDien = tuPhanBo(tongThu, conNo)
  const dongTien = (id: string) => (tay ? so(tay[id]) : tuDien[id] ?? 0)
  const daPhanBo = phanBoHD ? conNo.reduce((t, h) => t + dongTien(h.id), 0) : 0
  const chuaPhanBo = tongThu - daPhanBo
  function suaDong(id: string, v: string) {
    const moi = { ...(tay ?? Object.fromEntries(conNo.map((h) => [h.id, String(tuDien[h.id] ?? '')]))), [id]: v }
    setTay(moi)
    if (theoDong || (!tm && !ck)) {
      setTheoDong(true)
      setTm(String(conNo.reduce((t, h) => t + so(moi[h.id]), 0) || ''))
    }
  }

  async function luu(coIn = false) {
    setLoi(null)
    if (!khId || !kh) return setLoi('Chưa chọn khách.')
    if (no === undefined) return setLoi('Đang tải công nợ…')
    const l = kiemTraPhieuThu(p, no, {})
    if (l) return setLoi(l)
    for (const h of conNo) if (phanBoHD && dongTien(h.id) > h.conNo) return setLoi(`${h.ma} chỉ còn nợ ${dinhDangSo(h.conNo)}đ.`)
    if (chuaPhanBo < 0) return setLoi(`Tiền phân bổ vào hoá đơn (${dinhDangSo(daPhanBo)}đ) nhiều hơn tiền thu (${dinhDangSo(tongThu)}đ).`)
    const la = hoiTienLa(p.TienMat, no?.NoTien) ?? hoiTienLa(p.ChuyenKhoan, no?.NoTien)
    if (la && !confirm(la)) return
    const PhanBo = phanBoHD ? conNo.filter((h) => dongTien(h.id) > 0).map((h) => ({ HoaDonId: h.id, Ma: h.ma, SoTien: dongTien(h.id) })) : []
    const inRa = (id: string, ngay: string) => inPhieu({
      key: id, ma: maPhieuThu(id), loai: 'thu', nguon: 'thuno', ngay, thuTu: 0, tm: p.TienMat, ck: p.ChuyenKhoan,
      lyDo: 'Thu nợ', vao: [...PhanBo.map((x) => ({ ma: x.Ma, soTien: x.SoTien })), ...(chuaPhanBo > 0 ? [{ ma: 'Chưa phân bổ (trừ hoá đơn cũ nhất)', soTien: chuaPhanBo }] : [])],
      nguoi: tenToi, ghiChu: ghiChu.trim(), choChot: !!c,
    }, kh)
    const tom = [p.TienMat + p.ChuyenKhoan > 0 && `${dinhDangSo(p.TienMat + p.ChuyenKhoan)}đ`,
      ...Object.values(TraVo).map((n) => `${n} vỏ`)].filter(Boolean).join(', ')
    if (c) {
      const b = writeBatch(db)
      const ref = doc(collection(db, 'PhieuThu'))
      b.set(ref, {
        ...p, KhachHangId: khId, TenKhach: String(kh.Ten), Nguon: 'TaiXe',
        ChuyenId: c.id, Ngay: c.Ngay, BienSo: c.BienSo, SoChuyen: c.SoChuyen,
        CK: p.ChuyenKhoan > 0 ? { TrangThai: 'ChoXacNhan', NoiDung: noiDung } : null,
        DaGhiSo: false, GhiChu: ghiChu.trim() || null, PhanBo: PhanBo.length ? PhanBo : null,
        TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp(), GioMay: Date.now(),
      })
      b.commit().catch((e) => alert(`Phiếu thu nợ ${String(kh.Ten)} KHÔNG lưu được: ${(e as Error).message}. Báo kế toán.`))
      if (coIn) inRa(ref.id, c.Ngay)
      return xong(`Đã ghi thu nợ ${String(kh.Ten)}: ${tom}.`)
    }
    setBan(true)
    try {
      const kq = await goi<{ id: string }>('thuNoVanPhong', { ...p, KhachHangId: khId, GhiChu: ghiChu, PhanBo })
      if (coIn && kq?.id) inRa(kq.id, ngayVN())
      xong(`Đã thu nợ ${String(kh.Ten)}: ${tom}.${so(traVo) > 0 ? ` Đã cộng ${so(traVo)} vỏ vào kho.` : ''}`)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  const goiY = tim.trim() ? khach.filter((k) => boDau(`${String(k.Ten)} ${String(k.SoDienThoai ?? '')}`).includes(boDau(tim.trim()))).slice(0, 6) : []
  return (
    <div className="form-giao">
      <h3>Thu nợ{kh ? `: ${String(kh.Ten)}` : ''}</h3>
      {!khId && (
        <div className="chon-khach">
          <label>Khách<input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tên / số điện thoại" /></label>
          {goiY.length > 0 && (
            <ul className="ds-goi-y">
              {goiY.map((k) => <li key={k.id}><button type="button" onClick={() => setKhId(k.id)}><strong>{String(k.Ten)}</strong><small>{String(k.DiaChi ?? '')}</small></button></li>)}
            </ul>
          )}
        </div>
      )}
      {khId && no === undefined && <p>Đang tải công nợ…</p>}
      {khId && no !== undefined && (
        <>
          <p className={no && no.NoTien > 0 ? 'canh-bao' : 'ghi-chu'}>
            Đang nợ: <strong>{dinhDangSo(Math.max(0, no?.NoTien ?? 0))}đ</strong>
            {noVo > 0 && ` · ${dinhDangSo(noVo)} vỏ`}
            {c && <><br /><small>(số trên máy chủ, chưa tính giao/thu trong chuyến đang chạy)</small></>}
          </p>
          <div className="bang-chia bang-chia-hai">
            <label>Tiền mặt<input inputMode="numeric" value={tm ? dinhDangSo(so(tm)) : ''} onChange={(e) => { setTheoDong(false); setTm(e.target.value.replace(/\D/g, '')) }} /></label>
            <label>Chuyển khoản<input inputMode="numeric" value={ck ? dinhDangSo(so(ck)) : ''} onChange={(e) => { setTheoDong(false); setCk(e.target.value.replace(/\D/g, '')) }} /></label>
          </div>
          {p.ChuyenKhoan > 0 && c && <MaQR tk={tk} soTien={p.ChuyenKhoan} noiDung={noiDung} />}
          {noVo > 0 && (
            <label>Thu vỏ nợ <small className="ghi-chu">(mọi loại bình)</small>
              <input inputMode="numeric" aria-label="Thu vỏ nợ" placeholder={`tối đa ${noVo}`} value={traVo} onChange={(e) => setTraVo(e.target.value.replace(/\D/g, ''))} />
              {!c && <small className="ghi-chu">Vỏ thu ở văn phòng được cộng ngay vào vỏ rỗng trong kho — nhớ chuyển vỏ xuống kho.</small>}
            </label>
          )}
          <label>Ghi chú<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
          {!pb ? <p className="ghi-chu">Đang tải hoá đơn còn nợ…</p> : conNo.length > 0 && (
            <div className="tn-hd">
              <div className="tn-hd-dau">
                <label className="o-chon"><input type="checkbox" checked={phanBoHD} onChange={(e) => setPhanBoHD(e.target.checked)} /> Phân bổ vào hoá đơn</label>
                {phanBoHD && tay && <button type="button" className="nut-chu" onClick={() => { setTay(null); setTheoDong(false) }}>Tự điền (cũ trước)</button>}
              </div>
              {phanBoHD && (
                <>
                  <div className="tn-hd-dong tn-hd-tieu"><span>Hoá đơn còn nợ ({conNo.length})</span><span className="so">Còn cần thu<br /><b>{dinhDangSo(conNo.reduce((t, h) => t + h.conNo, 0))}</b></span><span>Tiền thu</span></div>
                  {conNo.map((h) => (
                    <div key={h.id || 'dk'} className="tn-hd-dong">
                      <span><b>{h.ma}</b>{h.choChot && ' ⏳'}<small>{h.ngay ? hienNgay(h.ngay) : 'trước khi dùng app'} · giá trị {dinhDangSo(h.tong)}{h.daTra ? ` · đã thu ${dinhDangSo(h.daTra)}` : ''}</small></span>
                      <span className="so">{dinhDangSo(h.conNo)}</span>
                      <span className="tn-hd-o">
                        <input inputMode="numeric" aria-label={`Tiền thu ${h.ma}`} placeholder="0" value={dongTien(h.id) ? dinhDangSo(dongTien(h.id)) : ''}
                          onChange={(e) => suaDong(h.id, e.target.value.replace(/\D/g, ''))} />
                        <button type="button" className="nut-chu" title="Thu đủ hoá đơn này" onClick={() => suaDong(h.id, String(h.conNo))}>Đủ</button>
                      </span>
                    </div>
                  ))}
                  <p className={chuaPhanBo < 0 ? 'loi' : 'ghi-chu'}>Tiền chưa phân bổ: <b>{dinhDangSo(chuaPhanBo)}đ</b>{chuaPhanBo > 0 ? ' — sẽ trừ vào hoá đơn cũ nhất.' : ''}</p>
                </>
              )}
            </div>
          )}
        </>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut nut-chinh-to">
        <button onClick={() => luu()} disabled={ban || !khId}>{ban ? 'Đang lưu…' : 'Lưu phiếu thu'}</button>
        <button className="nut-vien" onClick={() => luu(true)} disabled={ban || !khId}>Lưu &amp; In</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
      </div>
    </div>
  )
}
