// Form thu nợ khách — dùng ở 2 nơi:
//  - Tài xế trên chuyến: ghi PhieuThu bằng writeBatch (được khi MẤT SÓNG), máy
//    chủ áp vào công nợ lúc chốt chuyến; tiền mặt cộng vào số phải nộp.
//  - Kế toán / Admin ở văn phòng: gọi máy chủ (thuNoVanPhong), áp ngay.
import { useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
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

  const [tm, setTm] = useState('')
  const [ck, setCk] = useState('')
  const [traVo, setTraVo] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const TraVo = voMap(so(traVo))
  const p = { TienMat: so(tm), ChuyenKhoan: so(ck), TraVo, HoanCocVo: {}, TienHoanCoc: 0 }
  const noiDung = noiDungChuyenKhoan(String(kh?.Ten ?? ''), 'NO')

  async function luu() {
    setLoi(null)
    if (!khId || !kh) return setLoi('Chưa chọn khách.')
    if (no === undefined) return setLoi('Đang tải công nợ…')
    const l = kiemTraPhieuThu(p, no, {})
    if (l) return setLoi(l)
    const tom = [p.TienMat + p.ChuyenKhoan > 0 && `${dinhDangSo(p.TienMat + p.ChuyenKhoan)}đ`,
      ...Object.values(TraVo).map((n) => `${n} vỏ`)].filter(Boolean).join(', ')
    if (c) {
      const b = writeBatch(db)
      b.set(doc(collection(db, 'PhieuThu')), {
        ...p, KhachHangId: khId, TenKhach: String(kh.Ten), Nguon: 'TaiXe',
        ChuyenId: c.id, Ngay: c.Ngay, BienSo: c.BienSo, SoChuyen: c.SoChuyen,
        CK: p.ChuyenKhoan > 0 ? { TrangThai: 'ChoXacNhan', NoiDung: noiDung } : null,
        DaGhiSo: false, GhiChu: ghiChu.trim() || null,
        TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp(), GioMay: Date.now(),
      })
      b.commit().catch((e) => alert(`Phiếu thu nợ ${String(kh.Ten)} KHÔNG lưu được: ${(e as Error).message}. Báo kế toán.`))
      return xong(`Đã ghi thu nợ ${String(kh.Ten)}: ${tom}.`)
    }
    setBan(true)
    try {
      await goi('thuNoVanPhong', { ...p, KhachHangId: khId, GhiChu: ghiChu })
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
          <div className="bang-chia">
            <label>Tiền mặt<input inputMode="numeric" value={tm ? dinhDangSo(so(tm)) : ''} onChange={(e) => setTm(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Chuyển khoản<input inputMode="numeric" value={ck ? dinhDangSo(so(ck)) : ''} onChange={(e) => setCk(e.target.value.replace(/\D/g, ''))} /></label>
          </div>
          {p.ChuyenKhoan > 0 && c && <MaQR tk={tk} soTien={p.ChuyenKhoan} noiDung={noiDung} />}
          {noVo > 0 && (
            <label>Thu vỏ nợ <small className="ghi-chu">(mọi loại bình)</small>
              <input inputMode="numeric" aria-label="Thu vỏ nợ" placeholder={`tối đa ${noVo}`} value={traVo} onChange={(e) => setTraVo(e.target.value.replace(/\D/g, ''))} />
              {!c && <small className="ghi-chu">Vỏ thu ở văn phòng được cộng ngay vào vỏ rỗng trong kho — nhớ chuyển vỏ xuống kho.</small>}
            </label>
          )}
          <label>Ghi chú<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
        </>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban || !khId}>{ban ? 'Đang lưu…' : 'Lưu phiếu thu'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
      </div>
    </div>
  )
}
