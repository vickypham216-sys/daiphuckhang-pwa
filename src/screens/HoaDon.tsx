// Hoá đơn (Admin, Kế toán) — danh sách phiếu giao, bấm vào xem chi tiết kèm
// đơn đặt gốc để so: nhân viên lên đơn có đúng, tài xế giao có đúng đơn không.
// Bố cục kiểu KiotViet (10/12/2026): lọc bên trái, bảng có dòng tổng, mặc định tháng này.
import { useEffect, useMemo, useState } from 'react'
import { collection, doc, documentId, getDocs, query, where, type Timestamp } from 'firebase/firestore'
import { useQuyen } from '../lib/quyen'
import NutAnhHoaDon from '../components/NutAnhHoaDon'
import LichSuDon, { NhanDaSua, chuDaSua } from '../components/LichSuDon'
import AnhPhieu from '../components/AnhPhieu'
import GhiChuThem from '../components/GhiChuThem'
import SuaTienThu from '../components/SuaTienThu'
import SuaNgayHD from '../components/SuaNgayHD'
import { FormHuyHD, FormSuaHD } from '../components/SuaHoaDon'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { TEN_TRANG_THAI_DON, diemGiaoCua, hienNgay, ngayVN, type DonHang } from '../lib/donHang'
import { donTuHoaDon, moDonChep } from '../lib/chepDon'
import { TEN_KY, kyBaoCao, soNgay, type MaKy } from '../lib/baoCao'
import {
  TEN_LOC_TT, TEN_TT_HD, khopThanhToan, maDH, choVAT, ghiKhacNgay, maHoaDon, soSanh, thanhToanHD, theoNguoiLenDon, trangThaiHD,
  type HoaDon as HD, type LocThanhToan, type TrangThaiHD,
} from '../lib/hoaDon'
import { TEN_PTTT, type PTTT } from '../lib/dsDon'
import { tomTatXuatHD, type XuatHD } from '../lib/xuatHD'
import { boDau } from './DanhMuc'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import type { BanGhi } from './DanhMuc'
import FormGiao from './GiaoHang'
import { goi, loiMayChu } from '../lib/goiMayChu'
import type { TaiKhoanNhan } from '../lib/vietQR'
import type { DinhNghiaCot } from '../lib/cotBang'
import { taiXlsx } from '../lib/xuatExcel'

const KY: MaKy[] = ['homnay', 'homqua', '7ngay', 'thangnay', 'thangtruoc']
const TT_HD: TrangThaiHD[] = ['dung', 'lech', 'taikho', 'taicho', 'khonggiao', 'baosai']

/** Một dòng hoá đơn đã tính sẵn — dùng cho bảng, thẻ và Excel. */
interface DongHD {
  h: CoId<HD>
  s: ReturnType<typeof soSanh>
  tt: ReturnType<typeof thanhToanHD>
  /** Khách cần trả − đã trả, tính lúc giao (thu nợ về sau ghi theo khách, không theo hoá đơn). */
  conThu: number
  trangThai: TrangThaiHD
  ma: string
  don?: CoId<DonHang>
  kh?: CoId<BanGhi>
}
const ngayVNso = (n: string) => n.split('-').reverse().join('/')
const tongVo = (h: HD, k: 'VoThu' | 'NoVo' | 'CocVo') => (h.Vo ?? []).reduce((t, v) => t + v[k], 0)
const chuoi = (v: unknown) => (v == null ? '' : String(v))

