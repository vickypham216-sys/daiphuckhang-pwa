// Chi tiết một khách (mẫu KiotViet, 10/12/2026): bấm khách trong danh sách →
// tab Thông tin / Lịch sử đặt hàng / Lịch sử bán hàng / Nợ cần thu / Thanh toán theo hoá đơn /
// Phiếu thu-chi (in được).
// Chỉ ĐỌC; sửa thông tin vẫn qua FormBanGhi (truyền vào qua `sua`). Dữ liệu nợ: lib/noKhach.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Timestamp } from 'firebase/firestore'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN, tongTien, TEN_TRANG_THAI_DON } from '../lib/donHang'
import { TEN_TT_HD, ghiKhacNgay } from '../lib/hoaDon'
import { maPhieuThu, maTTHD, TEN_LOAI_NO } from '../lib/soNoKhach'
import { MA_DAU_KY, TEN_TINH_TRANG } from '../lib/phanBoNo'
import { inPhieu, ngayCuaPT, useNoKhach, type Phieu } from '../lib/noKhach'
import { tomTatXuatHD, TEN_LOAI_NGUOI_MUA, type LoaiNguoiMua, type XuatHD } from '../lib/xuatHD'
import type { BanGhi } from './DanhMuc'
import { gomDiemGiao } from '../lib/viTri'
import NhaKhach, { DsNhaDiemGiao, useViTriKhach } from '../components/NhaKhach'
import GopKhach from '../components/GopKhach'
import BoCocVo from '../components/BoCocVo'
import FormThuNo from './ThuNo'
import SuaTienThu from '../components/SuaTienThu'
import LichSuDon, { NhanDaSua } from '../components/LichSuDon'
import NutAnhHoaDon from '../components/NutAnhHoaDon'
import type { HoaDon } from '../lib/hoaDon'
import { useQuyen } from '../lib/quyen'
import { donTuHoaDon, moDonChep } from '../lib/chepDon'


const TABS = ['Thông tin', 'Lịch sử đặt hàng', 'Lịch sử bán hàng', 'Nợ cần thu', 'Thanh toán theo hoá đơn', 'Phiếu thu/chi'] as const
type Tab = (typeof TABS)[number]
const TEN_CK: Record<string, string> = { ChoXacNhan: 'chờ xác nhận', DaXacNhan: 'đã xác nhận', KhongThay: 'không thấy tiền' }
const tongVo = (m?: Record<string, number>) => Object.values(m ?? {}).reduce((t, n) => t + n, 0)
const ngayTao = (t: unknown) => (t && typeof (t as Timestamp).toDate === 'function' ? (t as Timestamp).toDate().toLocaleDateString('vi-VN') : null)
type LocSo = 'tat' | 'ban' | 'tt'


