// Form giao hàng cho MỘT khách — tài xế / phụ xe dùng trên đường.
//
// CHẠY ĐƯỢC KHI MẤT SÓNG: ghi bằng writeBatch (không phải transaction, không
// gọi máy chủ). Firestore lưu tạm trên máy, có mạng thì tự gửi.
// Quy tắc nghiệp vụ: functions/src/giaoLogic.ts (dùng chung với máy chủ).
import { useEffect, useMemo, useRef, useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { useNgheMot } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { idTon, lapBangTon } from '../../functions/src/tonTheo'
import { db } from '../lib/firebase'
import { dinhDangSo, docSo, hoiTienLa } from '../lib/so'
import { diemGiaoCua, hienNgay, ngayVN, type DonHang } from '../lib/donHang'
import { TEN_PTTT } from '../lib/dsDon'
import DsDiemGiao from '../components/DsDiemGiao'
import type { Chuyen } from '../lib/dieuPhoi'
import { noiDungChuyenKhoan, type TaiKhoanNhan } from '../lib/vietQR'
import type { CoId } from '../lib/nghe'
import MaQR from '../components/MaQR'
import KyTen from '../components/KyTen'
import { ChupPhieu, ghiAnhPhieu } from '../components/AnhPhieu'
import ChonSanPham from '../components/ChonSanPham'
import { Icon } from '../components/BieuTuong'
import { cuonToi } from '../lib/cuonToi'
import { kiemTraKy } from '../lib/kyNhan'
import { boDau, type BanGhi } from './DanhMuc'
import {
  GIA_COC_MAC_DINH,
  chiaVo,
  coGiamGia,
  coTangGia,
  coGiaoThieu,
  kiemTraPhieuGiao,
  phaiThu,
  tienCoc,
  type DongGiao,
  type VoGiao,
} from '../../functions/src/giaoLogic'
import { TEN_VO, VO, soCoVo, tongVo, type TheoSp } from '../../functions/src/vo'
import { tomTatXuatHD, type XuatHD } from '../lib/xuatHD'
import { LUI_NGAY_BAN } from '../../functions/src/banKhoLogic'
import { goi, loiMayChu } from '../lib/goiMayChu'

const so = (s: string | undefined) => {
  const n = docSo(s ?? '')
  return n === null || Number.isNaN(n) ? 0 : n
}

interface Props {
  /** Chuyến đang giao; không có khi bán tại kho. */
  c?: CoId<Chuyen>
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
  /** Bán tại kho (22/12/2026): khách tới kho mua — máy chủ ghi hoá đơn, trừ kho ngay; cần mạng. `conTrenXe` = tồn kho. */
  banKho?: (id: string, ngay: string) => void
  tk: TaiKhoanNhan | null | undefined
  xong: (tin: string) => void
  huy: () => void
}

export default function FormGiao({ c, uid, tenToi, don, sanPham, khach, conTrenXe, tuDo = false, banKho, tk, xong, huy }: Props) {
  const taiCho = !don
  const [idPhieu] = useState(() => doc(collection(db, 'PhieuGiao')).id)
  const [timSp, setTimSp] = useState('')
  // Bán tại kho: chọn từng mặt hàng như Đặt hàng (31/12/2026), không liệt kê cả danh mục.
  const [daChon, setDaChon] = useState<string[]>([])
  const [oSlMoi, setOSlMoi] = useState<string | null>(null)
  // Ngày bán: null = hôm nay (máy chủ tự lấy ngày lúc lưu, form mở qua nửa đêm vẫn đúng).
  const [ngayChon, setNgayChon] = useState<string | null>(null)
  const [anhPhieu, setAnhPhieu] = useState<string[]>([])
  const { co } = useQuyen()
  const [canVAT, setCanVAT] = useState(false)
  const [ttVat, setTtVat] = useState('')
  const spTheoId = useMemo(() => new Map(sanPham.map((s) => [s.id, s])), [sanPham])

  // ── Khách (đơn tại chỗ) ────────────────────────────────────────────
  const [kh, setKh] = useState<{ id: string | null; Ten: string; DiaChi: string } | null>(null)
  const [tim, setTim] = useState('')
  const goiY = tim.trim()
    ? khach.filter((k) => boDau(`${String(k.Ten)} ${String(k.SoDienThoai ?? '')} ${String(k.DiaChi ?? '')}`).includes(boDau(tim.trim()))).slice(0, 6)
    : []

  // ── Dòng hàng ──────────────────────────────────────────────────────
  const bangTon = useMemo(() => lapBangTon(sanPham.map((s) => ({ id: s.id, TonTheo: s.TonTheo }))), [sanPham])
  const dongGoc: DongGiao[] = don
    ? don.Dong.map((d) => ({ SanPhamId: d.SanPhamId, Ten: d.Ten, DonVi: d.DonVi, CoVo: d.CoVo, SoLuongDon: d.SoLuong, SoLuong: d.SoLuong, GiaDon: d.DonGia, DonGia: d.DonGia }))
    : (banKho ? daChon : tuDo
        ? [...new Set([...Object.keys(conTrenXe).filter((id) => conTrenXe[id] > 0), ...sanPham.filter((x) => x.TrangThai !== 'Inactive').map((x) => x.id)])]
        : [...Object.keys(conTrenXe).filter((id) => conTrenXe[id] > 0),
          // Hàng KM tồn chung: bán được khi bình gốc còn trên xe.
          ...sanPham.filter((x) => x.TrangThai !== 'Inactive' && bangTon[x.id] && (conTrenXe[bangTon[x.id]] ?? 0) > 0).map((x) => x.id)])
        .map((id) => {
          const s = spTheoId.get(id)
          const gia = Number(s?.GiaBan ?? 0)
          return { SanPhamId: id, Ten: String(s?.Ten ?? '?'), DonVi: String(s?.DonVi ?? ''), CoVo: s?.CoVo === true, SoLuongDon: 0, SoLuong: 0, GiaDon: gia, DonGia: gia }
        })
  const [sl, setSl] = useState<Record<string, string>>(() => Object.fromEntries(dongGoc.map((d) => [d.SanPhamId, taiCho ? '' : String(d.SoLuong)])))
  const [gia, setGia] = useState<Record<string, string>>({})
  // 19/12/2026 (Vicky): tài xế KHÔNG được sửa số lượng/sản phẩm của đơn — cần đổi thì báo kho sửa đơn.
  // Chỉ còn lựa chọn "Không giao được" (cả đơn = 0, bắt buộc lý do).
  const [khongGiaoTick, setKhongGiaoTick] = useState(false)
  const khongGiao = !taiCho && dongGoc.length > 0 && khongGiaoTick
  const [lyDoThieu, setLyDoThieu] = useState('')
  // Bỏ ô "Khách báo đơn ghi sai" (Vicky 15/12/2026) — phiếu cũ vẫn hiện cảnh báo ở Hoá đơn.
  const khachBaoSai = false
  const khachNoi = ''
  const [lyDoGiam, setLyDoGiam] = useState('')
  // Tăng giá so với đơn: chỉ người có quyền "Tăng giá khi giao" (17/12/2026).
  const duocTangGia = co('doigia')

  const dong: DongGiao[] = dongGoc
    .map((d) => ({ ...d, SoLuong: khongGiao ? 0 : taiCho ? so(sl[d.SanPhamId]) : d.SoLuongDon, DonGia: gia[d.SanPhamId] !== undefined ? so(gia[d.SanPhamId]) : d.GiaDon }))
    .filter((d) => !taiCho || d.SoLuong > 0)

  // ── Vỏ (vỏ chung — vo.ts; cọc như Mia — giaoLogic chiaVo) ─────────
  // Một ô "vỏ rỗng thu về" cho cả lần giao. Thiếu → thu cọc (hoặc tick "khách
  // nợ vỏ"); dư → xoá nợ vỏ cũ trước, phần còn lại hoàn cọc.
  const [voThuGo, setVoThuGo] = useState<string | undefined>(undefined)
  const [khachNoVo, setKhachNoVo] = useState(false)
  const caiDatVo = useNgheMot<{ GiaCocVo?: number }>(() => doc(db, 'CaiDat', 'Vo'), [])
  // Chưa có CaiDat/Vo → giá mặc định; Admin đặt 0 = tắt cọc.
  const khId = don?.KhachHangId ?? kh?.id ?? null
  // Công ty liên kết: thiếu / dư vỏ chỉ ghi sổ vỏ, không tính tiền cọc (23/12/2026).
  const khongCoc = !!khId && khach.find((k) => k.id === khId)?.KhongCocVo === true
  const giaCoc = khongCoc || caiDatVo === undefined ? 0 : Number(caiDatVo?.GiaCocVo ?? GIA_COC_MAC_DINH)
  const cn = useNgheMot<{ NoVo?: TheoSp }>(() => (khId ? doc(db, 'CongNoKhach', khId) : null), [khId])
  const dangNo = tongVo(cn?.NoVo)
  const giaoCoVo = soCoVo(dong)
  const voThuSo = voThuGo !== undefined ? so(voThuGo) : giaoCoVo
  const coDongVo = dong.some((d) => d.CoVo)
  const chia1 = chiaVo(giaoCoVo, voThuSo, dangNo, khachNoVo, giaCoc)
  const vo: VoGiao[] = coDongVo || voThuSo > 0
    ? [{ SanPhamId: VO, Ten: TEN_VO, VoThu: voThuSo, ...chia1 }]
    : []

  // ── Tiền ───────────────────────────────────────────────────────────
  const can = phaiThu(dong, vo)
  // 22/12/2026 (Vicky): ô nhập số tiền thu + chọn Tiền mặt / Chuyển khoản (thay 4 nút chọn cách trả).
  // Phần thiếu tự ghi nợ; để trống thì hỏi lại lúc lưu (quên nhập không âm thầm thành nợ).
  // `traGo` = null: đã bấm "Đủ" → bám theo số phải thu, kể cả khi sửa số vỏ sau đó.
  const [traGo, setTraGo] = useState<string | null>('')
  const [hinhThuc, setHinhThuc] = useState<'tm' | 'ck' | null>(null)
  // can < 0: hoàn cọc nhiều hơn tiền hàng → trả lại khách tiền mặt, hoặc trừ vào nợ tiền.
  const [traLai, setTraLai] = useState<'tm' | 'no'>('tm')
  const daTra = traGo === null ? Math.max(0, can) : Math.max(0, so(traGo))
  const TT =
    can < 0 ? (traLai === 'no' ? { TienMat: 0, ChuyenKhoan: 0, GhiNo: can } : { TienMat: can, ChuyenKhoan: 0, GhiNo: 0 })
    : { TienMat: hinhThuc === 'ck' ? 0 : daTra, ChuyenKhoan: hinhThuc === 'ck' ? daTra : 0, GhiNo: can - daTra }
  const tenKhach = don?.TenKhach ?? kh?.Ten ?? ''
  const khVat = kh?.id ? khach.find((k) => k.id === kh.id) : undefined
  const hoSoVat = khVat ? tomTatXuatHD(khVat as XuatHD) : null
  const noiDungCK = noiDungChuyenKhoan(tenKhach, (don?.id ?? (banKho ? idPhieu : 'TC')).slice(0, 6))

  // ── Ký nhận (15/12/2026) ───────────────────────────────────────────
  const [chuKy, setChuKy] = useState<string | null>(null)
  // Ghi chú giao hàng (17/12/2026, Vicky): thay ô "Không ký được — lý do".
  const [ghiChuGiao, setGhiChuGiao] = useState('')
  const batBuocKy = !!khId && khach.find((k) => k.id === khId)?.BatBuocKy === true

  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  // Mở form là cuộn tới form: trước đây form mở ra NẰM DƯỚI màn hình, tưởng bấm Giao không ăn.
  const khung = useRef<HTMLDivElement>(null)
  useEffect(() => { cuonToi(khung.current) }, [])
  // Sửa lại ô nào thì tắt dòng báo lỗi cũ.
  useEffect(() => { setLoi(null) }, [hinhThuc, traGo, khongGiaoTick, lyDoThieu, lyDoGiam, gia, voThuGo, sl, kh])
  const daNhap = !!kh || (taiCho && dong.length > 0) || !!chuKy || anhPhieu.length > 0 || daChon.length > 0 || !!ghiChuGiao.trim() || !!lyDoThieu.trim() || traGo !== '' || voThuGo !== undefined || Object.keys(gia).length > 0
  const thoat = () => { if (!daNhap || confirm('Bỏ phiếu đang ghi? Những gì đã nhập (vỏ, tiền, chữ ký…) sẽ mất.')) huy() }
  useEffect(() => {
    if (!oSlMoi) return
    document.getElementById(`sl-${oSlMoi}`)?.focus()
    setOSlMoi(null)
  }, [oSlMoi])
  function themSp(id: string) {
    setDaChon((d) => (d.includes(id) ? d : [...d, id]))
    setOSlMoi(id)
  }
  function boSp(id: string) {
    setDaChon((d) => d.filter((x) => x !== id))
    const bo = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== id))
    setSl(bo); setGia(bo)
  }
  const buocVo = (n: number) => setVoThuGo(String(Math.max(0, voThuSo + n)))

  async function luu() {
    setLoi(null)
    if (taiCho && !kh) return setLoi('Chưa chọn khách (hoặc nhập tên khách lẻ).')
    if (banKho && daChon.length === 0) return setLoi('Chưa chọn sản phẩm nào.')
    const trong = banKho ? daChon.find((id) => so(sl[id]) === 0) : undefined
    if (trong) return setLoi(`${String(spTheoId.get(trong)?.Ten ?? 'Sản phẩm')}: chưa nhập số lượng (hoặc bỏ khỏi hoá đơn).`)
    if (taiCho && !tuDo)
      for (const d of dong) {
        // Cộng mọi dòng cùng tồn (bình gốc + hàng KM của nó).
        const can = dong.filter((x) => idTon(bangTon, x.SanPhamId) === idTon(bangTon, d.SanPhamId)).reduce((t, x) => t + x.SoLuong, 0)
        const co = conTrenXe[idTon(bangTon, d.SanPhamId)] ?? 0
        if (can > co) return setLoi(`${d.Ten}: trên xe chỉ còn ${co}${can !== d.SoLuong ? ' (tính chung với hàng khuyến mãi)' : ''}.`)
      }
    const l = kiemTraPhieuGiao({
      Dong: dong, Vo: vo, TT, KhongGiao: khongGiao, taiCho,
      LyDoGiaoThieu: lyDoThieu.trim() || null, LyDoGiamGia: lyDoGiam.trim() || null,
      KhachBaoSai: khachBaoSai, KhachNoiDaDat: khachNoi.trim() || null,
      duocTangGia,
    })
    if (can >= 0 && daTra > can) return setLoi(`Khách thanh toán ${dinhDangSo(daTra)}đ — nhiều hơn số phải thu ${dinhDangSo(can)}đ.`)
    if (!khongGiao && can > 0 && daTra > 0 && !hinhThuc) return setLoi('Chưa chọn khách trả Tiền mặt hay Chuyển khoản.')
    if (l) return setLoi(l)
    if (TT.GhiNo !== 0 && taiCho && !kh?.id) return setLoi('Khách lẻ không ghi nợ được — chọn khách có trong danh sách.')
    const lk = kiemTraKy({ khongGiao, batBuoc: batBuocKy, anh: chuKy })
    if (lk) return setLoi(lk)

    if (!khongGiao && can > 0 && traGo === '' && !confirm(`Chưa nhập số tiền thu.\nGhi khách NỢ HẾT ${dinhDangSo(can)}đ?`)) return
    const la = can > 0 && !khongGiao ? hoiTienLa(daTra, can) : null
    if (la && !confirm(la)) return
    if (banKho && !kh?.id && giaCoc > 0 && vo.some((v) => v.NoVo > 0)) return setLoi('Khách lẻ không nợ vỏ được — thu cọc vỏ, hoặc chọn khách có trong danh sách.')

    if (banKho) {
      const thieu = [...new Set(dong.map((d) => idTon(bangTon, d.SanPhamId)))].filter((id) =>
        dong.filter((x) => idTon(bangTon, x.SanPhamId) === id).reduce((t, x) => t + x.SoLuong, 0) > (conTrenXe[id] ?? 0))
      const choAm = thieu.length > 0
      if (choAm && !confirm(`Sổ kho không đủ: ${thieu.map((id) => `${String(spTheoId.get(id)?.Ten ?? id)} còn ${conTrenXe[id] ?? 0}`).join(', ')}.\nVẫn ra hoá đơn? (tồn kho sẽ âm — nhớ kiểm kho lại)`)) return
      setBan(true)
      try {
        const kq = await goi<{ id: string; MaHD: string }>('banTaiKho', {
          PhieuId: idPhieu, Ngay: ngayChon, KhachHangId: kh?.id ?? null, TenKhach: tenKhach, VoThu: voThuSo, KhachNoVo: khachNoVo, TT, ChoAm: choAm,
          Dong: dong.map((d) => ({ SanPhamId: d.SanPhamId, SoLuong: d.SoLuong, DonGia: d.DonGia })),
          LyDoGiamGia: lyDoGiam, GhiChu: ghiChuGiao, CanVAT: canVAT, TTVat: ttVat, ChuKy: chuKy, NoiDungCK: noiDungCK,
        })
        ghiAnhPhieu(kq.id, anhPhieu, tenToi).catch((e) => alert(`Hoá đơn ${kq.MaHD} đã lưu, nhưng ảnh phiếu KHÔNG lưu được: ${(e as Error).message}. Mở hoá đơn chụp lại.`))
        xong(`Đã ra hoá đơn ${kq.MaHD} cho ${tenKhach}${ngayChon ? `, ngày ${hienNgay(ngayChon)}` : ''}.`)
        banKho(kq.id, ngayChon ?? ngayVN())
      } catch (e) { setLoi(loiMayChu(e)); setBan(false) }
      return
    }
    if (!c) return
    setBan(true)
    const b = writeBatch(db)
    const ref = don ? doc(db, 'PhieuGiao', don.id) : doc(collection(db, 'PhieuGiao'))
    b.set(ref, {
      ChuyenId: c.id, Ngay: c.Ngay, XeId: c.XeId, BienSo: c.BienSo, SoChuyen: c.SoChuyen,
      DonId: don?.id ?? null, TaiCho: taiCho,
      KhachHangId: don?.KhachHangId ?? kh?.id ?? null, TenKhach: tenKhach, DiaChi: don?.DiaChi ?? kh?.DiaChi ?? '', DiemGiao: don ? diemGiaoCua(don) : null,
      Dong: dong, Vo: vo.filter((v) => giaoCoVo > 0 || v.VoThu > 0),
      TT, TienHang: can - tienCoc(vo), TienCoc: tienCoc(vo), PhaiThu: can,
      KhongGiao: khongGiao,
      KhachBaoSai: !taiCho && khachBaoSai, KhachNoiDaDat: !taiCho && khachBaoSai ? khachNoi.trim() : null,
      CoGiamGia: coGiamGia(dong), CoTangGia: coTangGia(dong),
      LyDoGiamGia: coGiamGia(dong) || coTangGia(dong) ? lyDoGiam.trim() : null,
      CoGiaoThieu: !taiCho && coGiaoThieu(dong), LyDoGiaoThieu: !taiCho && (coGiaoThieu(dong) || khongGiao) ? lyDoThieu.trim() : null,
      CK: TT.ChuyenKhoan > 0 ? { TrangThai: 'ChoXacNhan', NoiDung: noiDungCK } : null,
      KyNhan: !khongGiao && !!chuKy, GhiChuGiao: ghiChuGiao.trim().slice(0, 300) || null,
      TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp(), GioMay: Date.now(),
    })
    // Ảnh chữ ký để riêng (ChuKy/{id phiếu}) — danh sách hoá đơn không phải tải ảnh.
    if (!khongGiao && chuKy) b.set(doc(db, 'ChuKy', ref.id), { Anh: chuKy, TaoBoi: uid, Luc: serverTimestamp() })
    if (!khongGiao) void ghiAnhPhieu(ref.id, anhPhieu, tenToi, b)
    if (don)
      b.update(doc(db, 'DonHang', don.id), {
        TrangThai: khongGiao ? 'KhongGiao' : 'DaGiao', PhieuGiaoId: don.id, SuaLuc: serverTimestamp(), SuaBoi: uid,
      })
    // KHÔNG await: mất sóng thì commit treo tới khi có mạng, nhưng dữ liệu đã
    // nằm trong cache — màn hình cập nhật ngay. Lỗi (luật từ chối) báo sau.
    b.commit().catch((e) => alert(`Phiếu giao ${tenKhach} KHÔNG lưu được lên máy chủ: ${(e as Error).message}. Báo điều phối.`))
    xong(khongGiao ? `Đã ghi: không giao được cho ${tenKhach}.` : `Đã ghi giao ${tenKhach}.`)
  }

  const coVo = coDongVo || voThuSo > 0 || !taiCho
  const tc = tienCoc(vo)
  const oGhiChu = (
      <label className="ghi-chu-giao">📝 {banKho ? 'Ghi chú' : 'Ghi chú giao hàng'}
        <textarea rows={1} maxLength={300} value={ghiChuGiao} onChange={(e) => setGhiChuGiao(e.target.value)}
          placeholder={banKho ? 'VD: khách quay lại lấy hàng chiều…' : 'VD: gửi bảo vệ, cổng sau…'} />
      </label>
  )
  const oKhach = taiCho &&
        (kh ? (
          <div className="khach-da-chon">
            <div><strong>{kh.Ten}</strong><small>{kh.id ? kh.DiaChi : 'Khách lẻ'}</small></div>
            <button type="button" className="nut-vien" onClick={() => setKh(null)}>Đổi</button>
          </div>
        ) : (
          <div className="chon-khach">
            <label>Khách<input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm khách, hoặc gõ tên khách lẻ" /></label>
            {banKho && !tim.trim() && <button type="button" className="nut-vien" onClick={() => setKh({ id: null, Ten: 'KHÁCH LẺ', DiaChi: '' })}>Khách lẻ (không cần tên)</button>}
            {tim.trim() && (
              <ul className="ds-goi-y">
                {goiY.map((k) => (
                  <li key={k.id}><button type="button" onClick={() => setKh({ id: k.id, Ten: String(k.Ten), DiaChi: String(k.DiaChi ?? '') })}>
                    <strong>{String(k.Ten)}</strong><small>{[k.SoDienThoai, k.DiaChi].filter(Boolean).join(' · ')}</small></button></li>
                ))}
                <li><button type="button" onClick={() => setKh({ id: null, Ten: tim.trim().toLocaleUpperCase('vi'), DiaChi: '' })}>
                  <strong>Khách lẻ: "{tim.trim()}"</strong><small>Không lưu vào danh sách khách, không ghi nợ được</small></button></li>
              </ul>
            )}
          </div>
        ))
  const oLyDo = (coGiamGia(dong) || (coTangGia(dong) && duocTangGia)) && (
        <label>{coGiamGia(dong) && coTangGia(dong) ? 'Lý do đổi giá' : coTangGia(dong) ? 'Lý do tăng giá' : 'Lý do giảm giá'} *<input value={lyDoGiam} onChange={(e) => setLyDoGiam(e.target.value)} placeholder="Admin xem lại mỗi tối" /></label>
      )
  const oVo = !khongGiao && coVo && (
        <div className="khoi-vo">
          <h3>Vỏ</h3>
          <div className="o-vo">Vỏ rỗng thu về <small className="ghi-chu">({banKho ? 'bán' : 'giao'} {giaoCoVo} bình · vỏ loại nào cũng được)</small>
            <span className="o-buoc">
              <button type="button" className="nut-vien" aria-label="Bớt 1 vỏ" disabled={voThuSo <= 0} onClick={() => buocVo(-1)}>−</button>
              <input inputMode="numeric" aria-label="Vỏ thu" value={voThuGo ?? String(giaoCoVo)}
                onChange={(e) => setVoThuGo(e.target.value.replace(/\D/g, ''))} />
              <button type="button" className="nut-vien" aria-label="Thêm 1 vỏ" onClick={() => buocVo(1)}>+</button>
            </span>
          </div>
          {khId && <p className="ghi-chu">{dangNo > 0 ? <>Khách đang nợ <b>{dangNo} vỏ</b></> : dangNo < 0 ? <>Công ty đang giữ dư <b>{-dangNo} vỏ</b> của khách</> : 'Khách không nợ vỏ'} {banKho ? '(chưa tính lần này)' : '(chưa tính chuyến này)'}.</p>}
          {voThuSo > giaoCoVo && (
            <p className="vo-ket">Thu dư {voThuSo - giaoCoVo} vỏ →{' '}
              {[chia1.TraNoVo > 0 && (khongCoc ? <>ghi sổ vỏ, <b>không trừ tiền</b></> : <>xoá nợ <b>{chia1.TraNoVo}</b> vỏ</>), chia1.HoanCocVo > 0 && <>hoàn cọc <b>{chia1.HoanCocVo}</b> vỏ = <b>{dinhDangSo(chia1.HoanCocVo * giaCoc)}đ</b> (trừ vào tiền thu)</>]
                .filter(Boolean).map((x, i) => <span key={i}>{i ? ' · ' : ''}{x}</span>)}
            </p>
          )}
          {voThuSo < giaoCoVo && (
            <>
              <p className="vo-ket">Thiếu {giaoCoVo - voThuSo} vỏ →{' '}
                {chia1.CocVo > 0 ? <>thu cọc <b>{dinhDangSo(chia1.CocVo * giaCoc)}đ</b> ({chia1.CocVo} × {dinhDangSo(giaCoc)}đ)</> : <><b>ghi nợ vỏ</b> cho khách</>}
              </p>
              {giaCoc > 0 && (
                <label className="o-tick">
                  <input type="checkbox" checked={khachNoVo} onChange={(e) => setKhachNoVo(e.target.checked)} />
                  Khách nợ vỏ — không thu cọc
                </label>
              )}
            </>
          )}
          {khongCoc ? <p className="ghi-chu">Khách này chỉ theo dõi vỏ, không tính cọc.</p> : !(giaCoc > 0) && caiDatVo !== undefined && <p className="ghi-chu">Cọc vỏ đang tắt (Admin đặt giá 0): thiếu ghi nợ, dư trừ vào nợ vỏ.</p>}
        </div>
      )
  const oTien = !khongGiao && (
        <div className="khoi-tien">
          {can < 0 ? (
            <>
              <h3 className="tra-khach">Trả lại khách: {dinhDangSo(-can)}đ</h3>
              <p className="ghi-chu">Tiền hàng {dinhDangSo(can - tc)}đ − hoàn cọc {dinhDangSo(-tc)}đ.</p>
              <div className="hang-nut nho">
                <button type="button" className={traLai === 'tm' ? '' : 'nut-vien'} onClick={() => setTraLai('tm')}>Trả tiền mặt</button>
                {khId && <button type="button" className={traLai === 'no' ? '' : 'nut-vien'} onClick={() => setTraLai('no')}>Trừ vào nợ tiền</button>}
              </div>
            </>
          ) : <>
          <h3>Phải thu: {dinhDangSo(can)}đ{tc > 0 && <small> (gồm cọc {dinhDangSo(tc)}đ)</small>}{tc < 0 && <small> (đã trừ hoàn cọc {dinhDangSo(-tc)}đ)</small>}</h3>
          {can > 0 && (
            <>
              {don?.ThanhToanDuKien && <p className="ghi-chu">💳 Khách hẹn trả: <b>{TEN_PTTT[don.ThanhToanDuKien]}</b></p>}
              <label className="o-tra">Số tiền thu
                <span className="o-tra-hang">
                  <input inputMode="numeric" aria-label="Khách thanh toán" placeholder="Để trống = khách nợ"
                    value={traGo === null ? dinhDangSo(can) : traGo ? dinhDangSo(so(traGo)) : ''} onChange={(e) => setTraGo(e.target.value.replace(/\D/g, ''))} />
                  {daTra !== can && <button type="button" className="nut-vien" onClick={() => setTraGo(null)}>Đủ</button>}
                </span>
              </label>
              <div className="chon-tra" role="radiogroup" aria-label="Hình thức thanh toán">
                {([['tm', 'Tiền mặt'], ['ck', 'Chuyển khoản']] as const).map(([k, ten]) => (
                  <button key={k} type="button" role="radio" aria-checked={hinhThuc === k} className={hinhThuc === k ? '' : 'nut-vien'}
                    onClick={() => setHinhThuc(k)}>{ten}</button>
                ))}
              </div>
              {traGo === '' ? null
                : daTra > can ? <p className="loi">Nhiều hơn số phải thu {dinhDangSo(can)}đ.</p>
                : daTra < can ? <p className="tra-no">Khách nợ: <b>{dinhDangSo(can - daTra)}đ</b>{daTra > 0 ? ` (đã trả ${dinhDangSo(daTra)}đ)` : ''}</p>
                : <p className="tra-du">✓ Thu đủ{hinhThuc && ` bằng ${hinhThuc === 'tm' ? 'tiền mặt' : 'chuyển khoản'}`}</p>}
            </>
          )}
          {TT.ChuyenKhoan > 0 && <MaQR tk={tk} soTien={TT.ChuyenKhoan} noiDung={noiDungCK} />}
          {TT.ChuyenKhoan > 0 && <p className="ghi-chu">Kế toán sẽ đối chiếu sao kê và xác nhận khoản chuyển này.</p>}
          </>}
        </div>
      )
  const oKy = !khongGiao && (
        <div className="khoi-ky">
          <h3>Khách ký nhận{batBuocKy ? ' *' : ''}</h3>
          <KyTen doi={(a) => { setChuKy(a); if (a) setLoi(null) }} />
          {batBuocKy && !chuKy && <p className="ghi-chu">Khách này bắt buộc ký nhận (cài trong hồ sơ khách).</p>}
        </div>
      )
  const oAnh = !khongGiao && (
    <div className="khoi-ky">
      <h3>Ảnh phiếu giao{anhPhieu.length > 0 && <small className="ghi-chu"> · {anhPhieu.length} ảnh</small>}</h3>
      <ChupPhieu ds={anhPhieu} doi={setAnhPhieu} />
    </div>
  )
  const oDay = (
      <div className="giao-day">
        {loi && <p className="loi" role="alert">{loi}</p>}
        {!khongGiao && can > 0 && (
          <p className="giao-day-tom"><small>Phải thu</small><b>{dinhDangSo(can)}đ</b>
            <span className={traGo === '' || daTra > can || (daTra > 0 && !hinhThuc) ? 'chua' : TT.GhiNo > 0 ? 'no' : ''}>
              {traGo === '' ? 'chưa nhập tiền thu' : daTra > can ? 'nhiều hơn phải thu' : daTra > 0 && !hinhThuc ? 'chưa chọn TM / CK'
                : TT.GhiNo > 0 ? `nợ ${dinhDangSo(TT.GhiNo)}đ` : hinhThuc === 'tm' ? 'đủ tiền mặt' : 'đủ chuyển khoản'}
            </span>
          </p>
        )}
        <div className="hang-nut">
          <button className="nut-to" onClick={luu} disabled={ban}>{banKho ? (ban ? 'Đang lưu…' : '✔ Ra hoá đơn') : khongGiao ? 'Lưu: không giao được' : '✔ Lưu giao hàng'}</button>
          <button className="nut-vien" onClick={thoat} disabled={ban}>Huỷ</button>
        </div>
      </div>
  )

  if (banKho) {
    const homNay = ngayVN(), ngay = ngayChon ?? homNay
    const chonNgay = (n: string) => setNgayChon(n === homNay ? null : n)
    const kho = (id: string) => conTrenXe[idTon(bangTon, id)] ?? 0
    const cungTon = (id: string) => dong.filter((x) => idTon(bangTon, x.SanPhamId) === idTon(bangTon, id)).reduce((t, x) => t + x.SoLuong, 0)
    return (
      <div className="form-giao fd ban-kho" ref={khung}>
        <h3>Hoá đơn bán tại kho</h3>
        <div className="fd-luoi">
          <div className="fd-chinh">
            <div className="fd-khoi">{oKhach}</div>
            <div className="fd-khoi bang-sp">
              <h3 className="fd-tieu">Hàng hoá</h3>
              <ChonSanPham ds={sanPham.filter((x) => x.TrangThai !== 'Inactive' && !daChon.includes(x.id))} tatCa={sanPham} them={themSp} coTheBan={kho} nhanTon="kho còn" uid={uid} duocThem={co('sanpham')} />
              {daChon.length === 0
                ? <p className="ghi-chu">Chưa có sản phẩm nào. Gõ tên ở ô trên để thêm.</p>
                : <div className="bang-sp-dau"><span>Sản phẩm</span><span>Số lượng</span><span>Đơn giá (đ)</span><span /></div>}
              {dongGoc.map((d) => {
                const n = so(sl[d.SanPhamId]), g = gia[d.SanPhamId] !== undefined ? so(gia[d.SanPhamId]) : d.GiaDon
                return (
                  <div key={d.SanPhamId} className={'bang-sp-dong' + (n > 0 ? ' co-sl' : '')}>
                    <span>{d.Ten}
                      <small>{d.DonVi.toLowerCase()}{d.CoVo ? ' · có vỏ' : ''} · kho còn {kho(d.SanPhamId) < 0 ? '−' : ''}{dinhDangSo(Math.abs(kho(d.SanPhamId)))}{n > 0 && <> · <b>{dinhDangSo(n * g)}đ</b></>}</small>
                    </span>
                    <input id={`sl-${d.SanPhamId}`} inputMode="numeric" aria-label={`Số lượng ${d.Ten}`} placeholder="0" value={sl[d.SanPhamId] ?? ''}
                      onChange={(e) => setSl({ ...sl, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
                    <input inputMode="numeric" aria-label={`Đơn giá ${d.Ten}`} value={dinhDangSo(g)}
                      onChange={(e) => setGia({ ...gia, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
                    <button type="button" className="nut-xoa-dong" aria-label={`Bỏ ${d.Ten} khỏi hoá đơn`} title="Bỏ sản phẩm" onClick={() => boSp(d.SanPhamId)}><Icon ten="thungrac" co={20} /></button>
                    {n > 0 && cungTon(d.SanPhamId) > kho(d.SanPhamId) && <p className="canh-bao-ton" role="status">⚠ Sổ kho không đủ (cần {dinhDangSo(cungTon(d.SanPhamId))}).</p>}
                  </div>
                )
              })}
              {oLyDo}
            </div>
            {!khongGiao && coVo && <div className="fd-khoi">{oVo}</div>}
          </div>
          <aside className="fd-ben">
            <div className="fd-khoi">
              <span className="fd-nhan">Ngày bán</span>
              <div className="dai-chip">
                {([[ngayVN(-1), 'Hôm qua'], [homNay, 'Hôm nay']] as const).map(([n, t]) => (
                  <button key={n} type="button" className={ngay === n ? 'chip dang-chon' : 'chip'} aria-pressed={ngay === n} onClick={() => chonNgay(n)}>{t}</button>
                ))}
              </div>
              <input type="date" aria-label="Ngày bán" value={ngay} min={ngayVN(-LUI_NGAY_BAN)} max={homNay} onChange={(e) => e.target.value && chonNgay(e.target.value)} />
              {ngayChon && <small className="canh-bao-chu">⚠ Doanh thu, công nợ tính vào {hienNgay(ngayChon)}. Tồn kho bị trừ ngay bây giờ: nếu đã kiểm kho sau lúc bán thì kiểm lại số tồn.</small>}
            </div>
            <div className="fd-khoi">{oTien}</div>
            <div className="fd-khoi">
      
              <div className="khoi-vat">
                <label className="o-tick"><input type="checkbox" checked={canVAT} onChange={(e) => setCanVAT(e.target.checked)} />Khách cần lấy hoá đơn VAT</label>
                {canVAT && <>
                  {hoSoVat && <p className="ghi-chu">Theo hồ sơ khách: {hoSoVat}</p>}
                  <label>{hoSoVat ? 'Thông tin khác hồ sơ (nếu có)' : 'Thông tin xuất VAT'}
                    <textarea rows={2} maxLength={300} value={ttVat} onChange={(e) => setTtVat(e.target.value)} placeholder="Tên công ty, mã số thuế, địa chỉ, email" /></label>
                  {!hoSoVat && !ttVat.trim() && <p className="canh-bao">Chưa có thông tin xuất VAT — nên hỏi khách ngay, kẻo kế toán phải gọi lại.</p>}
                </>}
              </div>
            </div>
            <div className="fd-khoi">{oKy}</div>
            <div className="fd-khoi">{oAnh}</div>
            <div className="fd-khoi">{oGhiChu}</div>
          </aside>
        </div>
        {oDay}
      </div>
    )
  }
  return (
    <div className="form-giao" ref={khung}>
      <h3>{taiCho ? 'Đơn tại chỗ' : `Giao: ${don!.TenKhach}`}</h3>
      {!taiCho && diemGiaoCua(don!).length > 0 && <>
        <p className="giao-ho">🚚 Giao hộ {diemGiaoCua(don!).length} điểm cho đại lý. Nhập TỔNG hàng, vỏ, tiền của cả các điểm — tất cả ghi cho {don!.TenKhach}. Khách cuối nợ: ghi phiếu tay cho khách ký.</p>
        <DsDiemGiao ds={diemGiaoCua(don!)} />
      </>}
      {!taiCho && <p className="ghi-chu">📍 {don!.DiaChi}{don!.SoDienThoai && <> · 📞 <a className="goi" href={`tel:${don!.SoDienThoai}`}>{don!.SoDienThoai}</a></>}</p>}
      {!taiCho && (don!.GhiChuKhach || don!.GhiChu) && <p className="ghi-chu-don">📝 {[don!.GhiChuKhach, don!.GhiChu].filter(Boolean).join(' · ')}</p>}
      {/* Ghi chú giao hàng để LÊN ĐẦU form (17/12/2026) — trước đây nằm cuối, tài xế không thấy. */}
      {oGhiChu}
      {oKhach}
      <div className={'bang-giao' + (taiCho ? '' : ' khoa-sl')}>
          {taiCho && dongGoc.length > 8 && <input type="search" value={timSp} onChange={(e) => setTimSp(e.target.value)} placeholder="Tìm sản phẩm" aria-label="Tìm sản phẩm" />}
          <div className="bang-giao-dau"><span>Sản phẩm</span><span>Giao</span><span>Đơn giá</span></div>
          {dongGoc.filter((d) => !taiCho || !timSp.trim() || so(sl[d.SanPhamId]) > 0 || boDau(d.Ten).includes(boDau(timSp.trim()))).map((d) => {
            const x = taiCho ? so(sl[d.SanPhamId]) : d.SoLuongDon
            const g = gia[d.SanPhamId] !== undefined ? so(gia[d.SanPhamId]) : d.GiaDon
            return (
              <div key={d.SanPhamId} className="bang-giao-dong">
                <span>
                  {d.Ten}
                  <small>{taiCho ? (tuDo && (conTrenXe[idTon(bangTon, d.SanPhamId)] ?? 0) <= 0 ? 'ngoài số theo đơn' : `trên xe còn ${tuDo ? '~' : ''}${conTrenXe[idTon(bangTon, d.SanPhamId)] ?? 0}`) : d.DonVi.toLowerCase()}{x < d.SoLuongDon && !taiCho && !khongGiao ? ' · GIAO THIẾU' : ''}{g < d.GiaDon ? ' · GIẢM GIÁ' : g > d.GiaDon && x > 0 ? (duocTangGia ? ' · TĂNG GIÁ' : ' · KHÔNG ĐƯỢC TĂNG GIÁ') : ''}</small>
                </span>
                {taiCho
                  ? <input inputMode="numeric" aria-label={`Giao ${d.Ten}`} placeholder="0" value={sl[d.SanPhamId] ?? ''}
                      onChange={(e) => setSl({ ...sl, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
                  : <strong className="sl-chu" aria-label={`Giao ${d.Ten}`}>{khongGiao ? 0 : d.SoLuongDon}</strong>}
                <input inputMode="numeric" aria-label={`Giá ${d.Ten}`} value={dinhDangSo(g)}
                  onChange={(e) => setGia({ ...gia, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
              </div>
            )
          })}
      </div>
      {!taiCho && <p className="ghi-chu">🔒 Sai số lượng hoặc sản phẩm? Báo kho sửa đơn rồi mở lại.</p>}
      {!taiCho && dongGoc.length > 0 && (
        <label className="dong-tick"><input type="checkbox" checked={khongGiaoTick} onChange={(e) => setKhongGiaoTick(e.target.checked)} /> Không giao được đơn này</label>
      )}
      {(khongGiao || (!taiCho && coGiaoThieu(dong))) && (
        <label>{khongGiao ? 'Không giao được — lý do' : 'Lý do giao thiếu'} *<input placeholder={khongGiao ? 'Khách vắng, từ chối…' : undefined} value={lyDoThieu} onChange={(e) => setLyDoThieu(e.target.value)} /></label>
      )}
      {oLyDo}
      {oVo}
      {oTien}
      {oKy}
      {oAnh}
      {oDay}
    </div>
  )
}