/** Mặt hàng có giao — mỗi món một dòng trong bảng (22/12/2026). */
const dongBan = (h: HD) => h.Dong.filter((d) => d.SoLuong > 0)
const COT_HD: DinhNghiaCot<DongHD>[] = [
  { ma: 'maHD', ten: 'Mã hoá đơn', nhom: 'Hoá đơn', macDinh: true, lay: ({ ma }) => ma, nhan: ({ h }) => chuDaSua(h.SoLanSua) },
  { ma: 'daSua', ten: 'Số lần sửa', nhom: 'Hoá đơn', lay: ({ h }) => h.SoLanSua ?? 0 },
  { ma: 'soVat', ten: 'Hoá đơn VAT', nhom: 'Xuất hoá đơn', macDinh: true, themSau: true, lay: ({ h }) => h.HDVat?.So ?? (choVAT(h) ? 'Cần xuất' : '') },
  { ma: 'thoiGian', ten: 'Thời gian', nhom: 'Hoá đơn', macDinh: true, lay: ({ h }) => `${ngayVNso(h.Ngay)} ${ghiKhacNgay(h) ? '' : gio(h.GioMay)}`.trim() },
  { ma: 'maDH', ten: 'Mã đặt hàng', nhom: 'Hoá đơn', lay: ({ h, don }) => (h.DonId ? don?.MaDon ?? maDH(h.DonId) : '') },
  { ma: 'maKH', ten: 'Mã KH', nhom: 'Khách hàng', lay: ({ kh }) => chuoi(kh?.MaKH) },
  { ma: 'khach', ten: 'Khách hàng', nhom: 'Khách hàng', macDinh: true, lay: ({ h }) => h.TenKhach },
  { ma: 'dienThoai', ten: 'Điện thoại', nhom: 'Khách hàng', lay: ({ don, kh }) => don?.SoDienThoai ?? chuoi(kh?.SoDienThoai) },
  { ma: 'diaChi', ten: 'Địa chỉ', nhom: 'Khách hàng', lay: ({ h }) => h.DiaChi },
  { ma: 'khuVuc', ten: 'Khu vực', nhom: 'Khách hàng', lay: ({ kh }) => chuoi(kh?.KhuVuc) },
  { ma: 'xe', ten: 'Xe / chuyến', nhom: 'Giao hàng', lay: ({ h }) => (h.TaiKho ? h.BienSo : `${h.BienSo} · C${h.SoChuyen}`) },
  { ma: 'nguoiGiao', ten: 'Người giao', nhom: 'Giao hàng', lay: ({ h }) => h.TenNguoiTao },
  { ma: 'nguoiLenDon', ten: 'Người lên đơn', nhom: 'Đơn đặt', lay: ({ don }) => don?.TenNguoiTao ?? '' },
  { ma: 'hang', ten: 'Hàng hoá', nhom: 'Hoá đơn', layDong: ({ h }) => dongBan(h).map((d) => d.Ten) },
  { ma: 'slMon', ten: 'Số lượng', nhom: 'Hoá đơn', themSau: 'hang', layDong: ({ h }) => dongBan(h).map((d) => d.SoLuong) },
  { ma: 'donGia', ten: 'Đơn giá', nhom: 'Hoá đơn', themSau: 'hang', layDong: ({ h }) => dongBan(h).map((d) => d.DonGia) },
  { ma: 'thanhTienMon', ten: 'Thành tiền món', nhom: 'Hoá đơn', layDong: ({ h }) => dongBan(h).map((d) => d.SoLuong * d.DonGia) },
  { ma: 'soLuong', ten: 'Tổng SL giao', nhom: 'Hoá đơn', lay: ({ h }) => h.Dong.reduce((t, d) => t + d.SoLuong, 0) },
  { ma: 'tienDat', ten: 'Tiền theo đơn đặt', nhom: 'Đơn đặt', lay: ({ s }) => s.tienDat ?? null },
  { ma: 'tienHang', ten: 'Tổng tiền hàng', nhom: 'Tiền', macDinh: true, lay: ({ s }) => s.tienHang },
  { ma: 'giamGia', ten: 'Giảm giá', nhom: 'Tiền', lay: ({ h }) => h.Dong.reduce((t, d) => t + Math.max(0, d.GiaDon - d.DonGia) * d.SoLuong, 0) },
  { ma: 'tienCoc', ten: 'Tiền cọc vỏ', nhom: 'Tiền', lay: ({ h }) => h.TienCoc ?? 0 },
  { ma: 'canTra', ten: 'Khách cần trả', nhom: 'Tiền', lay: ({ tt }) => tt.canTra },
  { ma: 'tienMat', ten: 'Tiền mặt', nhom: 'Tiền', lay: ({ h }) => h.TT.TienMat },
  { ma: 'chuyenKhoan', ten: 'Chuyển khoản', nhom: 'Tiền', lay: ({ h }) => h.TT.ChuyenKhoan },
  { ma: 'ttCK', ten: 'Trạng thái CK', nhom: 'Tiền', lay: ({ h }) => (h.CK ? TEN_CK[h.CK.TrangThai] ?? '' : '') },
  { ma: 'daTra', ten: 'Khách đã trả', nhom: 'Tiền', macDinh: true, lay: ({ tt }) => tt.daTra },
  { ma: 'conThu', ten: 'Còn cần thu', nhom: 'Tiền', macDinh: true, lay: ({ conThu }) => conThu },
  { ma: 'ttVat', ten: 'Thông tin xuất VAT', nhom: 'Xuất hoá đơn', lay: ({ h, kh }) => [h.TTVat, kh ? tomTatXuatHD(kh as XuatHD) : null].filter(Boolean).join(' | ') },
  { ma: 'ngayVat', ten: 'Ngày HĐ VAT', nhom: 'Xuất hoá đơn', lay: ({ h }) => (h.HDVat ? ngayVNso(h.HDVat.Ngay) : '') },
  { ma: 'voThu', ten: 'Vỏ thu', nhom: 'Vỏ', lay: ({ h }) => tongVo(h, 'VoThu') },
  { ma: 'noVo', ten: 'Nợ vỏ', nhom: 'Vỏ', lay: ({ h }) => tongVo(h, 'NoVo') },
  { ma: 'cocVo', ten: 'Cọc vỏ', nhom: 'Vỏ', lay: ({ h }) => tongVo(h, 'CocVo') },
  { ma: 'trangThai', ten: 'Trạng thái', nhom: 'Hoá đơn', macDinh: true, lay: ({ trangThai }) => TEN_TT_HD[trangThai] },
  { ma: 'lyDoGiam', ten: 'Lý do đổi giá', nhom: 'Tiền', lay: ({ h }) => h.LyDoGiamGia ?? '' },
  { ma: 'lyDoKhac', ten: 'Lý do giao khác đơn', nhom: 'Giao hàng', lay: ({ h }) => h.LyDoGiaoThieu ?? '' },
  { ma: 'khachNoi', ten: 'Khách nói đã đặt', nhom: 'Đơn đặt', lay: ({ h }) => h.KhachNoiDaDat ?? '' },
  { ma: 'ttDuKien', ten: 'Thanh toán dự kiến', nhom: 'Đơn đặt', lay: ({ don }) => (don?.ThanhToanDuKien ? TEN_PTTT[don.ThanhToanDuKien as PTTT] ?? '' : '') },
  { ma: 'nhomKhach', ten: 'Nhóm khách', nhom: 'Khách hàng', lay: ({ kh }) => chuoi(kh?.Nhom) },
  { ma: 'tenXuatHD', ten: 'Tên xuất HĐ', nhom: 'Xuất hoá đơn', lay: ({ kh }) => chuoi(kh?.TenXuatHD) },
  { ma: 'mst', ten: 'Mã số thuế', nhom: 'Xuất hoá đơn', lay: ({ kh }) => chuoi(kh?.MaSoThue) },
  { ma: 'diaChiHD', ten: 'Địa chỉ xuất HĐ', nhom: 'Xuất hoá đơn', lay: ({ kh }) => chuoi(kh?.DiaChiXuatHD) },
  { ma: 'emailHD', ten: 'Email nhận HĐ', nhom: 'Xuất hoá đơn', lay: ({ kh }) => chuoi(kh?.EmailNhanHD) },
  { ma: 'ghiChuDon', ten: 'Ghi chú đơn', nhom: 'Đơn đặt', lay: ({ don }) => don?.GhiChu ?? '' },
]
// Cột được cộng ở dòng tổng.
const COT_TONG = new Set(['slMon', 'thanhTienMon', 'soLuong', 'tienDat', 'tienHang', 'giamGia', 'tienCoc', 'canTra', 'tienMat', 'chuyenKhoan', 'daTra', 'conThu', 'voThu', 'noVo', 'cocVo'])
const NHAN_TT: Record<TrangThaiHD, string> = { dung: 'tt-DaGiao', lech: 'tt-Moi', taikho: 'tt-DaGan', taicho: 'tt-DaGan', khonggiao: 'tt-KhongGiao', baosai: 'tt-KhongGiao' }

const gio = (ms?: number) =>
  ms ? new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : ''
const lucTs = (t: unknown) => {
  const ts = t as Timestamp | undefined
  return ts?.toDate
    ? ts.toDate().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
    : '—'
}
const TEN_CK: Record<string, string> = { ChoXacNhan: 'chờ kế toán xác nhận', DaXacNhan: 'đã xác nhận', KhongThay: 'KHÔNG THẤY tiền — chuyển sang nợ' }

function DonDat({ id, mo }: { id: string; mo: () => void }) {
  const d = useNgheMot<DonHang>(() => doc(db, 'DonHang', id), [id])
  if (d === undefined) return <p className="ghi-chu">Đang tải đơn đặt…</p>
  if (d === null) return <p className="loi">Không tìm thấy đơn đặt {maDH(id)}.</p>
  return (
    <div className="hd-khoi">
      <h3>Đơn đặt hàng <button type="button" className="nut-lien" onClick={mo}>{d.MaDon ?? maDH(id)}</button></h3>
      <dl className="hd-tt">
        <dt>Người lên đơn</dt><dd>{d.TenNguoiTao}</dd>
        <dt>Lúc tạo</dt><dd>{lucTs((d as unknown as { TaoLuc?: unknown }).TaoLuc)}</dd>
        <dt>Ngày giao</dt><dd>{hienNgay(d.NgayGiao)}</dd>
        {d.GhiChu && (<><dt>Ghi chú đơn</dt><dd>{d.GhiChu}</dd></>)}
        {d.GhiChuKhach && (<><dt>Ghi chú khách</dt><dd>{d.GhiChuKhach}</dd></>)}
      </dl>
      <LichSuDon loai="DonHang" id={id} d={d} />
    </div>
  )
}

