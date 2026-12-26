// Báo cáo tồn kho & vỏ (Admin, Kế toán, Thủ kho). Xem src/lib/baoCaoKho.ts.
import { useMemo, useState } from 'react'
import { Timestamp, collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { TEN_KY, kyBaoCao, soNgay, type MaKy } from '../lib/baoCao'
import { bienDongTu, canVo, canVoChung, haoHut, xnt, type CanVo, type TheoSp, type XNT } from '../lib/baoCaoKho'
import { VO, tongVo } from '../../functions/src/vo'
import TonKhoHienTai from './TonKhoHienTai'
import { dongTheoTon, lapBangTon } from '../../functions/src/tonTheo'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import type { DinhNghiaCot } from '../lib/cotBang'

const KY: MaKy[] = ['homnay', 'homqua', '7ngay', 'thangnay', 'thangtruoc']
const LUI_TOI_DA = 93 // ngày — XNT phải đọc mọi chứng từ từ đầu kỳ tới hôm nay

interface SP { TonTheo?: string | null; Ten: string; DonVi: string; CoVo?: boolean; TrangThai?: string }

/** Một dòng bảng tổng hợp: số hiện tại + nhập–xuất–tồn trong kỳ của một sản phẩm. */
interface DongKho { id: string; sp: SP; c: CanVo; x: XNT }
// Vỏ chung: cột vỏ chỉ có ở dòng "Vỏ rỗng (chung)"; cột hàng đầy bỏ trống ở dòng đó.
const vo = (f: (d: DongKho) => number) => (d: DongKho) => (d.id === VO ? f(d) : null)
const hang = (f: (d: DongKho) => number) => (d: DongKho) => (d.id === VO ? null : f(d))
const SP_VO: SP = { Ten: 'Vỏ (chung mọi loại bình)', DonVi: 'Vỏ', CoVo: true }
const COT_KHO: DinhNghiaCot<DongKho>[] = [
  { ma: 'ten', ten: 'Sản phẩm / vỏ', macDinh: true, lay: (d) => d.sp.Ten },
  { ma: 'donVi', ten: 'Đơn vị', lay: (d) => d.sp.DonVi },
  { ma: 'khoDay', ten: 'Trong kho (đầy)', macDinh: true, lay: hang((d) => d.c.khoDay) },
  { ma: 'xeDay', ten: 'Trên xe (đầy)', macDinh: true, lay: hang((d) => d.c.xeDay) },
  { ma: 'khoRong', ten: 'Vỏ rỗng trong kho', macDinh: true, lay: vo((d) => d.c.khoRong) },
  { ma: 'xeRong', ten: 'Vỏ rỗng trên xe', lay: vo((d) => d.c.xeRong) },
  { ma: 'khachNo', ten: 'Khách nợ vỏ', macDinh: true, lay: vo((d) => d.c.khachNo) },
  { ma: 'khachCoc', ten: 'Khách cọc vỏ (cũ)', lay: vo((d) => d.c.khachCoc) },
  { ma: 'luuHanh', ten: 'Vỏ rỗng + khách giữ', lay: vo((d) => d.c.luuHanh) },
  { ma: 'noNCC', ten: 'Nợ vỏ NCC', lay: vo((d) => d.c.noNCC) },
  { ma: 'cuaCongTy', ten: 'Vỏ của công ty', macDinh: true, lay: vo((d) => d.c.cuaCongTy) },
  { ma: 'dauDay', ten: 'Tồn đầu kỳ', macDinh: true, lay: hang((d) => d.x.dauDay) },
  { ma: 'nhap', ten: 'Nhập NCC', macDinh: true, lay: hang((d) => d.x.nhap) },
  { ma: 'muon', ten: 'Mượn NCC', lay: hang((d) => d.x.muon) },
  { ma: 'traMuon', ten: 'Trả hàng mượn', lay: hang((d) => d.x.traMuon) },
  { ma: 'xuat', ten: 'Xuất lên xe', macDinh: true, lay: hang((d) => d.x.xuat) },
  { ma: 'banKho', ten: 'Bán tại kho', macDinh: true, lay: hang((d) => d.x.banKho) },
  { ma: 'traVe', ten: 'Xe trả về', lay: hang((d) => d.x.traVe) },
  { ma: 'huy', ten: 'Xuất huỷ / vỡ', lay: hang((d) => d.x.huy) },
  { ma: 'dieuChinhDay', ten: 'Điều chỉnh (đầy)', lay: hang((d) => d.x.dieuChinhDay) },
  { ma: 'cuoiDay', ten: 'Tồn cuối kỳ', macDinh: true, lay: hang((d) => d.x.cuoiDay) },
  { ma: 'dauRong', ten: 'Vỏ rỗng đầu kỳ', lay: vo((d) => d.x.dauRong) },
  { ma: 'voTraNCC', ten: 'Vỏ trả NCC', lay: vo((d) => d.x.voTraNCC) },
  { ma: 'voVe', ten: 'Vỏ xe mang về', lay: vo((d) => d.x.voVe) },
  { ma: 'voHuy', ten: 'Vỏ huỷ (+ giữ lại / − hỏng)', lay: vo((d) => d.x.voHuy) },
  { ma: 'voVanPhong', ten: 'Vỏ khách trả văn phòng', lay: vo((d) => d.x.voVanPhong) },
  { ma: 'voBanKho', ten: 'Vỏ thu khi bán tại kho', lay: vo((d) => d.x.voBanKho) },
  { ma: 'dieuChinhRong', ten: 'Điều chỉnh (vỏ)', lay: vo((d) => d.x.dieuChinhRong) },
  { ma: 'cuoiRong', ten: 'Vỏ rỗng cuối kỳ', lay: vo((d) => d.x.cuoiRong) },
]
const ngayVNso = (n: string) => n.split('-').reverse().join('/')

/** Một dòng nhãn — số, canh phải; `dau` = "+"/"−" khi là biến động. */
function Dong({ nhan, so, dau, dam, nho }: { nhan: string; so: number; dau?: boolean; dam?: boolean; nho?: string }) {
  return (
    <div className={'dong-so' + (dam ? ' dam' : '')}>
      <span>{nhan}{nho && <small>{nho}</small>}</span>
      <span>{dau && so > 0 ? '+' : ''}{so < 0 ? '−' : ''}{dinhDangSo(Math.abs(so))}</span>
    </div>
  )
}

/**
 * Báo cáo Tồn kho & vỏ (07/12/2026): mặc định chỉ bảng tồn hiện tại kiểu Mia
 * Water. Nhập – xuất – tồn theo kỳ, hao hụt, khách giữ vỏ để trong mục
 * "Xem chi tiết" — chỉ tải khi mở.
 */
export default function BaoCaoKho() {
  const [mo, setMo] = useState(false)
  return (
    <div className="man man-rong">
      <TonKhoHienTai />
      <button className="nut-vien tk-nut-ct" aria-expanded={mo} onClick={() => setMo(!mo)}>
        {mo ? '▾ Ẩn chi tiết' : '▸ Xem chi tiết: nhập – xuất – tồn theo kỳ, cân vỏ, hao hụt chuyến'}
      </button>
      {mo && <ChiTietKho />}
    </div>
  )
}

function ChiTietKho() {
  const [ma, setMa] = useState<MaKy | 'tuy'>('7ngay')
  const [tuyChon, setTuyChon] = useState(() => kyBaoCao('7ngay'))
  const ky = ma === 'tuy' ? tuyChon : kyBaoCao(ma)
  const homNay = ngayVN()
  const loiKy = ky.tu > ky.den ? 'Ngày bắt đầu sau ngày kết thúc.'
    : soNgay(ky.tu, homNay) > LUI_TOI_DA ? `Chỉ xem được trong ${LUI_TOI_DA} ngày gần nhất.` : null
  const tu = loiKy ? homNay : ky.tu

  const { ds: spRaw } = useNghe<SP>(() => collection(db, 'SanPham'), [])
  const { ds: ton, loi: loiTon } = useNghe<{ Day?: number; VoRong?: number }>(() => collection(db, 'TonKho'), [])
  const { ds: xe } = useNghe<{ BienSo: string; Hang?: TheoSp; VoRong?: TheoSp }>(() => collection(db, 'TrenXe'), [])
  const { ds: cn } = useNghe<{ TenKhach: string; NoVo?: TheoSp; CocVo?: TheoSp }>(() => collection(db, 'CongNoKhach'), [])
  const { ds: ncc } = useNghe<{ SoVo: number }>(() => collection(db, 'NoVoNCC'), [])
  const { ds: nhap } = useNghe<{ Ngay: string; Dong: { SanPhamId: string; SoLuong: number; VoTra?: number; Muon?: boolean }[] }>(
    () => query(collection(db, 'PhieuNhap'), where('Ngay', '>=', tu)), [tu])
  const { ds: xuat } = useNghe<{ Ngay: string; Dong: { SanPhamId: string; SoLuong: number }[] }>(
    () => query(collection(db, 'PhieuXuat'), where('Ngay', '>=', tu)), [tu])
  const { ds: ds } = useNghe<{ Ngay: string; BienSo: string; SoChuyen: number; TaiXe: { HoTen: string }; DeLai: boolean; Dem: { Day: TheoSp; VoRong: TheoSp } | null; ChenhLech: { Day: TheoSp; VoRong: TheoSp } }>(
    () => query(collection(db, 'DoiSoatChuyen'), where('Ngay', '>=', tu)), [tu])
  const { ds: dc } = useNghe<{ SanPhamId: string; Truoc: { Day: number; VoRong: number }; Sau: { Day: number; VoRong: number }; Luc?: Timestamp }>(
    () => query(collection(db, 'DieuChinhTon'), where('Luc', '>=', Timestamp.fromDate(new Date(tu + 'T00:00:00+07:00')))), [tu])
  const { ds: huy } = useNghe<{ Ngay: string; Dong: { SanPhamId: string; SoLuong: number }[]; VoDoi?: number }>(
    () => query(collection(db, 'PhieuHuy'), where('Ngay', '>=', tu)), [tu])
  const { ds: thuVp } = useNghe<{ Ngay?: string; Nguon?: string; VoVaoKho?: number }>(
    () => query(collection(db, 'PhieuThu'), where('Ngay', '>=', tu)), [tu])
  // Tất toán vỏ: vỏ khách trả lại khi nghỉ — cũng là "khách trả ở văn phòng".
  const { ds: ttVo } = useNghe<{ Ngay?: string; VoTra?: number }>(
    () => query(collection(db, 'PhieuTatToanVo'), where('Ngay', '>=', tu)), [tu])

  const { ds: ban } = useNghe<{ Ngay: string; Dong: { SanPhamId: string; SoLuong: number }[]; Vo?: { VoThu: number }[] }>(
    () => query(collection(db, 'PhieuGiao'), where('TaiKho', '==', true)), [])

  const { ds: traMuon } = useNghe<{ Ngay: string; Dong: { SanPhamId: string; SoLuong: number }[]; Huy?: boolean }>(
    () => query(collection(db, 'PhieuTraMuon'), where('Ngay', '>=', tu)), [tu])
  const { ds: dangMuon } = useNghe<{ Hang?: TheoSp }>(() => collection(db, 'HangMuonNCC'), [])

  const tonMap = new Map((ton ?? []).map((t) => [t.id, t]))
  // Hàng KM tồn chung: không có dòng XNT riêng (trừ khi còn tồn riêng cũ chưa gộp).
  const bangTon = lapBangTon(spRaw ?? [])
  const sanPham = (spRaw ?? []).filter((s) => s.TrangThai !== 'Inactive' && (!bangTon[s.id] || (tonMap.get(s.id)?.Day ?? 0) !== 0)).sort((a, b) => a.Ten.localeCompare(b.Ten, 'vi'))
  const bd = useMemo(() => bienDongTu(nhap ?? [], xuat ?? [], ds ?? [],
    (dc ?? []).filter((d) => d.Luc).map((d) => ({ ...d, ngay: ngayVN(0, d.Luc!.toDate()) })), [...(thuVp ?? []), ...(ttVo ?? []).map((t) => ({ Ngay: t.Ngay, Nguon: 'VanPhong', VoVaoKho: t.VoTra ?? 0 }))], huy ?? [],
    (ban ?? []).filter((p) => p.Ngay >= tu).map((p) => ({ ...p, Dong: dongTheoTon(p.Dong, lapBangTon(spRaw ?? [])) })), traMuon ?? []), [traMuon, nhap, xuat, ds, dc, thuVp, ttVo, huy, ban, tu, spRaw])
  const dsKy = (ds ?? []).filter((d) => d.Ngay >= ky.tu && d.Ngay <= ky.den)
  const hh = haoHut(dsKy)
  const dangTai = !spRaw || !ton || !xe || !nhap || !xuat || !ds || !thuVp || !huy || !ban || !traMuon
  const { cot, chon, luu } = useCot('tonkho', COT_KHO)
  // Hàng đầy theo sản phẩm (không tính vỏ); vỏ là MỘT số chung.
  const canHang = (id: string) => canVo(id, tonMap.get(id), xe ?? [], [], [])
  const spCoVo = new Set((spRaw ?? []).filter((s) => s.CoVo).map((s) => s.id))
  const cVo = canVoChung(spCoVo, ton ?? [], xe ?? [], cn ?? [], ncc ?? [])
  const tonVo = { Day: 0, VoRong: (ton ?? []).reduce((s, t) => s + (t.VoRong ?? 0), 0) }
  const xVo = xnt(VO, tonVo, bd, ky.tu, ky.den)
  const bang: DongKho[] = dangTai || loiKy ? [] : [
    ...sanPham.map((s) => ({ id: s.id, sp: s, c: canHang(s.id), x: xnt(s.id, tonMap.get(s.id), bd, ky.tu, ky.den) })),
    { id: VO, sp: SP_VO, c: cVo, x: xVo },
  ]
  const tenKy = ky.tu === ky.den ? ngayVNso(ky.tu) : `${ngayVNso(ky.tu)}-${ngayVNso(ky.den)}`
  const ten = (id: string) => id === VO ? 'Vỏ' : sanPham.find((s) => s.id === id)?.Ten ?? (spRaw ?? []).find((s) => s.id === id)?.Ten ?? id

  // Khách giữ vỏ nhiều nhất (nợ + cọc), mọi sản phẩm.
  const khachGiu = (cn ?? []).map((c) => ({
    id: c.id, ten: c.TenKhach,
    no: Math.max(0, tongVo(c.NoVo)),
    coc: tongVo(c.CocVo),
  })).filter((k) => k.no + k.coc > 0).sort((a, b) => b.no + b.coc - (a.no + a.coc)).slice(0, 10)
  const coCoc = khachGiu.some((k) => k.coc > 0)

  return (
    <>
      {/* ── Cân vỏ hiện tại ── */}
      <section className="the the-rong">
        <h2>Cân vỏ hiện tại</h2>
        <p className="ghi-chu">Trên xe: số lúc xuất kho / chốt chuyến gần nhất — chưa trừ hàng đang giao dở.</p>
        {loiTon && <p className="loi">{loiTon}</p>}
        {dangTai && <p>Đang tải…</p>}
      </section>
      <div className="luoi-the">
        {!dangTai && (
          <section className="the the-rong the-so">
            <h3>Vỏ (chung mọi loại bình)</h3>
            <Dong nhan="Vỏ rỗng trong kho" so={cVo.khoRong} />
            <Dong nhan="Vỏ rỗng trên xe" so={cVo.xeRong} />
            <Dong nhan="Khách đang nợ vỏ" so={cVo.khachNo} />
            {cVo.khachCoc !== 0 && <Dong nhan="Khách đang cọc vỏ (cũ)" so={cVo.khachCoc} />}
            <Dong nhan="Đang nợ nhà cung cấp" so={-cVo.noNCC} />
            <Dong nhan="Vỏ của công ty" so={cVo.cuaCongTy} dam nho="rỗng + khách nợ − nợ NCC" />
            {(dangMuon ?? []).some((m) => tongVo(m.Hang) > 0) && <Dong nhan="Đang mượn NCC (bình đầy)" so={(dangMuon ?? []).reduce((s, m) => s + tongVo(m.Hang), 0)} nho="phải trả cả nước lẫn vỏ, chưa trừ ở trên" />}
            <p className="ghi-chu">Bình còn nước không tính vỏ (kho {dinhDangSo(cVo.khoDay)} · trên xe {dinhDangSo(cVo.xeDay)}) — vỏ chỉ tính khi đã hết nước.</p>
          </section>
        )}
      </div>

      {/* ── Nhập – xuất – tồn theo kỳ ── */}
      <section className="the the-rong">
        <h2>Nhập – xuất – tồn {ky.tu === ky.den ? hienNgay(ky.tu) : `${hienNgay(ky.tu)} – ${hienNgay(ky.den)}`}</h2>
        <div className="dai-chip" role="tablist">
          {KY.map((k) => <button key={k} role="tab" aria-selected={ma === k} className={ma === k ? 'chip dang-chon' : 'chip'} onClick={() => setMa(k)}>{TEN_KY[k]}</button>)}
          <button role="tab" aria-selected={ma === 'tuy'} className={ma === 'tuy' ? 'chip dang-chon' : 'chip'} onClick={() => setMa('tuy')}>Tuỳ chọn</button>
        </div>
        {ma === 'tuy' && (
          <div className="hang-ngay-2">
            <label>Từ<input type="date" value={tuyChon.tu} max={homNay} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, tu: e.target.value })} /></label>
            <label>Đến<input type="date" value={tuyChon.den} max={homNay} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, den: e.target.value })} /></label>
          </div>
        )}
        {loiKy && <p className="loi">{loiKy}</p>}
      </section>
      {!loiKy && !dangTai && (
        <div className="luoi-the">
          <section className="the the-rong the-so">
            <h3>Vỏ rỗng (chung)</h3>
            <Dong nhan="Vỏ rỗng đầu kỳ" so={xVo.dauRong} dam />
            <Dong nhan="Trả nhà cung cấp" so={-xVo.voTraNCC} dau />
            <Dong nhan="Xe mang về" so={xVo.voVe} dau />
            {xVo.voVanPhong !== 0 && <Dong nhan="Khách trả ở văn phòng" so={xVo.voVanPhong} dau />}
            {xVo.voBanKho !== 0 && <Dong nhan="Thu khi bán tại kho" so={xVo.voBanKho} dau />}
            {xVo.voHuy !== 0 && <Dong nhan="Xuất huỷ (giữ vỏ / vỏ hỏng)" so={xVo.voHuy} dau />}
            {xVo.dieuChinhRong !== 0 && <Dong nhan="Điều chỉnh" so={xVo.dieuChinhRong} dau />}
            <Dong nhan="Vỏ rỗng cuối kỳ" so={xVo.cuoiRong} dam />
          </section>
          {sanPham.map((s) => {
            const x = xnt(s.id, tonMap.get(s.id), bd, ky.tu, ky.den)
            return (
              <section key={s.id} className="the the-rong the-so">
                <h3>{s.Ten}</h3>
                <Dong nhan="Tồn đầu kỳ (đầy)" so={x.dauDay} dam />
                <Dong nhan="Nhập nhà cung cấp" so={x.nhap} dau />
                {x.muon !== 0 && <Dong nhan="Mượn NCC" so={x.muon} dau />}
                {x.traMuon !== 0 && <Dong nhan="Trả hàng mượn" so={-x.traMuon} dau />}
                <Dong nhan="Xuất lên xe" so={-x.xuat} dau />
                {x.banKho !== 0 && <Dong nhan="Bán tại kho" so={-x.banKho} dau />}
                <Dong nhan="Xe trả về kho" so={x.traVe} dau />
                {x.huy !== 0 && <Dong nhan="Xuất huỷ / vỡ" so={-x.huy} dau />}
                {x.dieuChinhDay !== 0 && <Dong nhan="Điều chỉnh" so={x.dieuChinhDay} dau />}
                <Dong nhan="Tồn cuối kỳ (đầy)" so={x.cuoiDay} dam />
              </section>
            )
          })}
        </div>
      )}

      {/* ── Bảng tổng hợp: chọn cột + xuất Excel ── */}
      {!loiKy && !dangTai && (
        <section className="the the-rong">
          <h2>Bảng tổng hợp theo sản phẩm & vỏ</h2>
          <p className="ghi-chu">Số hiện tại (kho, xe, vỏ) và nhập – xuất – tồn kỳ {tenKy}. Chọn cột để xem hoặc xuất Excel.</p>
          <div className="thanh-cong-cu">
            <NutCot ds={COT_KHO} chon={chon} luu={luu} />
            <NutExcel cot={cot} ds={bang} tenFile={`Ton kho ${tenKy.replace(/\//g, '-')}`} tenSheet={`Tồn kho ${tenKy}`} />
          </div>
          <BangCot cot={cot} ds={bang} khoa={(d) => d.id} />
        </section>
      )}

      {/* ── Hao hụt chuyến ── */}
      {!loiKy && !dangTai && (
        <section className="the the-rong">
          <h2>Hao hụt khi chốt chuyến</h2>
          <p className="ghi-chu">{dsKy.length} chuyến đã chốt trong kỳ · {hh.soChuyenLech} chuyến có chênh lệch. Số âm = thiếu.</p>
          {Object.keys({ ...hh.day, ...hh.voRong }).length === 0 && <p className="ghi-chu">Không có chênh lệch.</p>}
          {[...new Set([...Object.keys(hh.day), ...Object.keys(hh.voRong)])].map((sp) => (
            <div key={sp}>
              {(hh.day[sp] ?? 0) !== 0 && <Dong nhan={`${ten(sp)} — hàng đầy`} so={hh.day[sp]} dau />}
              {(hh.voRong[sp] ?? 0) !== 0 && <Dong nhan="Vỏ rỗng" so={hh.voRong[sp]} dau />}
            </div>
          ))}
          {hh.soChuyenLech > 0 && (
            <details className="bd-bang">
              <summary>Xem từng chuyến lệch</summary>
              {dsKy.filter((d) => Object.keys(d.ChenhLech?.Day ?? {}).length || Object.keys(d.ChenhLech?.VoRong ?? {}).length).map((d) => (
                <p key={d.id} className="ghi-chu">
                  {hienNgay(d.Ngay)} · {d.BienSo} C{d.SoChuyen} · {d.TaiXe?.HoTen}:{' '}
                  {[...Object.entries(d.ChenhLech.Day).map(([k, n]) => `${ten(k)} ${n > 0 ? '+' : ''}${n}`),
                    ...(tongVo(d.ChenhLech.VoRong) ? [`vỏ ${tongVo(d.ChenhLech.VoRong) > 0 ? '+' : ''}${tongVo(d.ChenhLech.VoRong)}`] : [])].join(', ')}
                </p>
              ))}
            </details>
          )}
        </section>
      )}

      {/* ── Khách giữ vỏ ── */}
      <section className="the the-rong">
        <h2>Khách đang giữ nhiều vỏ nhất</h2>
        {khachGiu.length === 0 ? <p className="ghi-chu">Không có khách nào đang giữ vỏ.</p> : (
          <table className="bang-bc">
            <thead><tr><th>Khách</th><th>Nợ vỏ</th>{coCoc && <th>Cọc (cũ)</th>}</tr></thead>
            <tbody>{khachGiu.map((k) => <tr key={k.id}><td>{k.ten}</td><td>{dinhDangSo(k.no)}</td>{coCoc && <td>{dinhDangSo(k.coc)}</td>}</tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  )
}
