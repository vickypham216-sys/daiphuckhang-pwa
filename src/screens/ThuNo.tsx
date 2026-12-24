// Form thu nợ khách — dùng ở 2 nơi:
//  - Tài xế trên chuyến: ghi PhieuThu bằng writeBatch (được khi MẤT SÓNG), máy
//    chủ áp vào công nợ lúc chốt chuyến; tiền mặt cộng vào số phải nộp.
//  - Kế toán / Admin ở văn phòng: gọi máy chủ (thuNoVanPhong), áp ngay.
//  - Hồ sơ khách, tab Nợ cần thu (23/12/2026): như văn phòng.
// TICK hoá đơn cần thu → số tiền tự cộng; gõ số tiền thì chia vào đơn đã tick, cũ trước;
// sửa từng dòng để thu một phần → lưu PhanBo (nợ máy chủ là tổng; số ngày nợ đọc PhanBo).
import { useMemo, useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useQuyen } from '../lib/quyen'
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
  // Hoá đơn còn nợ, cũ trước (gồm nợ đầu kỳ, id ''). Chuyến chưa chốt thì nợ chưa vào sổ → chưa thu được.
  const tatCaNo = useMemo(() => (khId && pb ? pb.hoaDon.filter((h) => h.conNo > 0) : []), [khId, pb])
  const conNo = useMemo(() => tatCaNo.filter((h) => !h.choChot), [tatCaNo])

  /** Số tiền người thu tự gõ ('' = đang xoá để gõ lại); null = chạy theo tổng các hoá đơn đã tick. */
  const [tongGo, setTongGo] = useState<string | null>(null)
  const [cach, setCach] = useState<'tm' | 'ck' | 'hai' | null>(null)
  /** Phần tiền mặt khi trả cả hai cách; còn lại là chuyển khoản. */
  const [tmGo, setTmGo] = useState('')
  const [traVo, setTraVo] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  /** Ngày khách trả (văn phòng); null = hôm nay, kể cả khi form mở qua nửa đêm. Tài xế: theo ngày chuyến. */
  const [ngayGo, setNgayGo] = useState<string | null>(null)
  const homNay = ngayVN(), ngay = ngayGo ?? homNay
  const { co } = useQuyen()
  const dauKy = useNgheMot<{ TuNgay?: string }>(() => (!c && (co('ketoan') || co('kiemquy')) ? doc(db, 'SoQuy', 'DauKy') : null), [!c])
  /** Hoá đơn đã tick; null = chưa chọn → tự điền cũ trước theo số tiền gõ. */
  const [chon, setChon] = useState<Set<string> | null>(null)
  /** Số tiền gõ tay từng dòng (trả một phần); null = tự chia vào các dòng đã tick, cũ trước. */
  const [tay, setTay] = useState<Record<string, string> | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const TraVo = voMap(so(traVo))
  const theoTick = conNo.filter((h) => chon?.has(h.id)).reduce((t, h) => t + (tay ? so(tay[h.id]) : h.conNo), 0)
  const tongThu = tongGo === null ? theoTick : so(tongGo)
  const chia = tuPhanBo(tongThu, chon ? conNo.filter((h) => chon.has(h.id)) : conNo)
  const dongTien = (id: string) => (tay ? so(tay[id]) : chia[id] ?? 0)
  const daTick = (id: string) => (chon ? chon.has(id) : dongTien(id) > 0)
  const soTick = conNo.filter((h) => daTick(h.id)).length
  const chuaPhanBo = tongThu - conNo.reduce((t, h) => t + dongTien(h.id), 0)
  const tmHai = Math.min(so(tmGo), tongThu)
  const TienMat = cach === 'ck' ? 0 : cach === 'hai' ? tmHai : tongThu
  const p = { TienMat, ChuyenKhoan: tongThu - TienMat, TraVo, HoanCocVo: {}, TienHoanCoc: 0 }
  const donSau = c ? [] : conNo.filter((h) => dongTien(h.id) > 0 && h.ngay && h.ngay > ngay)
  const noiDung = noiDungChuyenKhoan(String(kh?.Ten ?? ''), 'NO')

  /** Các dòng đang tick (kể cả do tự điền) — làm gốc cho lần bấm tiếp. */
  const boTrong = () => tongGo === '' && setTongGo(null)
  const dangTick = () => new Set(conNo.filter((h) => daTick(h.id)).map((h) => h.id))
  function tick(id: string, bat: boolean, conLai: number) {
    const m = dangTick()
    if (bat) m.add(id)
    else m.delete(id)
    setLoi(null); setChon(m); boTrong()
    if (tay) setTay({ ...tay, [id]: bat ? String(conLai) : '' })
  }
  function suaDong(id: string, v: string) {
    const m = dangTick()
    if (so(v) > 0) m.add(id)
    else m.delete(id)
    setLoi(null); setChon(m); boTrong()
    setTay({ ...Object.fromEntries(conNo.map((h) => [h.id, String(dongTien(h.id) || '')])), [id]: v })
  }
  function goTong(v: string) {
    setLoi(null); setTongGo(v); setTay(null) // xoá trắng để gõ lại: giữ nguyên các đơn đã tick
    if (chon?.size === 0) setChon(null)
  }

  async function luu(coIn = false) {
    setLoi(null)
    if (!khId || !kh) return setLoi('Chưa chọn khách.')
    if (no === undefined) return setLoi('Đang tải công nợ…')
    if (!c && !ngay) return setLoi('Chưa chọn ngày thanh toán.')
    if (!c && ngay > homNay) return setLoi('Ngày thanh toán không được sau hôm nay.')
    const l = kiemTraPhieuThu(p, no, {})
    if (l) return setLoi(l)
    for (const h of conNo) if (dongTien(h.id) > h.conNo) return setLoi(`${h.ma} chỉ còn nợ ${dinhDangSo(h.conNo)}đ.`)
    if (chuaPhanBo < 0) return setLoi(`Tiền phân bổ vào hoá đơn (${dinhDangSo(tongThu - chuaPhanBo)}đ) nhiều hơn tiền thu (${dinhDangSo(tongThu)}đ).`)
    if (tongThu > 0 && !cach) return setLoi('Chưa chọn khách trả Tiền mặt hay Chuyển khoản.')
    if (cach === 'hai' && so(tmGo) > tongThu) return setLoi('Phần tiền mặt nhiều hơn số tiền thu.')
    const la = hoiTienLa(p.TienMat, no?.NoTien) ?? hoiTienLa(p.ChuyenKhoan, no?.NoTien)
    if (la && !confirm(la)) return
    const PhanBo = conNo.filter((h) => dongTien(h.id) > 0).map((h) => ({ HoaDonId: h.id, Ma: h.ma, SoTien: dongTien(h.id) }))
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
      const kq = await goi<{ id: string }>('thuNoVanPhong', { ...p, KhachHangId: khId, GhiChu: ghiChu, PhanBo, Ngay: ngay })
      if (coIn && kq?.id) inRa(kq.id, ngay)
      xong(`Đã thu nợ ${String(kh.Ten)}: ${tom}${ngay !== homNay ? `, ngày ${hienNgay(ngay)}` : ''}.${so(traVo) > 0 ? ` Đã cộng ${so(traVo)} vỏ vào kho.` : ''}`)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  const goiY = tim.trim() ? khach.filter((k) => boDau(`${String(k.Ten)} ${String(k.SoDienThoai ?? '')}`).includes(boDau(tim.trim()))).slice(0, 6) : []
  return (
    <div className="form-giao form-thu-no">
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
          {!pb ? <p className="ghi-chu">Đang tải hoá đơn còn nợ…</p> : tatCaNo.length > 0 && (
            <div className="tn-hd">
              <div className="tn-hd-dau">
                <label className="o-chon"><input type="checkbox" checked={conNo.length > 0 && soTick === conNo.length} disabled={!conNo.length}
                  onChange={(e) => { setLoi(null); setTay(null); boTrong(); setChon(new Set(e.target.checked ? conNo.map((h) => h.id) : [])) }} /> Chọn tất cả ({conNo.length} đơn)</label>
                <span>Còn cần thu <b>{dinhDangSo(conNo.reduce((t, h) => t + h.conNo, 0))}đ</b></span>
              </div>
              {tatCaNo.map((h) => (
                <div key={h.id || 'dk'} className={'tn-hd-dong' + (daTick(h.id) && !h.choChot ? ' da-tick' : '')}>
                  <label className="tn-hd-ten">
                    <input type="checkbox" checked={!h.choChot && daTick(h.id)} disabled={h.choChot} onChange={(e) => tick(h.id, e.target.checked, h.conNo)} />
                    <span><b>{h.ma}</b><small>{h.choChot ? '⏳ chuyến chưa chốt, chưa thu được' : <>{h.ngay ? hienNgay(h.ngay) : 'trước khi dùng app'}{h.daTra ? ` · tổng ${dinhDangSo(h.tong)}, đã trả ${dinhDangSo(h.daTra)}` : ''}</>}</small></span>
                  </label>
                  <span className="so"><small>còn nợ</small>{dinhDangSo(h.conNo)}</span>
                  <input inputMode="numeric" aria-label={`Tiền thu ${h.ma}`} placeholder="0" disabled={h.choChot} value={dongTien(h.id) ? dinhDangSo(dongTien(h.id)) : ''}
                    onChange={(e) => suaDong(h.id, e.target.value.replace(/\D/g, ''))} />
                </div>
              ))}
            </div>
          )}
          <label className="o-tra">Số tiền thu{soTick > 0 && <small className="ghi-chu"> ({soTick} đơn đã chọn)</small>}
            <input inputMode="numeric" aria-label="Số tiền thu" placeholder="Tick đơn ở trên hoặc nhập số tiền" value={tongThu ? dinhDangSo(tongThu) : ''} onChange={(e) => goTong(e.target.value.replace(/\D/g, ''))} />
          </label>
          {tongThu > 0 && conNo.length > 0 && chuaPhanBo !== 0 && (
            <p className={chuaPhanBo < 0 ? 'loi' : 'canh-bao'}>{chuaPhanBo < 0
              ? `Các đơn đã chọn cộng lại nhiều hơn tiền thu ${dinhDangSo(-chuaPhanBo)}đ.`
              : `Dư ${dinhDangSo(chuaPhanBo)}đ so với đơn đã chọn — sẽ trừ vào đơn cũ nhất còn nợ.`}{' '}
              {tongGo !== null && <button type="button" className="nut-chu" onClick={() => setTongGo(null)}>Lấy đúng tổng đơn đã chọn</button>}</p>
          )}
          {tongThu > 0 && (
            <div className="chon-tra tn-cach" role="radiogroup" aria-label="Hình thức thanh toán">
              {([['tm', 'Tiền mặt'], ['ck', 'Chuyển khoản'], ['hai', 'Cả hai']] as const).map(([k, ten]) => (
                <button key={k} type="button" role="radio" aria-checked={cach === k} className={cach === k ? '' : 'nut-vien'} onClick={() => { setLoi(null); setCach(k) }}>{ten}</button>
              ))}
            </div>
          )}
          {tongThu > 0 && cach === 'hai' && (
            <label>Trong đó tiền mặt<input inputMode="numeric" value={tmGo ? dinhDangSo(so(tmGo)) : ''} onChange={(e) => setTmGo(e.target.value.replace(/\D/g, ''))} />
              <small className="ghi-chu">Chuyển khoản: {dinhDangSo(p.ChuyenKhoan) || '0'}đ</small></label>
          )}
          {p.ChuyenKhoan > 0 && c && <MaQR tk={tk} soTien={p.ChuyenKhoan} noiDung={noiDung} />}
          {noVo > 0 && (
            <label>Thu vỏ nợ <small className="ghi-chu">(mọi loại bình)</small>
              <input inputMode="numeric" aria-label="Thu vỏ nợ" placeholder={`tối đa ${noVo}`} value={traVo} onChange={(e) => setTraVo(e.target.value.replace(/\D/g, ''))} />
              {!c && <small className="ghi-chu">Vỏ thu ở văn phòng được cộng ngay vào vỏ rỗng trong kho — nhớ chuyển vỏ xuống kho.</small>}
            </label>
          )}
          {!c && (
            <label>Ngày thanh toán
              <input type="date" value={ngay} max={homNay} onChange={(e) => { setLoi(null); setNgayGo(e.target.value) }} />
              {ngay && ngay !== homNay && <small className="ghi-chu">Ghi vào sổ ngày <b>{hienNgay(ngay)}</b>, không phải hôm nay.</small>}
            </label>
          )}
          {ngay && donSau.length > 0 && <p className="canh-bao">Ngày trả trước ngày của {donSau.map((h) => h.ma).join(', ')} — xem lại ngày.</p>}
          {ngay && dauKy?.TuNgay && ngay < dauKy.TuNgay && <p className="canh-bao">Sổ quỹ bắt đầu từ {hienNgay(dauKy.TuNgay)}: khoản này vẫn trừ nợ khách nhưng không cộng vào quỹ.</p>}
          <label>Ghi chú<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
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