/** Chi tiết đơn đặt hàng (mở từ "Mã đặt hàng" trong hoá đơn, 15/12/2026 — như KiotViet). */
function ChiTietDonDat({ id }: { id: string }) {
  const d = useNgheMot<DonHang>(() => doc(db, 'DonHang', id), [id])
  if (d === undefined) return <p className="ghi-chu">Đang tải đơn đặt…</p>
  if (d === null) return <p className="loi">Không tìm thấy đơn đặt {maDH(id)}.</p>
  const tong = d.Dong.reduce((t, x) => t + x.SoLuong * x.DonGia, 0)
  const tt = TEN_TRANG_THAI_DON[d.TrangThai] ?? d.TrangThai
  return (
    <div className="dong-nv-than">
      <p><span className={'nhan-tt tt-' + d.TrangThai}>{tt}</span>{d.LyDoHuy && <span className="ghi-chu"> · lý do huỷ: {d.LyDoHuy}</span>}</p>
      <dl className="hd-tt">
        <dt>Khách</dt><dd>{d.TenKhach}{diemGiaoCua(d).length > 0 && <small>🚚 Giao hộ: {diemGiaoCua(d).map((x) => x.Ten).join(', ')}</small>}{d.SoDienThoai && <small>📞 {d.SoDienThoai}</small>}{d.DiaChi && <small>📍 {d.DiaChi}</small>}</dd>
        <dt>Người lên đơn</dt><dd>{d.TenNguoiTao}</dd>
        {d.NguoiNhanDat && (<><dt>Người nhận đặt</dt><dd>{d.NguoiNhanDat}</dd></>)}
        {d.KenhBan && (<><dt>Kênh bán</dt><dd>{d.KenhBan}</dd></>)}
        <dt>Lúc tạo</dt><dd>{lucTs((d as unknown as { TaoLuc?: unknown }).TaoLuc)}</dd>
        <dt>Ngày giao</dt><dd>{hienNgay(d.NgayGiao)}</dd>
        {(d.XeGan || d.XeDuKien) && (<><dt>Xe</dt><dd>{d.XeGan ?? `${d.XeDuKien!.BienSo} (dự kiến)`}</dd></>)}
        {d.ThanhToanDuKien && (<><dt>Thanh toán dự kiến</dt><dd>{TEN_PTTT[d.ThanhToanDuKien as PTTT] ?? d.ThanhToanDuKien}</dd></>)}
        {d.GhiChu && (<><dt>Ghi chú đơn</dt><dd>{d.GhiChu}</dd></>)}
        {d.GhiChuKhach && (<><dt>Ghi chú khách</dt><dd>{d.GhiChuKhach}</dd></>)}
      </dl>
      <div className="bang-cuon">
        <table className="bang-bc bang-hd">
          <thead><tr><th>Sản phẩm</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
          <tbody>
            {d.Dong.map((x) => (
              <tr key={x.SanPhamId}>
                <td>{x.Ten}<small>{x.DonVi.toLowerCase()}</small></td>
                <td>{x.SoLuong}</td>
                <td>{dinhDangSo(x.DonGia)}</td>
                <td>{dinhDangSo(x.SoLuong * x.DonGia)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="hd-tien">
        <dt>Tổng SL</dt><dd>{dinhDangSo(d.Dong.reduce((t, x) => t + x.SoLuong, 0))}</dd>
        <dt>Tổng tiền hàng</dt><dd><strong>{dinhDangSo(tong)}</strong></dd>
      </dl>
      <LichSuDon loai="DonHang" id={id} d={d} />
    </div>
  )
}

/** Ký nhận + gửi ảnh hoá đơn (15/12/2026). */
function KyNhanHD({ h, ma }: { h: CoId<HD>; ma: string }) {
  const ky = useNgheMot<{ Anh: string }>(() => (h.KyNhan ? doc(db, 'ChuKy', h.id) : null), [h.id, h.KyNhan])
  return (
    <div className="hd-khoi">
      <h3>Khách ký nhận</h3>
      {h.KyNhan ? (ky ? <img className="hd-chu-ky" src={ky.Anh} alt="Chữ ký khách" /> : <p className="ghi-chu">{ky === null ? 'Chưa thấy ảnh chữ ký (máy tài xế chưa gửi lên?).' : 'Đang tải chữ ký…'}</p>)
        : <p className="ghi-chu">{h.LyDoKhongKy ? `Không ký — ${h.LyDoKhongKy}` : 'Khách không ký.'}</p>}
      <div className="hang-nut"><NutAnhHoaDon id={h.id} h={h} ma={ma} nho /></div>
    </div>
  )
}

/** Số hoá đơn VAT (22/12/2026): kế toán xuất bên phần mềm HĐĐT rồi ghi số vào đây. */
function KhoiVAT({ h, xuat }: { h: CoId<HD>; xuat: string | null }) {
  const { co } = useQuyen()
  const duocGhi = co('ketoan') && !h.KhongGiao
  const duocDau = !h.KhongGiao && !h.HDVat && (co('ketoan') || (h.TaiKho === true && co('xuatkho')))
  const [suaTT, setSuaTT] = useState(false)
  const [tt, setTT] = useState('')
  const [sua, setSua] = useState(false)
  const [so, setSo] = useState('')
  const [ngay, setNgay] = useState(ngayVN())
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function luu(soMoi: string) {
    if (soMoi === '' && !confirm(`Xoá số hoá đơn VAT ${h.HDVat?.So}?`)) return
    setLoi(null); setBan(true)
    try { await goi('ghiHoaDonVAT', { PhieuId: h.id, So: soMoi, Ngay: ngay }); setSua(false) } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  async function dau(can: boolean, ttMoi: string | null) {
    setLoi(null); setBan(true)
    try { await goi('danhDauVAT', { PhieuId: h.id, CanVAT: can, TTVat: ttMoi }); setSuaTT(false) } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  return (
    <div className="hd-khoi">
      <h3>Hoá đơn VAT</h3>
      <p className={h.HDVat ? '' : 'ghi-chu'}>{h.HDVat ? <><b>{h.HDVat.So}</b> · {hienNgay(h.HDVat.Ngay)}{h.HDVat.TenNguoi ? ` · ${h.HDVat.TenNguoi} ghi` : ''}</> : choVAT(h) ? <b className="so-am">Khách cần VAT — chưa xuất.</b> : 'Chưa xuất.'}</p>
      {xuat && <p className="ghi-chu">Thông tin xuất (hồ sơ khách): {xuat}</p>}
      {h.TTVat && !suaTT && <p>Thông tin khách đưa: {h.TTVat}</p>}
      {duocDau && <label className="o-tick"><input type="checkbox" checked={h.CanVAT === true} disabled={ban} onChange={(e) => {
        if (!e.target.checked && h.TTVat && !confirm('Bỏ dấu cần VAT? Thông tin xuất đã ghi cũng bị xoá.')) return
        dau(e.target.checked, null)
      }} />Khách cần lấy hoá đơn VAT</label>}
      {duocDau && h.CanVAT && !suaTT && <button className="nut-vien dh-nho" onClick={() => { setTT(h.TTVat ?? ''); setSuaTT(true) }}>{h.TTVat ? 'Sửa thông tin xuất' : '+ Thông tin xuất VAT'}</button>}
      {duocDau && h.CanVAT && suaTT && <div className="form-dm">
        <label>Thông tin xuất VAT<textarea rows={2} maxLength={300} value={tt} onChange={(e) => setTT(e.target.value)} placeholder="Tên công ty, mã số thuế, địa chỉ, email" /></label>
        <div className="hang-nut"><button disabled={ban} onClick={() => dau(true, tt)}>Lưu thông tin</button><button className="nut-vien" disabled={ban} onClick={() => setSuaTT(false)}>Thôi</button></div>
      </div>}
      {duocGhi && !sua && <div className="hang-nut">
        <button className="nut-vien dh-nho" onClick={() => { setSo(h.HDVat?.So ?? ''); setNgay(h.HDVat?.Ngay ?? ngayVN()); setSua(true) }}>{h.HDVat ? 'Sửa số VAT' : '+ Ghi số VAT'}</button>
        {h.HDVat && <button className="nut-vien dh-nho" disabled={ban} onClick={() => luu('')}>Xoá</button>}
      </div>}
      {duocGhi && sua && <div className="form-dm">
        <label>Số hoá đơn VAT<input value={so} maxLength={30} onChange={(e) => setSo(e.target.value)} placeholder="VD: 1C26TDP 00000123" /></label>
        <label>Ngày hoá đơn VAT<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
        <div className="hang-nut">
          <button disabled={ban || !so.trim()} onClick={() => luu(so.trim())}>{ban ? 'Đang lưu…' : 'Lưu số VAT'}</button>
          <button className="nut-vien" disabled={ban} onClick={() => setSua(false)}>Thôi</button>
        </div>
      </div>}
      {loi && <p className="loi" role="alert">{loi}</p>}
    </div>
  )
}

/** Form bán tại kho — chỉ tải danh mục, khách, tồn khi mở. */
function TaoHoaDon({ uid, tenToi, khach, xong, daTao, huy }: { uid: string; tenToi: string; khach: CoId<BanGhi>[] | null; xong: (t: string) => void; daTao: (id: string, ngay: string) => void; huy: () => void }) {
  const { ds: sp, loi } = useNghe<BanGhi>(() => collection(db, 'SanPham'), [])
  const { ds: ton } = useNghe<{ Day?: number }>(() => collection(db, 'TonKho'), [])
  const tk = useNgheMot<TaiKhoanNhan>(() => doc(db, 'CaiDat', 'ThanhToan'), [])
  if (loi) return <p className="loi">{loi}</p>
  if (!sp || !ton || !khach) return <p className="ghi-chu">Đang tải…</p>
  const xep = [...sp].sort((a, b) => String(a.Ten).localeCompare(String(b.Ten), 'vi'))
  return <FormGiao uid={uid} tenToi={tenToi} sanPham={xep} khach={khach.filter((k) => k.TrangThai !== 'Inactive')} conTrenXe={Object.fromEntries(ton.map((t) => [t.id, t.Day ?? 0]))}
    tuDo tk={tk} xong={xong} banKho={daTao} huy={huy} />
}

function ChiTiet({ h, kh, don, moDon, uid, tenToi, baoTin }: { h: CoId<HD>; kh?: BanGhi; don?: CoId<DonHang>; moDon: (id: string) => void; uid: string; tenToi: string; baoTin: (t: string) => void }) {
  const { co } = useQuyen()
  // Sửa / huỷ hoá đơn (17/12/2026) — quyền 'suahd' / 'huyhd'.
  const [che, setChe] = useState<'sua' | 'tien' | 'ngay' | 'huy' | null>(null)
  const xong = (t: string) => { setChe(null); if (t) baoTin(t) }
  const xuat = kh ? tomTatXuatHD(kh as XuatHD) : null
  const s = soSanh(h)
  const tt = thanhToanHD(h, s.tienHang)
  return (
    <div className="dong-nv-than">
      <dl className="hd-tt">
        <dt>Khách</dt><dd>{h.TenKhach}{diemGiaoCua(h).length > 0 && <small>🚚 Giao hộ: {diemGiaoCua(h).map((x) => x.Ten).join(', ')}</small>}{h.DiaChi && <small>📍 {h.DiaChi}</small>}</dd>
        <dt>{h.TaiKho ? 'Người bán' : 'Người giao'}</dt><dd>{h.TenNguoiTao}</dd>
        {!h.TaiKho && <><dt>Xe</dt><dd>{h.BienSo} · C{h.SoChuyen}</dd></>}
        <dt>{h.TaiKho ? 'Ngày bán' : 'Ngày giao'}</dt><dd>{hienNgay(h.Ngay)} {ghiKhacNgay(h) ? <small>ghi lúc {gio(h.GioMay)} {hienNgay(ngayVN(0, new Date(h.GioMay!)))}</small> : gio(h.GioMay)}</dd>
        <dt>Mã đặt hàng</dt><dd>{h.DonId && !h.TaiCho
          ? <button type="button" className="nut-lien" onClick={() => moDon(h.DonId!)}>{don?.MaDon ?? maDH(h.DonId)}</button>
          : <span className="ghi-chu">— {h.TaiKho ? 'bán tại kho' : 'bán tại chỗ'}</span>}</dd>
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
              {/* Ghi rõ "SL đvt × giá" (Vicky 18/12/2026). */}
              <span className={d.lechSL ? 'o-lech' : ''}>
                {h.TaiCho || !d.lechSL ? d.SoLuong : `Đặt ${d.SoLuongDon} → giao ${d.SoLuong}`} {d.DonVi.toLowerCase()}
              </span>
              {' × '}
              <span className={d.lechGia ? 'o-lech' : ''}>
                {dinhDangSo(d.DonGia)}{d.lechGia && ` (giá đơn ${dinhDangSo(d.GiaDon)})`}
              </span>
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
              <th>{h.TaiKho ? 'Số lượng' : 'Giao'}</th>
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
      {(h.Vo ?? []).length > 0 && (
        <p className="hd-vo">
          <b>Vỏ:</b> {h.Vo.map((v) => [v.SanPhamId === 'VO' ? `thu ${v.VoThu}` : `${v.Ten} thu ${v.VoThu}`, v.NoVo ? `nợ ${v.NoVo}` : '', v.CocVo ? `cọc ${v.CocVo}` : '', (v as { TraNoVo?: number }).TraNoVo ? `trừ nợ ${(v as { TraNoVo?: number }).TraNoVo}` : '', (v as { HoanCocVo?: number }).HoanCocVo ? `hoàn cọc ${(v as { HoanCocVo?: number }).HoanCocVo}` : ''].filter(Boolean).join(', ')).join(' · ')}
        </p>
      )}

      {(h.LyDoGiaoThieu && !h.KhongGiao) && <p className="ghi-chu">Lý do giao khác đơn: {h.LyDoGiaoThieu}</p>}
      {h.LyDoGiamGia && <p className="ghi-chu">Lý do đổi giá: {h.LyDoGiamGia}</p>}

      <dl className="hd-tien">
        {s.tienDat != null && s.tienDat !== s.tienHang && (<><dt>Tiền theo đơn đặt</dt><dd>{dinhDangSo(s.tienDat)}</dd></>)}
        <dt>Tổng tiền hàng</dt><dd>{dinhDangSo(s.tienHang)}</dd>
        {(h.TienCoc ?? 0) !== 0 && (<><dt>{h.TienCoc! > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ'}</dt><dd>{dinhDangSo(h.TienCoc!)}</dd></>)}
        <dt>Khách cần trả</dt><dd><strong>{dinhDangSo(tt.canTra)}</strong></dd>
        {h.TT.TienMat > 0 && (<><dt>Tiền mặt</dt><dd>{dinhDangSo(h.TT.TienMat)}</dd></>)}
        {h.TT.ChuyenKhoan > 0 && (<><dt>Chuyển khoản<small>{TEN_CK[h.CK?.TrangThai ?? ''] ?? ''}</small></dt><dd>{dinhDangSo(h.TT.ChuyenKhoan)}</dd></>)}
        {tt.ghiNo > 0 && (<><dt>Ghi nợ</dt><dd>{dinhDangSo(tt.ghiNo)}</dd></>)}
      </dl>

      {h.TT.GhiNo < 0 && <p className="ghi-chu">Khách trả dư {dinhDangSo(-h.TT.GhiNo)}đ — đã trừ vào công nợ.</p>}
      <LichSuDon loai="PhieuGiao" id={h.id} d={h} />

      {(co('suahd') || co('huyhd') || co('donhang')) && !che && (
        <div className="hang-nut">
          {co('donhang') && <button onClick={() => moDonChep(donTuHoaDon(h, maHoaDon(h.id, don?.MaDon, h.MaHD), kh))}>Sao chép thành đơn mới</button>}
          {co('suahd') && !h.KhongGiao && <button className="nut-vien" onClick={() => setChe('sua')}>Sửa hoá đơn</button>}
          {co('suahd') && !h.KhongGiao && <button className="nut-vien" onClick={() => setChe('tien')}>Sửa tiền thu</button>}
          {co('suahd') && !h.KhongGiao && !h.TaiKho && <button className="nut-vien" onClick={() => setChe('ngay')}>Sửa ngày</button>}
          {co('huyhd') && <button className="nut-vien nut-nguy-vien" onClick={() => setChe('huy')}>Huỷ hoá đơn</button>}
        </div>
      )}
      {che && h.HDVat && <p className="canh-bao">Đã xuất hoá đơn VAT {h.HDVat.So} — sửa / huỷ ở đây xong, báo kế toán điều chỉnh bên hoá đơn VAT.</p>}
      {che === 'sua' && <FormSuaHD key={h.id} h={h} dong={xong} />}
      {che === 'tien' && <SuaTienThu key={h.id} loai="PhieuGiao" id={h.id} dong={xong} />}
      {che === 'ngay' && <SuaNgayHD key={h.id} h={h} dong={xong} />}
      {che === 'huy' && <FormHuyHD key={h.id} h={h} dong={xong} />}

      {!h.KhongGiao && <KyNhanHD h={h} ma={maHoaDon(h.id, don?.MaDon, h.MaHD)} />}

      {!h.KhongGiao && (
        <div className="hd-khoi">
          <h3>Ảnh phiếu giao</h3>
          <AnhPhieu key={h.id} phieuId={h.id} ten={`${h.TenKhach} · ${h.Ngay}`} tenToi={tenToi} duocThem={h.TaoBoi === uid || co('xuatkho') || co('suahd') || co('ketoan')} />
        </div>
      )}

      <KhoiVAT key={'vat' + h.id} h={h} xuat={xuat} />

      <GhiChuThem noi="PhieuGiao" id={h.id} kem={h.DonId ?? null} uid={uid} tenToi={tenToi} coGhi={co('baocao') || co('ketoan') || co('suahd')} />

      {h.TaiCho || !h.DonId ? (
        <p className="ghi-chu">{h.TaiKho ? 'Bán tại kho: khách tới mua trực tiếp, không có đơn đặt trước.' : 'Bán tại chỗ: tài xế tạo trên đường, không có đơn đặt trước.'}</p>
      ) : (
        <DonDat id={h.DonId} mo={() => moDon(h.DonId!)} />
      )}
    </div>
  )
}

export default function HoaDon({ uid, tenToi, chiTaiKho = false, moTao = false }: { uid: string; tenToi: string; chiTaiKho?: boolean; moTao?: boolean }) {
  const duocBan = useQuyen().co('xuatkho')
  const [tao, setTao] = useState(moTao && duocBan)
  const [locVat, setLocVat] = useState<'' | 'can' | 'co' | 'chua'>('')
  const [ma, setMa] = useState<MaKy | 'tuy'>('thangnay')
  const [tuyChon, setTuyChon] = useState(() => kyBaoCao('7ngay'))
  const [ttChon, setTtChon] = useState<TrangThaiHD[]>(TT_HD)
  const [locTT, setLocTT] = useState<LocThanhToan>('')
  const [xe, setXe] = useState('')
  const [nguoiGiao, setNguoiGiao] = useState('')
  const [nguoiLen, setNguoiLen] = useState('')
  const [khuVuc, setKhuVuc] = useState('')
  const [tim, setTim] = useState('')
  const [moLoc, setMoLoc] = useState(false)
  const [mo, setMo] = useState<string | null>(null)
  const [xemDon, setXemDon] = useState<string | null>(null)
  useEffect(() => {
    // Esc: đóng chi tiết đơn đặt trước, rồi mới tới hoá đơn.
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setXemDon((x) => { if (!x) { setMo(null); setMoLoc(false) } return null }) } }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])
  const ky = ma === 'tuy' ? tuyChon : kyBaoCao(ma)
  const quaDai = soNgay(ky.tu, ky.den) > 93 || ky.tu > ky.den

  const { ds: dsGoc, loi } = useNghe<HD>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', ky.tu), where('Ngay', '<=', quaDai ? ky.tu : ky.den)),
    [ky.tu, ky.den, quaDai],
  )
  const ds = useMemo(() => (dsGoc && chiTaiKho ? dsGoc.filter((h) => h.TaiKho) : dsGoc), [dsGoc, chiTaiKho])
  // Đơn đặt trong kỳ — để biết mã đơn, ai lên đơn, SĐT, ghi chú.
  const { ds: don } = useNghe<DonHang>(
    () => query(collection(db, 'DonHang'), where('NgayGiao', '>=', ky.tu), where('NgayGiao', '<=', quaDai ? ky.tu : ky.den)),
    [ky.tu, ky.den, quaDai],
  )
  const { ds: khach } = useNghe<BanGhi>(() => collection(db, 'KhachHang'), [])
  // Đơn giao trễ (ngày giao hẹn nằm ngoài kỳ) không có trong truy vấn trên → đọc thêm theo id.
  const [donThem, setDonThem] = useState<CoId<DonHang>[]>([])
  const thieu = useMemo(() => {
    if (!ds || !don) return ''
    const co = new Set(don.map((d) => d.id))
    return [...new Set(ds.map((h) => h.DonId).filter((x): x is string => !!x && !co.has(x)))].sort().join(',')
  }, [ds, don])
  useEffect(() => {
    if (!thieu) return
    let huy = false
    const ids = thieu.split(',')
    const lo: string[][] = []
    for (let i = 0; i < ids.length; i += 30) lo.push(ids.slice(i, i + 30))
    Promise.all(lo.map((l) => getDocs(query(collection(db, 'DonHang'), where(documentId(), 'in', l)))))
      .then((kq) => { if (!huy) setDonThem(kq.flatMap((s) => s.docs.map((x) => ({ ...(x.data() as DonHang), id: x.id })))) })
      .catch(() => { /* thiếu mã đơn thì hiện mã cũ, không chặn màn */ })
    return () => { huy = true }
  }, [thieu])
  const donTheoId = useMemo(() => new Map([...donThem, ...(don ?? [])].map((d) => [d.id, d])), [don, donThem])
  const khTheoId = useMemo(() => new Map((khach ?? []).map((k) => [k.id, k])), [khach])
  const nguoiLenDon = useMemo(() => (id: string | null) => (id ? donTheoId.get(id)?.TenNguoiTao : undefined), [donTheoId])
  const bangSales = useMemo(() => theoNguoiLenDon(ds ?? [], nguoiLenDon), [ds, nguoiLenDon])

  const tatCa = useMemo(
    () =>
      (ds ?? [])
        .map((h): DongHD => {
          const s = soSanh(h)
          const tt = thanhToanHD(h, s.tienHang)
          const d = h.DonId ? donTheoId.get(h.DonId) : undefined
          return {
            h, s, tt, don: d,
            conThu: Math.max(0, tt.canTra - tt.daTra),
            trangThai: trangThaiHD(h, s.lech),
            ma: maHoaDon(h.id, d?.MaDon, h.MaHD),
            kh: h.KhachHangId ? khTheoId.get(h.KhachHangId) : undefined,
          }
        })
        .sort((a, b) => b.h.Ngay.localeCompare(a.h.Ngay) || (b.h.GioMay ?? 0) - (a.h.GioMay ?? 0)),
    [ds, donTheoId, khTheoId],
  )
  const { cot, chon, luu } = useCot('hoadon', COT_HD)
  const tenKy = ky.tu === ky.den ? ngayVNso(ky.tu) : `${ngayVNso(ky.tu)}-${ngayVNso(ky.den)}`
  const duyNhat = (f: (x: DongHD) => string | undefined) =>
    [...new Set(tatCa.map(f).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'vi'))
  const dsXe = duyNhat((x) => x.h.BienSo)
  const dsNguoiGiao = duyNhat((x) => x.h.TenNguoiTao)
  const dsNguoiLen = duyNhat((x) => x.don?.TenNguoiTao)
  const dsKhuVuc = duyNhat((x) => (x.kh?.KhuVuc ? String(x.kh.KhuVuc) : undefined))

  const q = boDau(tim.trim())
  // Lọc mọi thứ trừ trạng thái → đếm số bên cạnh mỗi ô trạng thái.
  const quaLocKhac = tatCa.filter(
    (x) =>
      khopThanhToan(x.h, x.conThu, locTT) &&
      (!locVat || (locVat === 'can' ? choVAT(x.h) : locVat === 'co' ? !!x.h.HDVat : !x.h.HDVat && !x.h.KhongGiao)) &&
      (!xe || x.h.BienSo === xe) &&
      (!nguoiGiao || x.h.TenNguoiTao === nguoiGiao) &&
      (!nguoiLen || x.don?.TenNguoiTao === nguoiLen) &&
      (!khuVuc || String(x.kh?.KhuVuc ?? '') === khuVuc) &&
      (!q || boDau(`${x.ma} ${x.don?.MaDon ?? ''} ${chuoi(x.kh?.MaKH)} ${x.h.TenKhach} ${x.don?.SoDienThoai ?? ''} ${x.h.BienSo} ${x.h.TenNguoiTao} ${x.don?.TenNguoiTao ?? ''} ${x.h.HDVat?.So ?? ''}`).includes(q)),
  )
  const hien = quaLocKhac.filter((x) => ttChon.includes(x.trangThai))
  const doiTT = (t: TrangThaiHD) => setTtChon((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))
  const coLocPhu = locTT || locVat || xe || nguoiGiao || nguoiLen || khuVuc || ttChon.length !== TT_HD.length
  const xoaLoc = () => { setLocTT(''); setLocVat(''); setXe(''); setNguoiGiao(''); setNguoiLen(''); setKhuVuc(''); setTtChon(TT_HD) }
  const tongCot = (c: DinhNghiaCot<DongHD>) =>
    COT_TONG.has(c.ma) ? hien.reduce((t, x) => t + (c.layDong ? c.layDong(x).reduce<number>((a, v) => a + (Number(v) || 0), 0) : Number(c.lay?.(x)) || 0), 0) : null

  function xuatChiTiet() {
    const tieuDe = ['Mã hoá đơn', 'Ngày giao', 'Khách hàng', 'Người lên đơn', 'Người giao', 'Sản phẩm', 'Đặt', 'Giao', 'Giá đặt', 'Giá bán', 'Thành tiền']
    const hang = hien.flatMap(({ h, don, ma: m }) =>
      h.Dong.map((d) => [m, ngayVNso(h.Ngay), h.TenKhach, don?.TenNguoiTao ?? '', h.TenNguoiTao, d.Ten,
        h.TaiCho ? null : d.SoLuongDon, d.SoLuong, h.TaiCho ? null : d.GiaDon, d.DonGia, d.SoLuong * d.DonGia]))
    taiXlsx(`Chi tiet hoa don ${tenKy.replace(/\//g, '-')}`, 'Chi tiết hàng', tieuDe, hang)
  }
  const chon1 = (nhan: string, v: string, dat: (v: string) => void, ds2: string[]) =>
    ds2.length > 1 && (
      <label className="dh-loc-o">
        <span>{nhan}</span>
        <select value={v} onChange={(e) => dat(e.target.value)}>
          <option value="">Tất cả</option>
          {ds2.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    )
  const soLocPhu = [locTT, locVat, xe, nguoiGiao, nguoiLen, khuVuc].filter(Boolean).length + (ttChon.length !== TT_HD.length ? 1 : 0)
  const dangMo = mo ? tatCa.find((x) => x.h.id === mo) : undefined
  const [tinHD, setTinHD] = useState<string | null>(null)
  const soChoVat = tatCa.filter((x) => choVAT(x.h)).length
  const tongHang = hien.reduce((t, x) => t + x.s.tienHang, 0)
  const tongDaTra = hien.reduce((t, x) => t + x.tt.daTra, 0)
  const tongConThu = hien.reduce((t, x) => t + x.conThu, 0)
  // Thẻ điện thoại: dòng 2 = mã · ngày + các cột đã chọn (trừ cột đã có trên dòng 1).
  const phuThe = (x: DongHD) => cot
    .filter((c) => !['khach', 'trangThai', 'tienHang', 'maHD', 'thoiGian', 'soVat'].includes(c.ma))
    .map((c) => { const v = c.lay?.(x); return v === '' || v == null ? null : `${c.ten}: ${typeof v === 'number' ? dinhDangSo(v) : v}` })
    .filter(Boolean)

  const chonKy = (
    <>
      <select value={ma} onChange={(e) => setMa(e.target.value as MaKy | 'tuy')} aria-label="Thời gian">
        {KY.map((k) => <option key={k} value={k}>{TEN_KY[k]}</option>)}
        <option value="tuy">Tuỳ chỉnh…</option>
      </select>
      {ma === 'tuy' && (
        <div className="dh2-ngay">
          <input type="date" aria-label="Từ ngày" value={tuyChon.tu} max={ngayVN()} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, tu: e.target.value })} />
          <input type="date" aria-label="Đến ngày" value={tuyChon.den} max={ngayVN()} onChange={(e) => e.target.value && setTuyChon({ ...tuyChon, den: e.target.value })} />
        </div>
      )}
      {quaDai && <p className="loi dh-goi-y">{ky.tu > ky.den ? 'Ngày bắt đầu sau ngày kết thúc.' : 'Tối đa 93 ngày — chọn ngắn lại.'}</p>}
    </>
  )

  return (
    <>
      <div className="man man-rong dh2 hd2">
        {/* Cột lọc trái kiểu KiotViet — bản gọn như Đặt hàng (10/12/2026). Điện thoại: bảng trượt qua nút "Bộ lọc". */}
        {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
        <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label="Bộ lọc hoá đơn">
          <div className="dh2-trai-dau chi-dien-thoai">
            <b>Bộ lọc</b>
            <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
          </div>
          {/* Điện thoại: ô thời gian nằm ngay dưới ô tìm, không lặp lại ở đây. */}
          <details className="dh2-nhom chi-may-tinh" open>
            <summary>Thời gian</summary>
            {chonKy}
          </details>
          <details className="dh2-nhom" open>
            <summary>Trạng thái hoá đơn</summary>
            {TT_HD.filter((t) => !chiTaiKho || t === 'taikho').map((t) => (
              <label key={t} className="dh2-o-tt">
                <input type="checkbox" checked={ttChon.includes(t)} onChange={() => doiTT(t)} />
                <span>{TEN_TT_HD[t]}</span><em>{quaLocKhac.filter((x) => x.trangThai === t).length}</em>
              </label>
            ))}
          </details>
          <details className="dh2-nhom" open>
            <summary>Lọc thêm{soLocPhu ? ` (${soLocPhu})` : ''}</summary>
            <label className="dh-loc-o">
              <span>Thanh toán</span>
              <select value={locTT} onChange={(e) => setLocTT(e.target.value as LocThanhToan)}>
                {(Object.keys(TEN_LOC_TT) as LocThanhToan[]).map((k) => <option key={k} value={k}>{TEN_LOC_TT[k]}</option>)}
              </select>
            </label>
            <label className="dh-loc-o">
              <span>Hoá đơn VAT</span>
              <select value={locVat} onChange={(e) => setLocVat(e.target.value as typeof locVat)}>
                <option value="">Tất cả</option><option value="can">Khách cần, chưa xuất</option><option value="co">Đã xuất VAT</option><option value="chua">Chưa xuất VAT</option>
              </select>
            </label>
            {chon1('Xe giao', xe, setXe, dsXe)}
            {chon1('Người giao', nguoiGiao, setNguoiGiao, dsNguoiGiao)}
            {chon1('Người lên đơn', nguoiLen, setNguoiLen, dsNguoiLen)}
            {chon1('Khu vực', khuVuc, setKhuVuc, dsKhuVuc)}
            {coLocPhu && <button className="nut-chu dh2-bo-loc" onClick={xoaLoc}>Bỏ lọc</button>}
          </details>
          <div className="dh2-trai-cuoi chi-dien-thoai">
            <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {hien.length} hoá đơn</button>
          </div>
        </aside>

        <div className="dh2-phai">
          <section className="the the-rong dh2-dau">
            <div className="dh2-hang">
              <label className="dh2-tim">
                <span className="an-chu">Tìm hoá đơn</span>
                <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Mã HĐ, mã KH, tên khách, SĐT, xe, số VAT" />
              </label>
              <div className="hd-ky chi-dien-thoai">{chonKy}</div>
              <div className="dh2-nut hd-nut">
                {duocBan && !tao && <button className="dh-nho dh-tao" onClick={() => { setTinHD(null); setTao(true) }}>+ Tạo hoá đơn</button>}
                <button className={'nut-vien dh-nho chi-dien-thoai' + (soLocPhu ? ' dang-loc' : '')} onClick={() => setMoLoc(true)}>
                  Bộ lọc{soLocPhu ? ` (${soLocPhu})` : ''}
                </button>
                <span className="chi-may-tinh-flex hd2-xuat">
                  <NutExcel cot={cot} ds={hien} tenFile={`Hoa don ${tenKy.replace(/\//g, '-')}`} tenSheet={`Hoá đơn ${tenKy}`} />
                  <button type="button" className="nut-vien dh-nho" disabled={hien.length === 0} onClick={xuatChiTiet} title="Mỗi dòng hàng một dòng Excel">⤓ Chi tiết hàng</button>
                </span>
                <NutCot ds={COT_HD} chon={chon} luu={luu} />
              </div>
            </div>
          </section>

          {tao && (
            <section className="the the-rong">
              <TaoHoaDon uid={uid} tenToi={tenToi} khach={khach} xong={setTinHD} huy={() => setTao(false)}
                daTao={(id, ngay) => { setTao(false); xoaLoc(); setTim(''); if (ngay < ky.tu || ngay > ky.den) { if (ngay.slice(0, 7) === ngayVN().slice(0, 7)) setMa('thangnay'); else { setTuyChon({ tu: ngay, den: ngayVN() }); setMa('tuy') } } setMo(id) }} />
            </section>
          )}
          <section className="the the-rong dh2-bang">
            <div className="dh2-tom">
              <span>
                <b>{hien.length}</b> hoá đơn · {ky.tu === ky.den ? hienNgay(ky.tu) : `${hienNgay(ky.tu)} – ${hienNgay(ky.den)}`} · tiền hàng <b>{dinhDangSo(tongHang)}đ</b> · đã trả {dinhDangSo(tongDaTra)}đ · còn cần thu <b className={tongConThu > 0 ? 'so-am' : ''}>{dinhDangSo(tongConThu)}đ</b>
              </span>
              {(soChoVat > 0 || locVat === 'can') && <button type="button" className={'chip' + (locVat === 'can' ? ' dang-chon' : '')} aria-pressed={locVat === 'can'} onClick={() => setLocVat(locVat === 'can' ? '' : 'can')}>🧾 {soChoVat} cần xuất VAT</button>}
            </div>
            {loi && <p className="loi">{loi}</p>}
            {!ds && !loi && <p>Đang tải…</p>}
            {ds && hien.length === 0 && (tatCa.length > 0
              ? <p className="ghi-chu">Không có hoá đơn nào khớp ô tìm / bộ lọc. <button type="button" className="nut-lien" onClick={() => { setTim(''); xoaLoc() }}>Bỏ tìm và lọc</button></p>
              : !quaDai && <div className="hd-trong">
                <p className="ghi-chu">Chưa có hoá đơn nào {ky.tu === ky.den ? `ngày ${hienNgay(ky.tu)}` : `từ ${hienNgay(ky.tu)} đến ${hienNgay(ky.den)}`}. Xem thời gian khác:</p>
                <div className="hang-nut nho">{(['7ngay', 'thangtruoc'] as const).filter((k) => k !== ma).map((k) => <button key={k} type="button" className="nut-vien" onClick={() => setMa(k)}>{TEN_KY[k]}</button>)}</div>
              </div>)}
            {hien.length > 0 && (
              <div className="chi-may-tinh">
                <div className="bang-cuon dh2-cuon hd2-cuon">
                  <BangCot cot={cot} ds={hien} khoa={(x) => x.h.id} tong={tongCot} dongMo={mo} chonDong={(x) => setMo(x.h.id)} />
                </div>
                <p className="ghi-chu hh-chu-thich">“Còn cần thu” tính lúc giao. Tiền khách trả nợ về sau ghi vào công nợ khách, không trừ vào từng hoá đơn.</p>
              </div>
            )}
            <ul className="dh2-the chi-dien-thoai">
              {hien.map((x) => (
                <li key={x.h.id}>
                  <button onClick={() => setMo(x.h.id)}>
                    <span className="dh2-giua">
                      <span className="dh2-d1"><strong>{x.h.TenKhach}</strong><b>{dinhDangSo(x.s.tienHang)}</b></span>
                      <span className="dh2-d2">
                        <small>{[x.ma, hienNgay(x.h.Ngay), ...phuThe(x)].join(' · ')}{x.h.SoLanSua ? <> · <NhanDaSua d={x.h} /></> : null}</small>
                        <span className={'nhan-tt ' + NHAN_TT[x.trangThai]}>{TEN_TT_HD[x.trangThai]}</span>
                      </span>
                      {cot.some((c) => c.ma === 'hang') && dongBan(x.h).map((d) => (
                        <small key={d.SanPhamId} className="hd-mon"><span>{d.Ten}</span><span>{dinhDangSo(d.SoLuong)} × {dinhDangSo(d.DonGia)}</span></small>
                      ))}
                      {cot.some((c) => c.ma === 'soVat') && (x.h.HDVat ? <small className="hd-vat">🧾 VAT {x.h.HDVat.So}</small> : choVAT(x.h) && <small className="hd-vat cho">🧾 Cần xuất VAT</small>)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Chi tiết hoá đơn: ngăn bên phải (máy tính) / toàn màn (điện thoại). */}
        {tinHD && <p className="tin-tot" role="status" onClick={() => setTinHD(null)}>{tinHD}</p>}
        {dangMo && (
          <div className="dh2-ngan-nen" onMouseDown={(e) => e.target === e.currentTarget && setMo(null)}>
            <aside className="dh2-ngan" role="dialog" aria-modal="true" aria-label={`Hoá đơn ${dangMo.ma}`}>
              <div className="dh2-ngan-dau">
                <h2>{dangMo.ma} · {dangMo.h.TenKhach}</h2>
                <button className="hop-dong" onClick={() => setMo(null)} aria-label="Đóng">✕</button>
              </div>
              <div className="hd2-ngan-than"><ChiTiet h={dangMo.h} kh={dangMo.kh} don={dangMo.don} moDon={setXemDon} uid={uid} tenToi={tenToi} baoTin={setTinHD} /></div>
            </aside>
          </div>
        )}
        {dangMo && xemDon && (
          <div className="dh2-ngan-nen hd-don-nen" onMouseDown={(e) => e.target === e.currentTarget && setXemDon(null)}>
            <aside className="dh2-ngan" role="dialog" aria-modal="true" aria-label="Chi tiết đơn đặt hàng">
              <div className="dh2-ngan-dau">
                <button className="nut-vien dh-nho" onClick={() => setXemDon(null)}>‹ {dangMo.ma}</button>
                <h2>Đơn đặt hàng {dangMo.don?.MaDon ?? maDH(xemDon)}</h2>
                <button className="hop-dong" onClick={() => setXemDon(null)} aria-label="Đóng">✕</button>
              </div>
              <div className="hd2-ngan-than"><ChiTietDonDat id={xemDon} /></div>
            </aside>
          </div>
        )}
      </div>

      {bangSales.length > 0 && (
        <div className="man man-rong">
          <details className="the the-rong hd2-baosai">
            <summary><h2>Khách báo đơn ghi sai, theo người lên đơn</h2><small className="ghi-chu">{bangSales.reduce((t, x) => t + x.baoSai, 0)} lần báo sai · bấm để xem</small></summary>
            <p className="ghi-chu">Tài xế đánh dấu khi khách nói đơn khác với điều khách đã đặt. Không tính bán tại chỗ.</p>
            <table className="bang-bc">
              <thead><tr><th>Người lên đơn</th><th>Đơn đã giao</th><th>Khách báo sai</th><th>%</th></tr></thead>
              <tbody>
                {bangSales.map((x) => (
                  <tr key={x.ten}>
                    <td>{x.ten}</td>
                    <td>{dinhDangSo(x.soDon)}</td>
                    <td>{x.baoSai > 0 ? <button className="nut-chu" onClick={() => { setTtChon(['baosai']); setNguoiLen(x.ten) }}>{x.baoSai}</button> : 0}</td>
                    <td>{x.soDon ? ((x.baoSai / x.soDon) * 100).toFixed(1) : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      )}
    </>
  )
}