export default function ChiTietKhach({ kh, sua, tenToi }: { kh: BanGhi & { id: string }; sua?: ReactNode; tenToi: string }) {
  const viTri = useViTriKhach(kh.id)
  const [tab, setTab] = useState<Tab>('Thông tin')
  const [dangSua, setDangSua] = useState(false)
  const id = kh.id
  const { don, hd, pt, cn, daChot, dsHd, dsPt, pb, so, loi } = useNoKhach(id)
  const dsDon = useMemo(() => [...(don ?? [])].sort((a, b) => b.NgayGiao.localeCompare(a.NgayGiao) || (b.MaDon ?? '').localeCompare(a.MaDon ?? '')), [don])
  // Các điểm giao hộ từng có trong đơn của đại lý (đơn mới trước, trùng tên + địa chỉ thì gộp).
  const dsDiem = useMemo(() => gomDiemGiao(id, dsDon), [dsDon, id])
  const [moDiem, setMoDiem] = useState(false)
  // Phiếu thu / chi: thu khi giao (TTHD…), thu nợ (PT-…), chi hoàn cọc (PC-…).
  const dsPhieu = useMemo(() => {
    const r: Phieu[] = []
    const vaoPT = new Map((pb?.phieu ?? []).map((p) => [p.id, p]))
    for (const { h, ma } of dsHd) {
      if (h.KhongGiao || h.TT.TienMat + h.TT.ChuyenKhoan <= 0) continue
      r.push({
        key: 'h' + h.id, ma: maTTHD(ma), loai: 'thu', nguon: 'giao', ngay: h.Ngay, thuTu: h.GioMay ?? 0,
        tm: h.TT.TienMat, ck: h.TT.ChuyenKhoan, ckTT: h.CK?.TrangThai, lyDo: `Thanh toán hoá đơn ${ma}`,
        vao: [{ ma, soTien: h.TT.TienMat + h.TT.ChuyenKhoan }], nguoi: h.TenNguoiTao, ghiChu: `Xe ${h.BienSo} · chuyến ${h.SoChuyen}`,
        choChot: daChot ? !daChot.has(h.ChuyenId) : false, soLanSua: h.SoLanSua,
      })
    }
    for (const p of dsPt) {
      const ngay = ngayCuaPT(p)
      const chu = [p.Nguon === 'TaiXe' ? 'tài xế thu' : 'văn phòng thu', p.GhiChu ?? ''].filter(Boolean).join(' · ')
      const x = vaoPT.get(p.id)
      if (p.TienMat + p.ChuyenKhoan > 0 || (p.SoLanSua ?? 0) > 0) {
        const vao = (x?.vao ?? []).map((v) => ({ ma: v.ma, soTien: v.soTien, tu: v.tu }))
        if (x && x.du > 0) vao.push({ ma: 'Trả trước (chưa có hoá đơn)', soTien: x.du, tu: true })
        r.push({
          key: 'p' + p.id, ma: maPhieuThu(p.id), loai: 'thu', nguon: 'thuno', ngay, thuTu: p.GioMay ?? 0,
          tm: p.TienMat, ck: p.ChuyenKhoan, ckTT: p.CK?.TrangThai, lyDo: 'Thu nợ', vao, nguoi: p.TenNguoiTao ?? '', ghiChu: chu, choChot: p.DaGhiSo !== true, soLanSua: p.SoLanSua,
        })
      }
      if ((p.TienHoanCoc ?? 0) > 0)
        r.push({
          key: 'c' + p.id, ma: 'PC-' + p.id.slice(0, 6).toUpperCase(), loai: 'chi', nguon: 'thuno', ngay, thuTu: (p.GioMay ?? 0) + 1,
          tm: p.TienHoanCoc ?? 0, ck: 0, lyDo: 'Hoàn tiền cọc vỏ', vao: [], nguoi: p.TenNguoiTao ?? '', ghiChu: chu, choChot: p.DaGhiSo !== true,
        })
    }
    return r.sort((a, b) => b.ngay.localeCompare(a.ngay) || b.thuTu - a.thuTu)
  }, [dsHd, dsPt, pb, daChot])

  const { co, laAdmin } = useQuyen()
  const duocThu = co('thuno')
  const [gop, setGop] = useState(false)
  const [thuNo, setThuNo] = useState(false)
  const [tinThu, setTinThu] = useState<string | null>(null)
  const [locSo, setLocSo] = useState<LocSo>('tat')
  const [chiConNo, setChiConNo] = useState(false)
  /** Chứng từ đang xem chi tiết (19/12/2026): 'b'+id hoá đơn · 'h'+id thu khi giao · 'p'+id phiếu thu · 'c'+id phiếu chi. */
  const [xem, setXem] = useState<string | null>(null)
  const goc = useRef<HTMLDivElement>(null)


  const daGiao = dsHd.filter((x) => !x.h.KhongGiao)
  const tongBan = daGiao.reduce((t, x) => t + x.s.tienHang, 0)
  const noTien = cn?.NoTien ?? 0
  const noVo = tongVo(cn?.NoVo)
  const xuat = tomTatXuatHD(kh as XuatHD)
  const dem: Partial<Record<Tab, number | undefined>> = { 'Lịch sử đặt hàng': don?.length, 'Lịch sử bán hàng': hd?.length, 'Phiếu thu/chi': dsPhieu.length }
  const soHienDong = (so?.dong ?? []).filter((d) => locSo === 'tat' || (locSo === 'ban' ? d.loai === 'ban' || d.loai === 'ckhong' : d.loai === 'tthd' || d.loai === 'thu')).reverse()

  return (
    <div className="ctk" ref={goc}>
      <div className="form-tab ctk-tab" role="tablist">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'dang' : ''} onClick={() => { setTab(t); setThuNo(false); setTinThu(null) }}>
            {t}{dem[t] ? ` (${dem[t]})` : ''}
          </button>
        ))}
      </div>
      {loi && <p className="loi">{loi}</p>}

      {kh.KhongCocVo === true && <BoCocVo khId={id} ds={dsHd} xong={setTinThu} />}
      {tinThu && <p className="tin-tot" role="status">{tinThu}</p>}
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
            <div><small>{noVo < 0 ? 'Vỏ đang giữ dư của khách' : 'Nợ vỏ'}</small><b>{cn === undefined ? '…' : dinhDangSo(Math.abs(noVo)) || '0'}</b></div>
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
            <div className="ctk-rong"><dt>Vị trí, ảnh nhà</dt><dd><NhaKhach key={kh.id} khachId={kh.id} ten={String(kh.Ten ?? '')} diaChi={String(kh.DiaChi ?? '')} tenToi={tenToi} viTri={viTri} /></dd></div>
            {dsDiem.length > 0 && (
              <div className="ctk-rong"><dt>Điểm giao hộ</dt><dd>
                <button type="button" className="nut-lien" aria-expanded={moDiem} onClick={() => setMoDiem(!moDiem)}>{moDiem ? 'Ẩn' : 'Xem'} {dsDiem.length} điểm — vị trí, ảnh nhà</button>
                {moDiem && <DsNhaDiemGiao khachId={id} ds={dsDiem} tenToi={tenToi} />}
              </dd></div>
            )}
            {kh.KhongCocVo === true && <div className="ctk-rong"><dt>Vỏ</dt><dd>Theo dõi vỏ, không tính cọc (công ty liên kết)</dd></div>}
            <div className="ctk-rong"><dt>Xuất hoá đơn</dt><dd>{xuat ? <>{kh.LoaiNguoiMua ? `${TEN_LOAI_NGUOI_MUA[kh.LoaiNguoiMua as LoaiNguoiMua]}: ` : ''}{xuat}</> : <i>Chưa khai{sua ? ' — bấm Chỉnh sửa → tab Thông tin xuất hoá đơn' : ''}</i>}</dd></div>
            {kh.GhiChu ? <div className="ctk-rong"><dt>Ghi chú cho tài xế</dt><dd>📝 {String(kh.GhiChu)}</dd></div> : null}
          </dl>
          {kh.GopVao ? <p className="ghi-chu">Khách này đã được gộp vào khách khác. Nếu còn hoá đơn, công nợ gửi lên muộn thì bấm "Gộp nốt".</p> : null}
          {gop ? <GopKhach kh={kh} huy={() => setGop(false)} xong={() => setGop(false)} />
            : (sua || laAdmin) && <div className="hang-nut ctk-nut">
              {sua && <button type="button" onClick={() => setDangSua(true)}>✎ Chỉnh sửa</button>}
              {laAdmin && <button type="button" className="nut-vien" onClick={() => { setTinThu(null); setGop(true) }}>{kh.GopVao ? 'Gộp nốt' : 'Gộp khách trùng'}</button>}
            </div>}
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
                    <td>{d.MaDon ?? '—'}<NhanDaSua d={d} /></td>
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
                    <td><button type="button" className="nut-chu ctk-ma" onClick={() => setXem('b' + h.id)}>{ma}</button><NhanDaSua d={h} /></td>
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

      {thuNo && <FormThuNo uid="" tenToi={tenToi} khach={[kh]} sanPham={[]} khachId={id} huy={() => setThuNo(false)} xong={(t) => { setThuNo(false); setTinThu(t) }} />}

      {!thuNo && tab === 'Nợ cần thu' && (
        !so ? <p>Đang tải…</p> : (
          <div>
            <div className="ctk-so">
              <div><small>Nợ hiện tại</small><b className={noTien > 0 ? 'so-am' : ''}>{dinhDangSo(noTien)}đ</b></div>
              <div><small>{noVo < 0 ? 'Vỏ đang giữ dư của khách' : 'Nợ vỏ'}</small><b>{dinhDangSo(Math.abs(noVo)) || '0'}</b></div>
              <div><small>Nợ đầu kỳ</small><b>{dinhDangSo(cn?.DauKy?.NoTien ?? 0)}đ</b></div>
              {so.choChot.length > 0 && <div><small>Chờ chốt chuyến</small><b>{so.tongCho > 0 ? '+' : ''}{dinhDangSo(so.tongCho)}đ</b></div>}
            </div>
            <div className="ctk-loc">
              {duocThu && noTien > 0 && <button type="button" className="ctk-thu" onClick={() => { setTinThu(null); setThuNo(true) }}>Thu nợ</button>}
              <select value={locSo} onChange={(e) => setLocSo(e.target.value as LocSo)} aria-label="Lọc giao dịch">
                <option value="tat">Tất cả giao dịch</option><option value="ban">Bán hàng</option><option value="tt">Thanh toán</option>
              </select>
            </div>
            {so.choChot.length > 0 && (
              <p className="ghi-chu">⏳ {so.choChot.length} dòng của chuyến chưa chốt — vào sổ khi kho chốt chuyến: {so.choChot.map((s) => `${s.ma} ${s.tang ? '+' : '−'}${dinhDangSo(s.tang || s.giam)}`).join(', ')}.</p>
            )}
            {so.lech !== 0 && (
              <p className="canh-bao">Nợ trên sổ chênh {so.lech > 0 ? '+' : ''}{dinhDangSo(so.lech)}đ so với các chứng từ dưới đây (tất toán vỏ, sửa nợ đầu kỳ, hoặc phiếu app chưa đọc được). Hỏi kế toán nếu cần đối chiếu.</p>
            )}
            {so.dong.length === 0 ? <p className="ghi-chu">Chưa có phát sinh công nợ.</p> : (
              <div className="bang-cuon ctk-bang">
                <table className="bang-bc">
                  <thead><tr><th>Mã phiếu</th><th>Thời gian</th><th>Loại</th><th className="so">Giá trị</th><th className="so">Dư nợ khách hàng</th></tr></thead>
                  <tbody>
                    {soHienDong.map((d, i) => (
                      <tr key={i}>
                        <td>{d.nguon
                          ? <button type="button" className="nut-chu ctk-ma" onClick={() => setXem((d.loai === 'ban' ? 'b' : d.nguon!.loai === 'hd' ? 'h' : 'p') + d.nguon!.id)}>{d.ma}</button>
                          : d.ma}</td>
                        <td>{hienNgay(d.ngay)}</td>
                        <td>{TEN_LOAI_NO[d.loai]}{d.ghiChu ? <small> · {d.ghiChu}</small> : null}</td>
                        <td className="so">{d.tang ? dinhDangSo(d.tang) : `-${dinhDangSo(d.giam)}`}</td>
                        <td className="so"><b>{dinhDangSo(d.du)}</b></td>
                      </tr>
                    ))}
                    {locSo === 'tat' && <tr className="ctk-dau-ky"><td colSpan={4}>Nợ đầu kỳ</td><td className="so">{dinhDangSo(cn?.DauKy?.NoTien ?? 0)}</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}

      {!thuNo && tab === 'Thanh toán theo hoá đơn' && (
        !pb ? <p>Đang tải…</p> : (
          <div>
            <div className="ctk-so">
              <div><small>Còn nợ theo hoá đơn</small><b className={pb.tongConNo > 0 ? 'so-am' : ''}>{dinhDangSo(pb.tongConNo)}đ</b></div>
              <div><small>Hoá đơn còn nợ</small><b>{pb.hoaDon.filter((h) => h.conNo > 0).length}</b></div>
              {pb.traTruoc > 0 && <div><small>Khách trả trước</small><b>{dinhDangSo(pb.traTruoc)}đ</b></div>}
            </div>
            <div className="ctk-loc">
              {duocThu && noTien > 0 && <button type="button" className="ctk-thu" onClick={() => { setTinThu(null); setThuNo(true) }}>Thu nợ</button>}
              <label className="o-chon"><input type="checkbox" checked={chiConNo} onChange={(e) => setChiConNo(e.target.checked)} /> Chỉ hoá đơn còn nợ</label>
            </div>
            <p className="ghi-chu">Phiếu thu trừ vào hoá đơn người thu đã chọn. Phiếu cũ / phần chưa chọn (<i>tự trừ</i>) trừ vào hoá đơn <b>cũ nhất</b> trước.</p>
            {pb.hoaDon.length === 0 ? <p className="ghi-chu">Chưa có hoá đơn nào.</p> : (
              <div className="bang-cuon ctk-bang">
                <table className="bang-bc">
                  <thead><tr><th>Mã hoá đơn</th><th>Ngày</th><th className="so">Tổng</th><th className="so">Trả khi giao</th><th>Trả sau (phiếu thu)</th><th className="so">Còn nợ</th><th>Tình trạng</th></tr></thead>
                  <tbody>
                    {[...pb.hoaDon].reverse().filter((h) => !chiConNo || h.conNo > 0).map((h) => (
                      <tr key={h.id || 'dk'} data-k={'b' + h.id} className={xem === 'b' + h.id ? 'ctk-sang' : ''}>
                        <td>{h.id ? <button type="button" className="nut-chu ctk-ma" onClick={() => setXem('b' + h.id)}>{h.ma}</button> : <b>{h.ma}</b>}{h.choChot && <small className="ghi-chu"> ⏳</small>}</td>
                        <td>{h.ngay ? hienNgay(h.ngay) : '—'}</td>
                        <td className="so">{dinhDangSo(h.tong)}</td>
                        <td className="so">{h.traNgay ? dinhDangSo(h.traNgay) : ''}</td>
                        <td>{h.traSau.length === 0 ? '' : h.traSau.map((t, i) => (
                          <button key={i} type="button" className="nut-chu ctk-ma ctk-chip" onClick={() => setXem('p' + t.id)}>{t.ma} · {hienNgay(t.ngay)} · {dinhDangSo(t.soTien)}{t.tu && <i> (tự trừ)</i>}</button>
                        ))}</td>
                        <td className={'so' + (h.conNo > 0 ? ' so-am' : '')}>{dinhDangSo(h.conNo)}</td>
                        <td><span className={'ctk-tt-hd tt-' + h.tinhTrang}>{TEN_TINH_TRANG[h.tinhTrang]}</span></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr className="dong-tong">
                    <td colSpan={2}>{pb.hoaDon.length} khoản{pb.hoaDon[0]?.ma === MA_DAU_KY ? ' (gồm nợ đầu kỳ)' : ''}</td>
                    <td className="so">{dinhDangSo(pb.hoaDon.reduce((t, h) => t + h.tong, 0))}</td>
                    <td className="so">{dinhDangSo(pb.hoaDon.reduce((t, h) => t + h.traNgay, 0))}</td>
                    <td>{dinhDangSo(pb.hoaDon.reduce((t, h) => t + h.daTra - h.traNgay, 0))}</td>
                    <td className="so">{dinhDangSo(pb.tongConNo)}</td><td />
                  </tr></tfoot>
                </table>
              </div>
            )}
            {pb.tongConNo - pb.traTruoc !== noTien + (so?.tongCho ?? 0) && so && (
              <p className="ghi-chu">Còn nợ theo hoá đơn khác nợ trên sổ {dinhDangSo(noTien)}đ{so.tongCho ? ` (+ chờ chốt ${dinhDangSo(so.tongCho)}đ)` : ''}: có tất toán vỏ / sửa đầu kỳ / CK báo không thấy — xem tab Nợ cần thu.</p>
            )}
          </div>
        )
      )}

      {tab === 'Phiếu thu/chi' && (
        !hd || !pt ? <p>Đang tải…</p> : dsPhieu.length === 0 ? <p className="ghi-chu">Chưa có phiếu thu / chi nào.</p> : (
          <div className="bang-cuon ctk-bang">
            <table className="bang-bc">
              <thead><tr><th>Mã phiếu</th><th>Ngày</th><th>Loại</th><th className="so">Tiền mặt</th><th className="so">Chuyển khoản</th><th className="so">Tổng</th><th>Trừ vào</th><th>Người lập</th><th>Ghi chú</th><th /></tr></thead>
              <tbody>
                {dsPhieu.map((p) => (
                  <tr key={p.key} data-k={p.key} className={xem === p.key ? 'ctk-sang' : ''}>
                    <td><button type="button" className="nut-chu ctk-ma" onClick={() => setXem(p.key)}>{p.ma}</button><NhanDaSua d={{ SoLanSua: p.soLanSua }} /></td>
                    <td>{hienNgay(p.ngay)}</td>
                    <td>{p.loai === 'chi' ? 'Phiếu chi' : p.nguon === 'giao' ? 'Thu khi giao' : 'Thu nợ'}</td>
                    <td className="so">{p.tm ? dinhDangSo(p.tm) : ''}</td>
                    <td className="so">{p.ck ? dinhDangSo(p.ck) : ''}{p.ck && p.ckTT ? <small className={p.ckTT === 'KhongThay' ? ' chu-loi' : ''}> ({TEN_CK[p.ckTT]})</small> : null}</td>
                    <td className={'so' + (p.loai === 'chi' ? ' so-am' : '')}><b>{p.loai === 'chi' ? '-' : ''}{dinhDangSo(p.tm + p.ck)}</b></td>
                    <td>{p.vao.map((v) => `${v.ma}: ${dinhDangSo(v.soTien)}${v.tu ? ' (tự trừ)' : ''}`).join(' · ')}</td>
                    <td>{p.nguoi}</td>
                    <td>{[p.choChot ? '⏳ chờ chốt chuyến' : '', p.ghiChu].filter(Boolean).join(' · ')}</td>
                    <td><button type="button" className="nut-chu" onClick={() => inPhieu(p, kh)} title="In phiếu">🖨 In</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="dong-tong">
                <td colSpan={3}>{dsPhieu.length} phiếu</td>
                <td className="so">{dinhDangSo(dsPhieu.reduce((t, p) => t + (p.loai === 'thu' ? p.tm : -p.tm), 0))}</td>
                <td className="so">{dinhDangSo(dsPhieu.reduce((t, p) => t + p.ck, 0))}</td>
                <td className="so">{dinhDangSo(dsPhieu.reduce((t, p) => t + (p.loai === 'thu' ? 1 : -1) * (p.tm + p.ck), 0))}</td>
                <td colSpan={4} />
              </tr></tfoot>
            </table>
          </div>
        )
      )}
      {xem && <HopChungTu k={xem} kh={kh} key={xem} dsHd={dsHd} dsPt={dsPt} pb={pb} dsPhieu={dsPhieu} doi={setXem} />}
    </div>
  )
}

type DongHd = ReturnType<typeof useNoKhach>['dsHd'][number]
type PB = ReturnType<typeof useNoKhach>['pb']

/** Hộp chi tiết một chứng từ công nợ (hoá đơn / phiếu thu / phiếu chi) — bấm mã ở các tab. */
function HopChungTu({ k, kh, dsHd, dsPt, pb, dsPhieu, doi }: {
  k: string; kh: BanGhi & { id: string }; dsHd: DongHd[]; pb: PB; dsPt: ReturnType<typeof useNoKhach>['dsPt']; dsPhieu: Phieu[]; doi: (k: string | null) => void
}) {
  const { co } = useQuyen()
  const duocDat = co('donhang')
  const [sua, setSua] = useState(false)
  const [tin, setTin] = useState('')
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && doi(null)
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [doi])
  const loai = k[0], id = k.slice(1)
  const x = loai === 'b' ? dsHd.find((d) => d.h.id === id) : undefined
  const p = loai !== 'b' ? dsPhieu.find((q) => q.key === k) : undefined
  const hdTheoMa = new Map(dsHd.map((d) => [d.ma, d.h.id]))
  const hdCuaP = loai === 'h' ? dsHd.find((d) => d.h.id === id)?.h : undefined
  const ptCuaP = loai === 'p' ? dsPt.find((d) => d.id === id) : undefined
  const r = x && pb?.hoaDon.find((h) => h.id === x.h.id)
  const tieuDe = x ? `Hoá đơn ${x.ma}` : p ? `${p.loai === 'chi' ? 'Phiếu chi' : 'Phiếu thu'} ${p.ma}` : 'Chứng từ'
  const dongKhach = <><dt>Khách</dt><dd><b>{String(kh.Ten ?? '')}</b>{kh.SoDienThoai ? <> · {String(kh.SoDienThoai)}</> : null}</dd></>
  return (
    <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && doi(null)}>
      <div className="hop hop-ct" role="dialog" aria-modal="true" aria-label={tieuDe}>
        <div className="hop-dau"><h2>{tieuDe}</h2><button type="button" className="hop-dong" aria-label="Đóng" onClick={() => doi(null)}>✕</button></div>
        {!x && !p && tin && <p className="tin-tot" role="status">{tin}</p>}
        {!x && !p && !tin && <p className="ghi-chu">Không tìm thấy chứng từ (có thể đã huỷ hoặc chưa tải xong).</p>}
        {x && (() => {
          const { h, s, tt, trangThai } = x
          const vo = (h.Vo ?? []).map((v) => [v.VoThu && `thu ${v.VoThu}`, v.NoVo && `nợ ${v.NoVo}`, v.CocVo && `cọc ${v.CocVo}`, v.TraNoVo && `trả dư ${v.TraNoVo}`].filter(Boolean).join(', ')).filter(Boolean).join(' · ')
          return (
            <div className="ct-ct">
              <dl className="ct-tt">
                {dongKhach}
                <dt>Ngày</dt><dd>{hienNgay(h.Ngay)}{h.GioMay && !ghiKhacNgay(h) ? ' ' + new Date(h.GioMay).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : ''}</dd>
                <dt>Trạng thái</dt><dd>{TEN_TT_HD[trangThai]}{h.KhongGiao ? ' · không giao được' : ''}</dd>
                <dt>Người giao</dt><dd>{h.TenNguoiTao} · xe {h.BienSo} · C{h.SoChuyen}</dd>
              </dl>
              <ul className="ct-dong">
                {s.dong.filter((d) => d.SoLuong > 0).map((d) => (
                  <li key={d.SanPhamId}><span><b>{d.Ten}</b><small>{d.SoLuong} {d.DonVi.toLowerCase()} × {dinhDangSo(d.DonGia)}</small></span><b>{dinhDangSo(d.thanhTien)}</b></li>
                ))}
              </ul>
              {vo && <p className="ghi-chu">Vỏ: {vo}</p>}
              <dl className="ct-tien">
                <dt>Tổng tiền hàng</dt><dd>{dinhDangSo(s.tienHang)}</dd>
                {(h.TienCoc ?? 0) !== 0 && <><dt>{h.TienCoc! > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ'}</dt><dd>{dinhDangSo(h.TienCoc!)}</dd></>}
                <dt><b>Khách cần trả</b></dt><dd><b>{dinhDangSo(tt.canTra)}</b></dd>
                {h.TT.TienMat > 0 && <><dt>Trả khi giao · tiền mặt</dt><dd>{dinhDangSo(h.TT.TienMat)}</dd></>}
                {h.TT.ChuyenKhoan > 0 && <><dt>Trả khi giao · chuyển khoản{h.CK?.TrangThai ? ` (${TEN_CK[h.CK.TrangThai]})` : ''}</dt><dd>{dinhDangSo(h.TT.ChuyenKhoan)}</dd></>}
                <dt>Ghi nợ khi giao</dt><dd className={tt.ghiNo > 0 ? 'so-am' : ''}>{dinhDangSo(tt.ghiNo)}</dd>
              </dl>
              {r && <>
                <h3 className="ct-h3">Thanh toán sau</h3>
                {r.traSau.length === 0 ? <p className="ghi-chu">Chưa có phiếu thu nào trừ vào hoá đơn này.</p> : (
                  <ul className="ct-dong">
                    {r.traSau.map((t, i) => (
                      <li key={i}><button type="button" className="nut-chu ctk-ma" onClick={() => doi('p' + t.id)}>{t.ma}</button><span>{hienNgay(t.ngay)}{t.tu && <i> (tự trừ)</i>}</span><b>-{dinhDangSo(t.soTien)}</b></li>
                    ))}
                  </ul>
                )}
                <dl className="ct-tien"><dt><b>Còn nợ</b></dt><dd className={r.conNo > 0 ? 'so-am' : ''}><b>{dinhDangSo(r.conNo)}</b></dd><dt>Tình trạng</dt><dd><span className={'ctk-tt-hd tt-' + r.tinhTrang}>{TEN_TINH_TRANG[r.tinhTrang]}</span></dd></dl>
              </>}
              <LichSuDon loai="PhieuGiao" id={h.id} d={h} />
              {h.GhiChuGiao && <p className="ghi-chu-don">🚚 {h.GhiChuGiao}</p>}
              {tin && <p className="tin-tot" role="status">{tin}</p>}
              {co('suahd') && !h.KhongGiao && (sua ? <SuaTienThu loai="PhieuGiao" id={h.id} dong={(t) => { setSua(false); setTin(t) }} />
                : <div className="hang-nut"><button type="button" className="nut-vien" onClick={() => { setTin(''); setSua(true) }}>Sửa tiền thu</button></div>)}
              {duocDat && <div className="hang-nut"><button onClick={() => moDonChep(donTuHoaDon(h as unknown as HoaDon, x.ma, kh))}>Sao chép thành đơn mới</button></div>}
              {!h.KhongGiao && <div className="hang-nut"><NutAnhHoaDon id={h.id} h={h as unknown as HoaDon} ma={x.ma} /></div>}
            </div>
          )
        })()}
        {p && (
          <div className="ct-ct">
            <dl className="ct-tt">
              {dongKhach}
              <dt>Ngày</dt><dd>{hienNgay(p.ngay)}{ptCuaP?.TaoLuc && ngayVN(0, ptCuaP.TaoLuc.toDate()) !== p.ngay && ptCuaP.Nguon === 'VanPhong' ? ` · nhập ${hienNgay(ngayVN(0, ptCuaP.TaoLuc.toDate()))}` : ''}</dd>
              <dt>Loại</dt><dd>{p.loai === 'chi' ? 'Phiếu chi' : p.nguon === 'giao' ? 'Thu khi giao hàng' : 'Thu nợ'}</dd>
              <dt>Lý do</dt><dd>{p.lyDo}</dd>
              <dt>Người lập</dt><dd>{p.nguoi || '—'}</dd>
              {(p.ghiChu || p.choChot) && <><dt>Ghi chú</dt><dd>{[p.choChot ? '⏳ chờ chốt chuyến' : '', p.ghiChu].filter(Boolean).join(' · ')}</dd></>}
            </dl>
            <dl className="ct-tien">
              {p.tm > 0 && <><dt>Tiền mặt</dt><dd>{dinhDangSo(p.tm)}</dd></>}
              {p.ck > 0 && <><dt>Chuyển khoản{p.ckTT ? ` (${TEN_CK[p.ckTT]})` : ''}</dt><dd className={p.ckTT === 'KhongThay' ? 'chu-loi' : ''}>{dinhDangSo(p.ck)}</dd></>}
              <dt><b>Tổng</b></dt><dd className={p.loai === 'chi' ? 'so-am' : ''}><b>{p.loai === 'chi' ? '-' : ''}{dinhDangSo(p.tm + p.ck)}</b></dd>
            </dl>
            {p.vao.length > 0 && <>
              <h3 className="ct-h3">Trừ vào</h3>
              <ul className="ct-dong">
                {p.vao.map((v, i) => {
                  const hid = hdTheoMa.get(v.ma)
                  return <li key={i}>{hid ? <button type="button" className="nut-chu ctk-ma" onClick={() => doi('b' + hid)}>{v.ma}</button> : <span>{v.ma}</span>}<span>{v.tu && <i>tự trừ</i>}</span><b>{dinhDangSo(v.soTien)}</b></li>
                })}
              </ul>
            </>}
            {loai === 'h' && hdCuaP && <LichSuDon loai="PhieuGiao" id={id} d={hdCuaP} />}
            {loai === 'p' && ptCuaP && <LichSuDon loai="PhieuThu" id={id} d={ptCuaP} />}
            {tin && <p className="tin-tot" role="status">{tin}</p>}
            {sua ? <SuaTienThu loai={loai === 'h' ? 'PhieuGiao' : 'PhieuThu'} id={id} dong={(t) => { setSua(false); setTin(t) }} /> : (
              <div className="hang-nut">
                {(loai === 'h' ? co('suahd') : loai === 'p' && co('thuno')) && <button type="button" onClick={() => { setTin(''); setSua(true) }}>{loai === 'p' && ptCuaP && ptCuaP.Nguon === 'VanPhong' ? 'Sửa tiền / ngày' : 'Sửa số tiền'}</button>}
                <button type="button" className="nut-vien" onClick={() => inPhieu(p, kh)}>🖨 In phiếu</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
