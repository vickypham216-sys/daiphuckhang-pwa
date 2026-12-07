// Hoá đơn (Admin, Kế toán) — danh sách phiếu giao, bấm vào xem chi tiết kèm
// đơn đặt gốc để so: nhân viên lên đơn có đúng, tài xế giao có đúng đơn không.
import { useMemo, useState } from 'react'
import { collection, doc, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN, type DonHang } from '../lib/donHang'
import { TEN_KY, kyBaoCao, soNgay, type MaKy } from '../lib/baoCao'
import { maDH, maHD, soSanh, thanhToanHD, thayDoiDon, theoNguoiLenDon, type HoaDon as HD } from '../lib/hoaDon'
import { boDau } from './DanhMuc'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import type { DinhNghiaCot } from '../lib/cotBang'
import { taiXlsx } from '../lib/xuatExcel'

const KY: MaKy[] = ['homnay', 'homqua', '7ngay', 'thangnay', 'thangtruoc']

/** Một dòng hoá đơn đã tính sẵn — dùng cho bảng, thẻ và Excel. */
interface DongHD {
  h: CoId<HD>
  s: ReturnType<typeof soSanh>
  tt: ReturnType<typeof thanhToanHD>
  don?: CoId<DonHang>
}
const ngayVNso = (n: string) => n.split('-').reverse().join('/')
const trangThaiHD = ({ h, s }: DongHD) =>
  h.KhachBaoSai ? 'Khách báo sai' : h.KhongGiao ? 'Không giao' : s.lech ? 'Lệch đơn' : h.TaiCho ? 'Tại chỗ' : 'Đúng đơn'
const tongVo = (h: HD, k: 'VoThu' | 'NoVo' | 'CocVo') => h.Vo.reduce((t, v) => t + v[k], 0)

