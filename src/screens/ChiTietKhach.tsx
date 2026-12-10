// Chi tiết một khách (mẫu KiotViet, 10/12/2026): bấm khách trong danh sách →
// tab Thông tin / Lịch sử đặt hàng / Lịch sử bán hàng / Thanh toán / Công nợ.
// Chỉ ĐỌC; sửa thông tin vẫn qua FormBanGhi (truyền vào qua `sua`).
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { collection, doc, documentId, getDocs, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN, tongTien, TEN_TRANG_THAI_DON, type DonHang } from '../lib/donHang'
import { maHoaDon, soSanh, thanhToanHD, trangThaiHD, TEN_TT_HD, type HoaDon as HD } from '../lib/hoaDon'
import { soCaiNo, suKienTuHoaDon, suKienTuPhieuThu, TEN_LOAI_NO } from '../lib/soNoKhach'
import { tomTatXuatHD, TEN_LOAI_NGUOI_MUA, type LoaiNguoiMua, type XuatHD } from '../lib/xuatHD'
import type { BanGhi } from './DanhMuc'

interface PhieuThu {
  KhachHangId: string; Ngay?: string | null; GioMay?: number; TienMat: number; ChuyenKhoan: number
  TraVo?: Record<string, number>; DaGhiSo?: boolean; Nguon?: 'TaiXe' | 'VanPhong'
  CK?: { TrangThai: string } | null; GhiChu?: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp | null
}
interface CongNo { NoTien?: number; NoVo?: Record<string, number>; DauKy?: { NoTien?: number } | null }

const TABS = ['Thông tin', 'Lịch sử đặt hàng', 'Lịch sử bán hàng', 'Thanh toán', 'Công nợ'] as const
type Tab = (typeof TABS)[number]
const TEN_CK: Record<string, string> = { ChoXacNhan: 'chờ xác nhận', DaXacNhan: 'đã xác nhận', KhongThay: 'không thấy tiền' }
const tongVo = (m?: Record<string, number>) => Object.values(m ?? {}).reduce((t, n) => t + n, 0)
const ngayTao = (t: unknown) => (t && typeof (t as Timestamp).toDate === 'function' ? (t as Timestamp).toDate().toLocaleDateString('vi-VN') : null)
const ngayCuaPT = (p: PhieuThu) => p.Ngay ?? (p.TaoLuc ? ngayVN(0, p.TaoLuc.toDate()) : ngayVN())

