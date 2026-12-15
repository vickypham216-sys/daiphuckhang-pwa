// Form giao hàng cho MỘT khách — tài xế / phụ xe dùng trên đường.
//
// CHẠY ĐƯỢC KHI MẤT SÓNG: ghi bằng writeBatch (không phải transaction, không
// gọi máy chủ). Firestore lưu tạm trên máy, có mạng thì tự gửi.
// Quy tắc nghiệp vụ: functions/src/giaoLogic.ts (dùng chung với máy chủ).
import { useMemo, useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { dinhDangSo, docSo } from '../lib/so'
import type { DonHang } from '../lib/donHang'
import type { Chuyen } from '../lib/dieuPhoi'
import { noiDungChuyenKhoan, type TaiKhoanNhan } from '../lib/vietQR'
import type { CoId } from '../lib/nghe'
import MaQR from '../components/MaQR'
import { boDau, type BanGhi } from './DanhMuc'
import {
  coGiamGia,
  coGiaoThieu,
  kiemTraPhieuGiao,
  phaiThu,
  tienCoc,
  voThieu,
  type DongGiao,
  type VoGiao,
} from '../../functions/src/giaoLogic'
import { TEN_VO, VO, soCoVo } from '../../functions/src/vo'

const so = (s: string | undefined) => {
  const n = docSo(s ?? '')
  return n === null || Number.isNaN(n) ? 0 : n
}

interface Props {
  c: CoId<Chuyen>
  uid: string
  tenToi: string
  /** Có = giao theo đơn; không = đơn tại chỗ. */
  don?: CoId<DonHang>
  sanPham: CoId<BanGhi>[]
  khach: CoId<BanGhi>[]
  /** Hàng còn trên xe chưa giao, theo sản phẩm — chặn đơn tại chỗ vượt quá. */
  conTrenXe: Record<string, number>
  /** Hàng lên xe tự tính theo đơn (không ai đếm lúc lên xe) → đơn tại chỗ chọn
   *  được mọi sản phẩm, không chặn theo "còn trên xe" (kho đếm lại khi chốt). */
  tuDo?: boolean
  tk: TaiKhoanNhan | null | undefined
  xong: (tin: string) => void
  huy: () => void
}

export default function FormGiao({ c, uid, tenToi, don, sanPham, khach, conTrenXe, tuDo = false, tk, xong, huy }: Props) {
  const taiCho = !don
  const spTheoId = useMemo(() => new Map(sanPham.map((s) => [s.id, s])), [sanPham])

  // ── Khách (đơn tại chỗ) ────────────────────────────────────────────
  const [kh, setKh] = useState<{ id: string | null; Ten: string; DiaChi: string } | null>(null)
  const [tim, setTim] = useState('')
  const goiY = tim.trim()
    ? khach.filter((k) => boDau(`${String(k.Ten)} ${String(k.SoDienThoai ?? '')} ${String(k.DiaChi ?? '')}`).includes(boDau(tim.trim()))).slice(0, 6)
    : []

  // ── Dòng hàng ──────────────────────────────────────────────────────
  const dongGoc: DongGiao[] = don
    ? don.Dong.map((d) => ({ SanPhamId: d.SanPhamId, Ten: d.Ten, DonVi: d.DonVi, CoVo: d.CoVo, SoLuongDon: d.SoLuong, SoLuong: d.SoLuong, GiaDon: d.DonGia, DonGia: d.DonGia }))
    : (tuDo
        ? [...new Set([...Object.keys(conTrenXe).filter((id) => conTrenXe[id] > 0), ...sanPham.filter((x) => x.TrangThai !== 'Inactive').map((x) => x.id)])]
        : Object.keys(conTrenXe).filter((id) => conTrenXe[id] > 0))
        .map((id) => {
          const s = spTheoId.get(id)
          const gia = Number(s?.GiaBan ?? 0)
          return { SanPhamId: id, Ten: String(s?.Ten ?? '?'), DonVi: String(s?.DonVi ?? ''), CoVo: s?.CoVo === true, SoLuongDon: 0, SoLuong: 0, GiaDon: gia, DonGia: gia }
        })
  const [sl, setSl] = useState<Record<string, string>>(() => Object.fromEntries(dongGoc.map((d) => [d.SanPhamId, taiCho ? '' : String(d.SoLuong)])))
  const [gia, setGia] = useState<Record<string, string>>({})
  const [khongGiao, setKhongGiao] = useState(false)
  const [lyDoThieu, setLyDoThieu] = useState('')
  const [khachBaoSai, setKhachBaoSai] = useState(false)
  const [khachNoi, setKhachNoi] = useState('')
  const [lyDoGiam, setLyDoGiam] = useState('')

  const dong: DongGiao[] = dongGoc
    .map((d) => ({ ...d, SoLuong: khongGiao ? 0 : so(sl[d.SanPhamId]), DonGia: gia[d.SanPhamId] !== undefined ? so(gia[d.SanPhamId]) : d.GiaDon }))
    .filter((d) => !taiCho || d.SoLuong > 0)

  // ── Vỏ (chung mọi loại bình, không cọc — vo.ts) ───────────────────
  // Một ô "vỏ rỗng thu về" cho cả lần giao; thiếu → khách nợ vỏ, dư → trừ nợ cũ.
  const [voThuGo, setVoThuGo] = useState<string | undefined>(undefined)
  const giaoCoVo = soCoVo(dong)
  const voThuSo = voThuGo !== undefined ? so(voThuGo) : giaoCoVo
  const coDongVo = dong.some((d) => d.CoVo)
  const vo: VoGiao[] = coDongVo || voThuSo > 0
    ? [{ SanPhamId: VO, Ten: TEN_VO, VoThu: voThuSo, NoVo: voThieu(giaoCoVo, voThuSo), CocVo: 0, GiaCocVo: 0 }]
    : []

  // ── Tiền ───────────────────────────────────────────────────────────
  const can = phaiThu(dong, vo)
  // Vicky 15/12/2026: một ô "Khách thanh toán". Để trống = khách nợ hết; nhập
  // số thì chọn Tiền mặt / Chuyển khoản; phần còn thiếu tự ghi nợ.
  const [traGo, setTraGo] = useState('')
  const [hinhThuc, setHinhThuc] = useState<'tm' | 'ck'>('tm')
  const daTra = Math.max(0, so(traGo))
  const TT = {
    TienMat: hinhThuc === 'tm' ? daTra : 0,
    ChuyenKhoan: hinhThuc === 'ck' ? daTra : 0,
    GhiNo: can - daTra,
  }
  const tenKhach = don?.TenKhach ?? kh?.Ten ?? ''
  const noiDungCK = noiDungChuyenKhoan(tenKhach, (don?.id ?? 'TC').slice(0, 6))

  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  async function luu() {
    setLoi(null)
    if (taiCho && !kh) return setLoi('Chưa chọn khách (hoặc nhập tên khách lẻ).')
    if (taiCho && !tuDo)
      for (const d of dong)
        if (d.SoLuong > (conTrenXe[d.SanPhamId] ?? 0)) return setLoi(`${d.Ten}: trên xe chỉ còn ${conTrenXe[d.SanPhamId] ?? 0}.`)
    const l = kiemTraPhieuGiao({
      Dong: dong, Vo: vo, TT, KhongGiao: khongGiao, taiCho,
      LyDoGiaoThieu: lyDoThieu.trim() || null, LyDoGiamGia: lyDoGiam.trim() || null,
      KhachBaoSai: khachBaoSai, KhachNoiDaDat: khachNoi.trim() || null,
    })
    if (daTra > can) return setLoi(`Khách thanh toán ${dinhDangSo(daTra)}đ — nhiều hơn số phải thu ${dinhDangSo(can)}đ.`)
    if (l) return setLoi(l)
    if (TT.GhiNo > 0 && taiCho && !kh?.id) return setLoi('Khách lẻ không ghi nợ được — chọn khách có trong danh sách.')

    setBan(true)
    const b = writeBatch(db)
    const ref = don ? doc(db, 'PhieuGiao', don.id) : doc(collection(db, 'PhieuGiao'))
    b.set(ref, {
      ChuyenId: c.id, Ngay: c.Ngay, XeId: c.XeId, BienSo: c.BienSo, SoChuyen: c.SoChuyen,
      DonId: don?.id ?? null, TaiCho: taiCho,
      KhachHangId: don?.KhachHangId ?? kh?.id ?? null, TenKhach: tenKhach, DiaChi: don?.DiaChi ?? kh?.DiaChi ?? '',
      Dong: dong, Vo: vo.filter((v) => giaoCoVo > 0 || v.VoThu > 0),
      TT, TienHang: can - tienCoc(vo), TienCoc: tienCoc(vo), PhaiThu: can,
      KhongGiao: khongGiao,
      KhachBaoSai: !taiCho && khachBaoSai, KhachNoiDaDat: !taiCho && khachBaoSai ? khachNoi.trim() : null,
      CoGiamGia: coGiamGia(dong), LyDoGiamGia: coGiamGia(dong) ? lyDoGiam.trim() : null,
      CoGiaoThieu: !taiCho && coGiaoThieu(dong), LyDoGiaoThieu: !taiCho && (coGiaoThieu(dong) || khongGiao) ? lyDoThieu.trim() : null,
      CK: TT.ChuyenKhoan > 0 ? { TrangThai: 'ChoXacNhan', NoiDung: noiDungCK } : null,
      TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp(), GioMay: Date.now(),
    })
    if (don)
      b.update(doc(db, 'DonHang', don.id), {
        TrangThai: khongGiao ? 'KhongGiao' : 'DaGiao', PhieuGiaoId: don.id, SuaLuc: serverTimestamp(), SuaBoi: uid,
      })
    // KHÔNG await: mất sóng thì commit treo tới khi có mạng, nhưng dữ liệu đã
    // nằm trong cache — màn hình cập nhật ngay. Lỗi (luật từ chối) báo sau.
    b.commit().catch((e) => alert(`Phiếu giao ${tenKhach} KHÔNG lưu được lên máy chủ: ${(e as Error).message}. Báo điều phối.`))
    xong(khongGiao ? `Đã ghi: không giao được cho ${tenKhach}.` : `Đã ghi giao ${tenKhach}.`)
  }

  const coVo = coDongVo
  return (
    <div className="form-giao">
      <h3>{taiCho ? 'Đơn tại chỗ' : `Giao: ${don!.TenKhach}`}</h3>
      {!taiCho && <p className="ghi-chu">📍 {don!.DiaChi}</p>}

      {taiCho &&
        (kh ? (
          <div className="khach-da-chon">
            <div><strong>{kh.Ten}</strong><small>{kh.id ? kh.DiaChi : 'Khách lẻ'}</small></div>
            <button type="button" className="nut-vien" onClick={() => setKh(null)}>Đổi</button>
          </div>
        ) : (
          <div className="chon-khach">
            <label>Khách<input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm khách, hoặc gõ tên khách lẻ" /></label>
            {tim.trim() && (
              <ul className="ds-goi-y">
                {goiY.map((k) => (
                  <li key={k.id}><button type="button" onClick={() => setKh({ id: k.id, Ten: String(k.Ten), DiaChi: String(k.DiaChi ?? '') })}>
                    <strong>{String(k.Ten)}</strong><small>{[k.SoDienThoai, k.DiaChi].filter(Boolean).join(' · ')}</small></button></li>
                ))}
                <li><button type="button" onClick={() => setKh({ id: null, Ten: tim.trim(), DiaChi: '' })}>
                  <strong>Khách lẻ: "{tim.trim()}"</strong><small>Không lưu vào danh sách khách, không ghi nợ được</small></button></li>
              </ul>
            )}
          </div>
        ))}

      {!taiCho && (
        <label className="o-tick">
          <input type="checkbox" checked={khongGiao} onChange={(e) => setKhongGiao(e.target.checked)} />
          Không giao được (khách vắng, từ chối…)
        </label>
      )}

      {!khongGiao && (
        <div className="bang-giao">
          <div className="bang-giao-dau"><span>Sản phẩm</span><span>Giao</span><span>Đơn giá</span></div>
          {dongGoc.map((d) => {
            const x = so(sl[d.SanPhamId])
            const g = gia[d.SanPhamId] !== undefined ? so(gia[d.SanPhamId]) : d.GiaDon
            return (
              <div key={d.SanPhamId} className="bang-giao-dong">
                <span>
                  {d.Ten}
                  <small>{taiCho ? (tuDo && (conTrenXe[d.SanPhamId] ?? 0) <= 0 ? 'ngoài số theo đơn' : `trên xe còn ${tuDo ? '~' : ''}${conTrenXe[d.SanPhamId] ?? 0}`) : `đơn ${d.SoLuongDon}`}{x < d.SoLuongDon && !taiCho ? ' · GIAO THIẾU' : ''}{g < d.GiaDon ? ' · GIẢM GIÁ' : ''}</small>
                </span>
                <input inputMode="numeric" aria-label={`Giao ${d.Ten}`} placeholder="0" value={sl[d.SanPhamId] ?? ''}
                  onChange={(e) => setSl({ ...sl, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
                <input inputMode="numeric" aria-label={`Giá ${d.Ten}`} value={dinhDangSo(g)}
                  onChange={(e) => setGia({ ...gia, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
              </div>
            )
          })}
        </div>
      )}
      {(khongGiao || (!taiCho && coGiaoThieu(dong))) && (
        <label>Lý do {khongGiao ? 'không giao được' : 'giao thiếu'} *<input value={lyDoThieu} onChange={(e) => setLyDoThieu(e.target.value)} /></label>
      )}
      {!taiCho && (
        <label className="o-tick">
          <input type="checkbox" checked={khachBaoSai} onChange={(e) => setKhachBaoSai(e.target.checked)} />
          Khách báo đơn bị ghi sai (khác với khách đã đặt)
        </label>
      )}
      {!taiCho && khachBaoSai && (
        <label>Khách nói đã đặt gì? *<input value={khachNoi} onChange={(e) => setKhachNoi(e.target.value)} placeholder="VD: 12 bình Lavie" /></label>
      )}
      {coGiamGia(dong) && (
        <label>Lý do giảm giá *<input value={lyDoGiam} onChange={(e) => setLyDoGiam(e.target.value)} placeholder="Admin xem lại mỗi tối" /></label>
      )}

      {!khongGiao && coVo && (
        <div className="khoi-vo">
          <h3>Vỏ</h3>
          <label>Vỏ rỗng thu về <small className="ghi-chu">(giao {giaoCoVo} bình có vỏ · vỏ mọi loại bình đều được)</small>
            <input inputMode="numeric" aria-label="Vỏ thu" value={voThuGo ?? String(giaoCoVo)}
              onChange={(e) => setVoThuGo(e.target.value.replace(/\D/g, ''))} />
          </label>
          {voThuSo > giaoCoVo && <p className="ghi-chu">Thu dư {voThuSo - giaoCoVo} vỏ — trừ vào nợ vỏ cũ của khách.</p>}
          {voThuSo < giaoCoVo && <p className="ghi-chu">Thiếu {giaoCoVo - voThuSo} vỏ → <strong>ghi nợ vỏ</strong> cho khách.</p>}
        </div>
      )}

      {!khongGiao && (
        <div className="khoi-tien">
          <h3>Phải thu: {dinhDangSo(can)}đ{tienCoc(vo) > 0 && <small> (gồm cọc {dinhDangSo(tienCoc(vo))}đ)</small>}</h3>
          {can > 0 && (
            <>
              <label className="o-tra">Khách thanh toán
                <span className="o-tra-hang">
                  <input inputMode="numeric" aria-label="Khách thanh toán" placeholder="Để trống = khách nợ"
                    value={traGo ? dinhDangSo(so(traGo)) : ''} onChange={(e) => setTraGo(e.target.value.replace(/\D/g, ''))} />
                  {daTra !== can && <button type="button" className="nut-vien" onClick={() => setTraGo(String(can))}>Đủ</button>}
                </span>
              </label>
              {daTra > 0 && (
                <div className="hang-nut nho" role="radiogroup" aria-label="Hình thức thanh toán">
                  {(['tm', 'ck'] as const).map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={hinhThuc === k} className={hinhThuc === k ? '' : 'nut-vien'} onClick={() => setHinhThuc(k)}>
                      {k === 'tm' ? 'Tiền mặt' : 'Chuyển khoản'}
                    </button>
                  ))}
                </div>
              )}
              {daTra > can ? <p className="loi">Nhiều hơn số phải thu {dinhDangSo(can)}đ.</p>
                : daTra < can ? <p className="tra-no">Khách nợ: <b>{dinhDangSo(can - daTra)}đ</b>{daTra > 0 ? ` (đã trả ${dinhDangSo(daTra)}đ)` : ''}</p>
                : <p className="tra-du">✓ Thu đủ bằng {hinhThuc === 'tm' ? 'tiền mặt' : 'chuyển khoản'}</p>}
            </>
          )}
          {TT.ChuyenKhoan > 0 && <MaQR tk={tk} soTien={TT.ChuyenKhoan} noiDung={noiDungCK} />}
          {TT.ChuyenKhoan > 0 && <p className="ghi-chu">Kế toán sẽ đối chiếu sao kê và xác nhận khoản chuyển này.</p>}
        </div>
      )}

      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button className="nut-to" onClick={luu} disabled={ban}>{khongGiao ? 'Lưu: không giao được' : '✔ Lưu giao hàng'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
      </div>
    </div>
  )
}