const COT_HD: DinhNghiaCot<DongHD>[] = [
  { ma: 'maHD', ten: 'Mã hoá đơn', macDinh: true, lay: ({ h }) => maHD(h.id) },
  { ma: 'maDH', ten: 'Mã đặt hàng', lay: ({ h }) => (h.DonId ? maDH(h.DonId) : '') },
  { ma: 'ngay', ten: 'Ngày giao', macDinh: true, lay: ({ h }) => ngayVNso(h.Ngay) },
  { ma: 'gio', ten: 'Giờ giao', lay: ({ h }) => gio(h.GioMay) },
  { ma: 'khach', ten: 'Khách hàng', macDinh: true, lay: ({ h }) => h.TenKhach },
  { ma: 'dienThoai', ten: 'Điện thoại', lay: ({ don }) => don?.SoDienThoai ?? '' },
  { ma: 'diaChi', ten: 'Địa chỉ', lay: ({ h }) => h.DiaChi },
  { ma: 'xe', ten: 'Xe / chuyến', lay: ({ h }) => `${h.BienSo} · C${h.SoChuyen}` },
  { ma: 'nguoiGiao', ten: 'Người giao', lay: ({ h }) => h.TenNguoiTao },
  { ma: 'nguoiLenDon', ten: 'Người lên đơn', lay: ({ don }) => don?.TenNguoiTao ?? '' },
  { ma: 'hang', ten: 'Hàng hoá', lay: ({ h }) => h.Dong.filter((d) => d.SoLuong > 0).map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ') },
  { ma: 'soLuong', ten: 'Tổng SL giao', lay: ({ h }) => h.Dong.reduce((t, d) => t + d.SoLuong, 0) },
  { ma: 'tienDat', ten: 'Tiền theo đơn đặt', lay: ({ s }) => s.tienDat ?? null },
  { ma: 'tienHang', ten: 'Tổng tiền hàng', macDinh: true, lay: ({ s }) => s.tienHang },
  { ma: 'giamGia', ten: 'Giảm giá', lay: ({ h }) => h.Dong.reduce((t, d) => t + Math.max(0, d.GiaDon - d.DonGia) * d.SoLuong, 0) },
  { ma: 'tienCoc', ten: 'Tiền cọc vỏ', lay: ({ h }) => h.TienCoc ?? 0 },
  { ma: 'canTra', ten: 'Khách cần trả', macDinh: true, lay: ({ tt }) => tt.canTra },
  { ma: 'tienMat', ten: 'Tiền mặt', lay: ({ h }) => h.TT.TienMat },
  { ma: 'chuyenKhoan', ten: 'Chuyển khoản', lay: ({ h }) => h.TT.ChuyenKhoan },
  { ma: 'ttCK', ten: 'Trạng thái CK', lay: ({ h }) => (h.CK ? TEN_CK[h.CK.TrangThai] ?? '' : '') },
  { ma: 'daTra', ten: 'Khách đã trả', macDinh: true, lay: ({ tt }) => tt.daTra },
  { ma: 'ghiNo', ten: 'Ghi nợ', macDinh: true, lay: ({ tt }) => tt.ghiNo },
  { ma: 'voThu', ten: 'Vỏ thu', lay: ({ h }) => tongVo(h, 'VoThu') },
  { ma: 'noVo', ten: 'Nợ vỏ', lay: ({ h }) => tongVo(h, 'NoVo') },
  { ma: 'cocVo', ten: 'Cọc vỏ', lay: ({ h }) => tongVo(h, 'CocVo') },
  { ma: 'trangThai', ten: 'Trạng thái', macDinh: true, lay: trangThaiHD },
  { ma: 'lyDoGiam', ten: 'Lý do giảm giá', lay: ({ h }) => h.LyDoGiamGia ?? '' },
  { ma: 'lyDoKhac', ten: 'Lý do giao khác đơn', lay: ({ h }) => h.LyDoGiaoThieu ?? '' },
  { ma: 'khachNoi', ten: 'Khách nói đã đặt', lay: ({ h }) => h.KhachNoiDaDat ?? '' },
  { ma: 'ghiChuDon', ten: 'Ghi chú đơn', lay: ({ don }) => don?.GhiChu ?? '' },
]
// Trên thẻ (điện thoại) tên khách và trạng thái đã có sẵn.
const BO_TREN_THE = new Set(['khach', 'trangThai'])
type Loc = 'tat' | 'lech' | 'baosai' | 'taicho' | 'khonggiao'
const TEN_LOC: Record<Loc, string> = { tat: 'Tất cả', lech: 'Lệch so với đơn', baosai: 'Khách báo ghi sai', taicho: 'Bán tại chỗ', khonggiao: 'Không giao được' }

const gio = (ms?: number) =>
  ms ? new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : ''
const lucTs = (t: unknown) => {
  const ts = t as Timestamp | undefined
  return ts?.toDate
    ? ts.toDate().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
    : '—'
}
const TEN_CK: Record<string, string> = { ChoXacNhan: 'chờ kế toán xác nhận', DaXacNhan: 'đã xác nhận', KhongThay: 'KHÔNG THẤY tiền — chuyển sang nợ' }

function DonDat({ id }: { id: string }) {
  const d = useNgheMot<DonHang>(() => doc(db, 'DonHang', id), [id])
  if (d === undefined) return <p className="ghi-chu">Đang tải đơn đặt…</p>
  if (d === null) return <p className="loi">Không tìm thấy đơn đặt {maDH(id)}.</p>
  const thayDoi = d.DongBanDau ? thayDoiDon(d.DongBanDau, d.Dong) : []
  return (
    <div className="hd-khoi">
      <h3>Đơn đặt hàng {maDH(id)}</h3>
      <dl className="hd-tt">
        <dt>Người lên đơn</dt><dd>{d.TenNguoiTao}</dd>
        <dt>Lúc tạo</dt><dd>{lucTs((d as unknown as { TaoLuc?: unknown }).TaoLuc)}</dd>
        <dt>Ngày giao</dt><dd>{hienNgay(d.NgayGiao)}</dd>
        {d.GhiChu && (<><dt>Ghi chú đơn</dt><dd>{d.GhiChu}</dd></>)}
        {d.GhiChuKhach && (<><dt>Ghi chú khách</dt><dd>{d.GhiChuKhach}</dd></>)}
      </dl>
      {d.SoLanSua ? (
        <div className={thayDoi.length ? 'canh-bao' : 'ghi-chu'}>
          Đơn đã sửa {d.SoLanSua} lần, lần cuối bởi {d.TenNguoiSua ?? '?'} lúc {lucTs(d.SuaDonLuc)}.
          {thayDoi.length > 0 && (
            <ul className="hd-thay-doi">{thayDoi.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
        </div>
      ) : d.DongBanDau ? (
        <p className="ghi-chu">Đơn không bị sửa sau khi tạo.</p>
      ) : (
        <p className="ghi-chu">Đơn tạo trước khi app lưu lịch sử sửa — không biết có sửa hay không.</p>
      )}
    </div>
  )
}

function ChiTiet({ h }: { h: CoId<HD> }) {
  const s = soSanh(h)
  const tt = thanhToanHD(h, s.tienHang)
  return (
    <div className="dong-nv-than">
      <dl className="hd-tt">
        <dt>Khách</dt><dd>{h.TenKhach}{h.DiaChi && <small>📍 {h.DiaChi}</small>}</dd>
        <dt>Người giao</dt><dd>{h.TenNguoiTao}</dd>
        <dt>Xe</dt><dd>{h.BienSo} · C{h.SoChuyen}</dd>
        <dt>Ngày giao</dt><dd>{hienNgay(h.Ngay)} {gio(h.GioMay)}</dd>
      </dl>

      {h.KhachBaoSai && (
        <p className="canh-bao">⚠ Khách báo đơn bị ghi sai. Khách nói đã đặt: <strong>{h.KhachNoiDaDat}</strong></p>
      )}
      {h.KhongGiao && <p className="canh-bao">✖ Không giao được{h.LyDoGiaoThieu ? `: ${h.LyDoGiaoThieu}` : ''}</p>}

      <ul className="hd-dong chi-dien-thoai">
        {s.dong.map((d) => (
          <li key={d.SanPhamId}>
            <div className="hd-dong-dau">
              <strong>{d.Ten}</strong>
              <strong>{dinhDangSo(d.thanhTien)}</strong>
            </div>
            <div>
              <span className={d.lechSL ? 'o-lech' : ''}>
                {h.TaiCho || !d.lechSL ? `Số ${d.SoLuong}` : `Đặt ${d.SoLuongDon} → giao ${d.SoLuong}`}
              </span>
              {' · '}
              <span className={d.lechGia ? 'o-lech' : ''}>
                {d.lechGia ? `Giá ${dinhDangSo(d.GiaDon)} → ${dinhDangSo(d.DonGia)}` : `Giá ${dinhDangSo(d.DonGia)}`}
              </span>
              <small> {d.DonVi.toLowerCase()}</small>
            </div>
          </li>
        ))}
      </ul>
      <div className="bang-cuon chi-may-tinh">
        <table className="bang-bc bang-hd">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              {!h.TaiCho && <th>Đặt</th>}
              <th>Giao</th>
              {!h.TaiCho && <th>Giá đặt</th>}
              <th>Giá bán</th>
              <th>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {s.dong.map((d) => (
              <tr key={d.SanPhamId}>
                <td>{d.Ten}<small>{d.DonVi.toLowerCase()}</small></td>
                {!h.TaiCho && <td>{d.SoLuongDon}</td>}
                <td className={d.lechSL ? 'o-lech' : ''}>{d.SoLuong}</td>
                {!h.TaiCho && <td>{dinhDangSo(d.GiaDon)}</td>}
                <td className={d.lechGia ? 'o-lech' : ''}>{dinhDangSo(d.DonGia)}</td>
                <td>{dinhDangSo(d.thanhTien)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(h.LyDoGiaoThieu && !h.KhongGiao) && <p className="ghi-chu">Lý do giao khác đơn: {h.LyDoGiaoThieu}</p>}
      {h.LyDoGiamGia && <p className="ghi-chu">Lý do giảm giá: {h.LyDoGiamGia}</p>}

      <dl className="hd-tien">
        {s.tienDat != null && s.tienDat !== s.tienHang && (<><dt>Tiền theo đơn đặt</dt><dd>{dinhDangSo(s.tienDat)}</dd></>)}
        <dt>Tổng tiền hàng</dt><dd>{dinhDangSo(s.tienHang)}</dd>
        {(h.TienCoc ?? 0) > 0 && (<><dt>Tiền cọc vỏ</dt><dd>{dinhDangSo(h.TienCoc!)}</dd></>)}
        <dt>Khách cần trả</dt><dd><strong>{dinhDangSo(tt.canTra)}</strong></dd>
        {h.TT.TienMat > 0 && (<><dt>Tiền mặt</dt><dd>{dinhDangSo(h.TT.TienMat)}</dd></>)}
        {h.TT.ChuyenKhoan > 0 && (<><dt>Chuyển khoản<small>{TEN_CK[h.CK?.TrangThai ?? ''] ?? ''}</small></dt><dd>{dinhDangSo(h.TT.ChuyenKhoan)}</dd></>)}
        {tt.ghiNo > 0 && (<><dt>Ghi nợ</dt><dd>{dinhDangSo(tt.ghiNo)}</dd></>)}
      </dl>

      {h.Vo.length > 0 && (
        <p className="ghi-chu">
          Vỏ: {h.Vo.map((v) => [v.SanPhamId === 'VO' ? `thu ${v.VoThu}` : `${v.Ten} thu ${v.VoThu}`, v.NoVo ? `nợ ${v.NoVo}` : '', v.CocVo ? `cọc ${v.CocVo}` : ''].filter(Boolean).join(', ')).join(' · ')}
        </p>
      )}

      {h.TaiCho || !h.DonId ? (
        <p className="ghi-chu">Bán tại chỗ: tài xế tạo trên đường, không có đơn đặt trước.</p>
      ) : (
        <DonDat id={h.DonId} />
      )}
    </div>
  )
}

export default function HoaDon() {
  const [ma, setMa] = useState<MaKy | 'tuy'>('homnay')
  const [tuyChon, setTuyChon] = useState(() => kyBaoCao('7ngay'))
  const [loc, setLoc] = useState<Loc>('tat')
  const [tim, setTim] = useState('')
  const [mo, setMo] = useState<string | null>(null)
  const ky = ma === 'tuy' ? tuyChon : kyBaoCao(ma)
  const quaDai = soNgay(ky.tu, ky.den) > 93 || ky.tu > ky.den

  const { ds, loi } = useNghe<HD>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', ky.tu), where('Ngay', '<=', quaDai ? ky.tu : ky.den)),
    [ky.tu, ky.den, quaDai],
  )
  // Đơn đặt trong kỳ — để biết ai lên đơn (thống kê khách báo ghi sai, tìm theo người lên đơn).
  const { ds: don } = useNghe<DonHang>(
    () => query(collection(db, 'DonHang'), where('NgayGiao', '>=', ky.tu), where('NgayGiao', '<=', quaDai ? ky.tu : ky.den)),
    [ky.tu, ky.den, quaDai],
  )
  const donTheoId = useMemo(() => new Map((don ?? []).map((d) => [d.id, d])), [don])
  const nguoiLenDon = useMemo(() => {
    const m = new Map((don ?? []).map((d) => [d.id, d.TenNguoiTao]))
    return (id: string | null) => (id ? m.get(id) : undefined)
  }, [don])
  const bangSales = useMemo(() => theoNguoiLenDon(ds ?? [], nguoiLenDon), [ds, nguoiLenDon])

  const tatCa = useMemo(
    () =>
      (ds ?? [])
        .map((h): DongHD => {
          const s = soSanh(h)
          return { h, s, tt: thanhToanHD(h, s.tienHang), don: h.DonId ? donTheoId.get(h.DonId) : undefined }
        })
        .sort((a, b) => b.h.Ngay.localeCompare(a.h.Ngay) || (b.h.GioMay ?? 0) - (a.h.GioMay ?? 0)),
    [ds, donTheoId],
  )
  const { cot, chon, luu } = useCot('hoadon', COT_HD)
  const tenKy = ky.tu === ky.den ? ngayVNso(ky.tu) : `${ngayVNso(ky.tu)}-${ngayVNso(ky.den)}`
  function xuatChiTiet() {
    const tieuDe = ['Mã hoá đơn', 'Ngày giao', 'Khách hàng', 'Người lên đơn', 'Người giao', 'Sản phẩm', 'Đặt', 'Giao', 'Giá đặt', 'Giá bán', 'Thành tiền']
    const hang = hien.flatMap(({ h, don }) =>
      h.Dong.map((d) => [maHD(h.id), ngayVNso(h.Ngay), h.TenKhach, don?.TenNguoiTao ?? '', h.TenNguoiTao, d.Ten,
        h.TaiCho ? null : d.SoLuongDon, d.SoLuong, h.TaiCho ? null : d.GiaDon, d.DonGia, d.SoLuong * d.DonGia]))
    taiXlsx(`Chi tiet hoa don ${tenKy.replace(/\//g, '-')}`, 'Chi tiết hàng', tieuDe, hang)
  }
  const dem: Record<Loc, number> = {
    tat: tatCa.length,
    lech: tatCa.filter((x) => x.s.lech).length,
    baosai: tatCa.filter((x) => x.h.KhachBaoSai).length,
    taicho: tatCa.filter((x) => x.h.TaiCho).length,
    khonggiao: tatCa.filter((x) => x.h.KhongGiao).length,
  }
  const q = boDau(tim.trim())
  const hien = tatCa.filter(
    ({ h, s }) =>
      (loc === 'tat' || (loc === 'lech' && s.lech) || (loc === 'baosai' && h.KhachBaoSai) || (loc === 'taicho' && h.TaiCho) || (loc === 'khonggiao' && h.KhongGiao)) &&
      (!q || boDau(`${h.TenKhach} ${maHD(h.id)} ${h.BienSo} ${h.TenNguoiTao} ${nguoiLenDon(h.DonId) ?? ''}`).includes(q)),
  )
  const tong = hien.reduce((t, x) => t + x.tt.canTra, 0)

  return (
    <div className="man man-rong">
      <section className="the the-rong">
        <h2>Hoá đơn {ky.tu === ky.den ? hienNgay(ky.tu) : `${hienNgay(ky.tu)} – ${hienNgay(ky.den)}`}</h2>
        <div className="dai-chip" role="tablist">
          {KY.map((k) => (
            <button key={k} role="tab" aria-selected={ma === k} className={ma === k ? 'chip dang-chon' : 'chip'} onClick={() => setMa(k)}>{TEN_KY[k]}</button>
          ))}
          <button role="tab" aria-selected={ma === 'tuy'} className={ma === 'tuy' ? 'chip dang-chon' : 'chip'} onClick={() => setMa('tuy')}>Tuỳ chọn</button>
        </div>
        {ma === 'tuy' && (
          <div className="hang-ngay-2">
            <label>Từ<input type="date" value={tuyChon.tu} max={ngayVN()} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, tu: e.target.value })} /></label>
            <label>Đến<input type="date" value={tuyChon.den} max={ngayVN()} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, den: e.target.value })} /></label>
          </div>
        )}
        {quaDai && <p className="loi">{ky.tu > ky.den ? 'Ngày bắt đầu sau ngày kết thúc.' : 'Kỳ tối đa 93 ngày — chọn ngắn lại.'}</p>}
        <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm khách, mã HĐ, biển số, người giao, người lên đơn" aria-label="Tìm hoá đơn" />
        <div className="dai-chip">
          {(Object.keys(TEN_LOC) as Loc[]).map((l) => (
            <button key={l} className={loc === l ? 'chip dang-chon' : 'chip'} aria-pressed={loc === l} onClick={() => setLoc(l)}>
              {TEN_LOC[l]} ({dem[l]})
            </button>
          ))}
        </div>
        {loi && <p className="loi">{loi}</p>}
        {!ds && !loi && <p>Đang tải…</p>}
        {ds && hien.length === 0 && <p className="ghi-chu">Không có hoá đơn nào.</p>}
        {hien.length > 0 && <p className="ghi-chu">{hien.length} hoá đơn · khách cần trả {dinhDangSo(tong)}đ</p>}
        <div className="thanh-cong-cu">
          <NutCot ds={COT_HD} chon={chon} luu={luu} />
          <NutExcel cot={cot} ds={hien} tenFile={`Hoa don ${tenKy.replace(/\//g, '-')}`} tenSheet={`Hoá đơn ${tenKy}`} />
          <button type="button" className="nut-vien" disabled={hien.length === 0} onClick={xuatChiTiet}>⤓ Excel chi tiết hàng</button>
        </div>
        <div className="chi-may-tinh">
          <BangCot cot={cot} ds={hien} khoa={(x) => x.h.id} dongMo={mo} chonDong={(x) => setMo(mo === x.h.id ? null : x.h.id)} moRong={(x) => <ChiTiet h={x.h} />} />
        </div>
        <ul className="ds-nv chi-dien-thoai">
          {hien.map((x) => {
            const { h, s } = x
            const them = cot.filter((c) => !BO_TREN_THE.has(c.ma))
            return (
              <li key={h.id} className="dong-nv">
                <button className="dong-nv-dau" onClick={() => setMo(mo === h.id ? null : h.id)} aria-expanded={mo === h.id}>
                  <span>
                    <strong>{h.TenKhach}</strong>
                    <small className="the-cot">
                      {them.map((c) => {
                        const v = c.lay?.(x)
                        return v === '' || v == null ? null : (
                          <span key={c.ma}>{c.ten}: <b>{typeof v === 'number' ? dinhDangSo(v) : v}</b></span>
                        )
                      })}
                    </small>
                  </span>
                  <span className="hd-nhan">
                    {h.KhachBaoSai ? <span className="nhan-tt tt-KhongGiao">Khách báo sai</span>
                      : h.KhongGiao ? <span className="nhan-tt tt-KhongGiao">Không giao</span>
                      : s.lech ? <span className="nhan-tt tt-Moi">Lệch đơn</span>
                      : h.TaiCho ? <span className="nhan-tt tt-DaGan">Tại chỗ</span>
                      : <span className="nhan-tt tt-DaGiao">Đúng đơn</span>}
                  </span>
                </button>
                {mo === h.id && <ChiTiet h={h} />}
              </li>
            )
          })}
        </ul>
      </section>

      {bangSales.length > 0 && (
        <section className="the the-rong">
          <h2>Khách báo đơn ghi sai, theo người lên đơn</h2>
          <p className="ghi-chu">Tài xế đánh dấu khi khách nói đơn khác với điều khách đã đặt. Không tính bán tại chỗ.</p>
          <table className="bang-bc">
            <thead><tr><th>Người lên đơn</th><th>Đơn đã giao</th><th>Khách báo sai</th><th>%</th></tr></thead>
            <tbody>
              {bangSales.map((x) => (
                <tr key={x.ten}>
                  <td>{x.ten}</td>
                  <td>{dinhDangSo(x.soDon)}</td>
                  <td>{x.baoSai > 0 ? <button className="nut-chu" onClick={() => { setLoc('baosai'); setTim(x.ten) }}>{x.baoSai}</button> : 0}</td>
                  <td>{x.soDon ? ((x.baoSai / x.soDon) * 100).toFixed(1) : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