export default function ChiTietKhach({ kh, sua }: { kh: BanGhi & { id: string }; sua?: ReactNode }) {
  const [tab, setTab] = useState<Tab>('Thông tin')
  const [dangSua, setDangSua] = useState(false)
  const id = kh.id
  const { ds: don, loi: loiDon } = useNghe<DonHang>(() => query(collection(db, 'DonHang'), where('KhachHangId', '==', id)), [id])
  const { ds: hd, loi: loiHd } = useNghe<HD>(() => query(collection(db, 'PhieuGiao'), where('KhachHangId', '==', id)), [id])
  const { ds: pt, loi: loiPt } = useNghe<PhieuThu>(() => query(collection(db, 'PhieuThu'), where('KhachHangId', '==', id)), [id])
  const cn = useNgheMot<CongNo>(() => doc(db, 'CongNoKhach', id), [id])

  // Chuyến của các hoá đơn ghi nợ: đã chốt (HoanThanh) thì ghi nợ mới vào sổ.
  const [daChot, setDaChot] = useState<Set<string> | null>(null)
  const canChuyen = useMemo(() => [...new Set((hd ?? []).filter((h) => h.TT.GhiNo > 0).map((h) => h.ChuyenId))].sort().join(','), [hd])
  useEffect(() => {
    if (!hd) return
    const ids = canChuyen ? canChuyen.split(',') : []
    let huy = false
    ;(async () => {
      const kq = new Set<string>()
      for (let i = 0; i < ids.length; i += 30) {
        const s = await getDocs(query(collection(db, 'Chuyen'), where(documentId(), 'in', ids.slice(i, i + 30))))
        s.docs.forEach((d) => d.data().TrangThai === 'HoanThanh' && kq.add(d.id))
      }
      if (!huy) setDaChot(kq)
    })().catch(() => !huy && setDaChot(new Set()))
    return () => { huy = true }
  }, [canChuyen, hd])

  const donTheoId = useMemo(() => new Map((don ?? []).map((d) => [d.id, d])), [don])
  const dsDon = useMemo(() => [...(don ?? [])].sort((a, b) => b.NgayGiao.localeCompare(a.NgayGiao) || (b.MaDon ?? '').localeCompare(a.MaDon ?? '')), [don])
  const dsHd = useMemo(
    () => (hd ?? [])
      .map((h) => {
        const s = soSanh(h)
        return { h, s, tt: thanhToanHD(h, s.tienHang), ma: maHoaDon(h.id, h.DonId ? donTheoId.get(h.DonId)?.MaDon : undefined), trangThai: trangThaiHD(h, s.lech) }
      })
      .sort((a, b) => b.h.Ngay.localeCompare(a.h.Ngay) || (b.h.GioMay ?? 0) - (a.h.GioMay ?? 0)),
    [hd, donTheoId],
  )
  const dsPt = useMemo(() => [...(pt ?? [])].sort((a, b) => ngayCuaPT(b).localeCompare(ngayCuaPT(a)) || (b.GioMay ?? 0) - (a.GioMay ?? 0)), [pt])

  // Thanh toán: tiền trả lúc giao (trên hoá đơn) + phiếu thu nợ.
  const thanhToan = useMemo(() => {
    const r: { ngay: string; thuTu: number; ma: string; loai: string; hinhThuc: string; tien: number; ghiChu: string; nguoi: string }[] = []
    for (const { h, ma } of dsHd) {
      if (h.TT.TienMat > 0) r.push({ ngay: h.Ngay, thuTu: h.GioMay ?? 0, ma, loai: 'Trả khi giao', hinhThuc: 'Tiền mặt', tien: h.TT.TienMat, ghiChu: '', nguoi: h.TenNguoiTao })
      if (h.TT.ChuyenKhoan > 0) r.push({ ngay: h.Ngay, thuTu: h.GioMay ?? 0, ma, loai: 'Trả khi giao', hinhThuc: 'Chuyển khoản', tien: h.TT.ChuyenKhoan, ghiChu: h.CK ? TEN_CK[h.CK.TrangThai] ?? '' : '', nguoi: h.TenNguoiTao })
    }
    for (const p of dsPt) {
      const ma = 'PT-' + p.id.slice(0, 6).toUpperCase()
      const ngay = ngayCuaPT(p)
      const chu = [p.Nguon === 'TaiXe' ? 'tài xế thu' : 'văn phòng thu', p.DaGhiSo ? '' : 'chờ chốt chuyến', p.GhiChu ?? ''].filter(Boolean).join(' · ')
      if (p.TienMat > 0) r.push({ ngay, thuTu: p.GioMay ?? 0, ma, loai: 'Thu nợ', hinhThuc: 'Tiền mặt', tien: p.TienMat, ghiChu: chu, nguoi: p.TenNguoiTao ?? '' })
      if (p.ChuyenKhoan > 0) r.push({ ngay, thuTu: p.GioMay ?? 0, ma, loai: 'Thu nợ', hinhThuc: 'Chuyển khoản', tien: p.ChuyenKhoan, ghiChu: [chu, p.CK ? TEN_CK[p.CK.TrangThai] : ''].filter(Boolean).join(' · '), nguoi: p.TenNguoiTao ?? '' })
    }
    return r.sort((a, b) => b.ngay.localeCompare(a.ngay) || b.thuTu - a.thuTu)
  }, [dsHd, dsPt])

  const so = useMemo(() => {
    if (!hd || !pt || !daChot || cn === undefined) return null
    const sk = [
      ...dsHd.flatMap(({ h, ma }) => suKienTuHoaDon({ ...h, ma }, daChot.has(h.ChuyenId))),
      ...dsPt.flatMap((p) => suKienTuPhieuThu(p, ngayCuaPT(p))),
    ]
    return soCaiNo(cn?.DauKy?.NoTien ?? 0, sk, cn ? cn.NoTien ?? 0 : null)
  }, [hd, pt, daChot, cn, dsHd, dsPt])

  const daGiao = dsHd.filter((x) => !x.h.KhongGiao)
  const tongBan = daGiao.reduce((t, x) => t + x.s.tienHang, 0)
  const noTien = cn?.NoTien ?? 0
  const noVo = tongVo(cn?.NoVo)
  const xuat = tomTatXuatHD(kh as XuatHD)
  const loi = loiDon ?? loiHd ?? loiPt
  const dem: Partial<Record<Tab, number | undefined>> = { 'Lịch sử đặt hàng': don?.length, 'Lịch sử bán hàng': hd?.length, 'Thanh toán': thanhToan.length }

  return (
    <div className="ctk">
      <div className="form-tab ctk-tab" role="tablist">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'dang' : ''} onClick={() => setTab(t)}>
            {t}{dem[t] ? ` (${dem[t]})` : ''}
          </button>
        ))}
      </div>
      {loi && <p className="loi">{loi}</p>}

      {tab === 'Thông tin' && (dangSua && sua ? (
        <div>
          {sua}
          <button type="button" className="nut-chu ctk-thoi" onClick={() => setDangSua(false)}>← Xem chi tiết</button>
        </div>
      ) : (
        <div className="ctk-tt">
          <div className="ctk-dau">
            <div className="ctk-anh" aria-hidden="true">{String(kh.Ten ?? '?').trim().charAt(0).toUpperCase()}</div>
            <div>
              <h3>{String(kh.Ten ?? '')} {kh.MaKH ? <small>{String(kh.MaKH)}</small> : null}</h3>
              <p className="ghi-chu">
                {[ngayTao(kh.TaoLuc) && `Ngày tạo: ${ngayTao(kh.TaoLuc)}`, `Nhóm khách: ${kh.Nhom ? String(kh.Nhom) : 'chưa có'}`, kh.TrangThai === 'Inactive' ? 'Ngưng dùng' : null].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="ctk-so">
            <div><small>Nợ hiện tại</small><b className={noTien > 0 ? 'so-am' : ''}>{cn === undefined ? '…' : `${dinhDangSo(noTien)}đ`}</b></div>
            <div><small>Nợ vỏ</small><b>{cn === undefined ? '…' : dinhDangSo(noVo)}</b></div>
            <div><small>Tổng bán</small><b>{hd ? `${dinhDangSo(tongBan)}đ` : '…'}</b></div>
            <div><small>Số lần giao</small><b>{hd ? daGiao.length : '…'}</b></div>
            <div><small>Mua gần nhất</small><b>{daGiao[0] ? hienNgay(daGiao[0].h.Ngay) : '—'}</b></div>
          </div>
          <dl className="ctk-luoi">
            <div><dt>Điện thoại</dt><dd>{kh.SoDienThoai ? <a href={`tel:${String(kh.SoDienThoai)}`}>{String(kh.SoDienThoai)}</a> : <i>Chưa có</i>}</dd></div>
            <div><dt>Sinh nhật</dt><dd>{kh.NgaySinh ? hienNgay(String(kh.NgaySinh)) : <i>Chưa có</i>}</dd></div>
            <div><dt>Giới tính</dt><dd>{kh.GioiTinh === 'Nam' ? 'Nam' : kh.GioiTinh === 'Nu' ? 'Nữ' : <i>Chưa có</i>}</dd></div>
            <div><dt>Email</dt><dd>{kh.Email ? String(kh.Email) : <i>Chưa có</i>}</dd></div>
            <div><dt>Facebook</dt><dd>{kh.Facebook ? String(kh.Facebook) : <i>Chưa có</i>}</dd></div>
            <div><dt>Khu vực</dt><dd>{[kh.PhuongXa, kh.KhuVuc].filter(Boolean).join(', ') || <i>Chưa có</i>}</dd></div>
            <div className="ctk-rong"><dt>Địa chỉ giao</dt><dd>{String(kh.DiaChi ?? '') || <i>Chưa có</i>}</dd></div>
            <div className="ctk-rong"><dt>Xuất hoá đơn</dt><dd>{xuat ? <>{kh.LoaiNguoiMua ? `${TEN_LOAI_NGUOI_MUA[kh.LoaiNguoiMua as LoaiNguoiMua]}: ` : ''}{xuat}</> : <i>Chưa khai{sua ? ' — bấm Chỉnh sửa → tab Thông tin xuất hoá đơn' : ''}</i>}</dd></div>
            {kh.GhiChu ? <div className="ctk-rong"><dt>Ghi chú cho tài xế</dt><dd>📝 {String(kh.GhiChu)}</dd></div> : null}
          </dl>
          {sua && <div className="hang-nut ctk-nut"><button type="button" onClick={() => setDangSua(true)}>✎ Chỉnh sửa</button></div>}
        </div>
      ))}

      {tab === 'Lịch sử đặt hàng' && (
        !don ? <p>Đang tải…</p> : dsDon.length === 0 ? <p className="ghi-chu">Khách chưa có đơn đặt nào.</p> : (
          <div className="bang-cuon ctk-bang">
            <table className="bang-bc">
              <thead><tr><th>Mã đặt hàng</th><th>Ngày giao</th><th>Hàng</th><th className="so">Tổng</th><th>Người lên đơn</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {dsDon.map((d) => (
                  <tr key={d.id} className={d.TrangThai === 'Huy' ? 'hh-ngung' : ''}>
                    <td>{d.MaDon ?? '—'}</td>
                    <td>{hienNgay(d.NgayGiao)}</td>
                    <td>{d.Dong.map((x) => `${x.Ten} × ${x.SoLuong}`).join(', ')}</td>
                    <td className="so">{dinhDangSo(tongTien(d.Dong))}</td>
                    <td>{d.TenNguoiTao ?? ''}</td>
                    <td>{TEN_TRANG_THAI_DON[d.TrangThai]}{d.TrangThai === 'Huy' && d.LyDoHuy ? <small> · {d.LyDoHuy}</small> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'Lịch sử bán hàng' && (
        !hd ? <p>Đang tải…</p> : dsHd.length === 0 ? <p className="ghi-chu">Khách chưa có hoá đơn nào.</p> : (
          <div className="bang-cuon ctk-bang">
            <table className="bang-bc">
              <thead><tr><th>Mã hoá đơn</th><th>Ngày</th><th>Hàng giao</th><th className="so">Tiền hàng</th><th className="so">Đã trả</th><th className="so">Ghi nợ</th><th>Xe</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {dsHd.map(({ h, s, tt, ma, trangThai }) => (
                  <tr key={h.id}>
                    <td>{ma}</td>
                    <td>{hienNgay(h.Ngay)}</td>
                    <td>{h.Dong.filter((d) => d.SoLuong > 0).map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ') || '—'}</td>
                    <td className="so">{dinhDangSo(s.tienHang)}</td>
                    <td className="so">{dinhDangSo(tt.daTra)}</td>
                    <td className={'so' + (tt.ghiNo > 0 ? ' so-am' : '')}>{dinhDangSo(tt.ghiNo)}</td>
                    <td>{h.BienSo} · C{h.SoChuyen}</td>
                    <td>{TEN_TT_HD[trangThai]}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="dong-tong">
                <td colSpan={3}>{dsHd.length} hoá đơn</td>
                <td className="so">{dinhDangSo(dsHd.reduce((t, x) => t + x.s.tienHang, 0))}</td>
                <td className="so">{dinhDangSo(dsHd.reduce((t, x) => t + x.tt.daTra, 0))}</td>
                <td className="so">{dinhDangSo(dsHd.reduce((t, x) => t + x.tt.ghiNo, 0))}</td>
                <td colSpan={2} />
              </tr></tfoot>
            </table>
          </div>
        )
      )}

      {tab === 'Thanh toán' && (
        !hd || !pt ? <p>Đang tải…</p> : thanhToan.length === 0 ? <p className="ghi-chu">Chưa có khoản thanh toán nào.</p> : (
          <div className="bang-cuon ctk-bang">
            <table className="bang-bc">
              <thead><tr><th>Ngày</th><th>Chứng từ</th><th>Loại</th><th>Hình thức</th><th className="so">Số tiền</th><th>Ghi chú</th><th>Người thu</th></tr></thead>
              <tbody>
                {thanhToan.map((r, i) => (
                  <tr key={i}>
                    <td>{hienNgay(r.ngay)}</td><td>{r.ma}</td><td>{r.loai}</td><td>{r.hinhThuc}</td>
                    <td className="so">{dinhDangSo(r.tien)}</td><td>{r.ghiChu}</td><td>{r.nguoi}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="dong-tong">
                <td colSpan={4}>Tổng đã thu</td>
                <td className="so">{dinhDangSo(thanhToan.reduce((t, r) => t + r.tien, 0))}</td>
                <td colSpan={2} />
              </tr></tfoot>
            </table>
          </div>
        )
      )}

      {tab === 'Công nợ' && (
        !so ? <p>Đang tải…</p> : (
          <div>
            <div className="ctk-so">
              <div><small>Nợ hiện tại</small><b className={noTien > 0 ? 'so-am' : ''}>{dinhDangSo(noTien)}đ</b></div>
              <div><small>Nợ vỏ</small><b>{dinhDangSo(noVo)}</b></div>
              <div><small>Nợ đầu kỳ</small><b>{dinhDangSo(cn?.DauKy?.NoTien ?? 0)}đ</b></div>
              {so.choChot.length > 0 && <div><small>Chờ chốt chuyến</small><b>{so.tongCho > 0 ? '+' : ''}{dinhDangSo(so.tongCho)}đ</b></div>}
            </div>
            {so.choChot.length > 0 && (
              <p className="ghi-chu">⏳ {so.choChot.length} khoản của chuyến chưa chốt — vào sổ khi kho chốt chuyến: {so.choChot.map((s) => `${s.ma} ${s.tang ? '+' : '−'}${dinhDangSo(s.tang || s.giam)}`).join(', ')}.</p>
            )}
            {so.lech !== 0 && (
              <p className="canh-bao">Nợ trên sổ chênh {so.lech > 0 ? '+' : ''}{dinhDangSo(so.lech)}đ so với các chứng từ dưới đây (tất toán vỏ, sửa nợ đầu kỳ, hoặc phiếu app chưa đọc được). Hỏi kế toán nếu cần đối chiếu.</p>
            )}
            {so.dong.length === 0 ? <p className="ghi-chu">Chưa có phát sinh công nợ.</p> : (
              <div className="bang-cuon ctk-bang">
                <table className="bang-bc">
                  <thead><tr><th>Ngày</th><th>Chứng từ</th><th>Loại</th><th className="so">Ghi nợ</th><th className="so">Thanh toán</th><th className="so">Dư nợ</th></tr></thead>
                  <tbody>
                    <tr className="ctk-dau-ky"><td colSpan={5}>Nợ đầu kỳ</td><td className="so">{dinhDangSo(cn?.DauKy?.NoTien ?? 0)}</td></tr>
                    {so.dong.map((d, i) => (
                      <tr key={i}>
                        <td>{hienNgay(d.ngay)}</td><td>{d.ma}</td><td>{TEN_LOAI_NO[d.loai]}{d.ghiChu ? <small> · {d.ghiChu}</small> : null}</td>
                        <td className="so">{d.tang ? dinhDangSo(d.tang) : ''}</td>
                        <td className="so">{d.giam ? dinhDangSo(d.giam) : ''}</td>
                        <td className="so"><b>{dinhDangSo(d.du)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}
    </div>
  )
}
