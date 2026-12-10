// Chi tiết một khách (mẫu KiotViet, 10/12/2026): bấm khách trong danh sách →
// tab Thông tin / Lịch sử đặt hàng / Lịch sử bán hàng / Nợ cần thu / Thanh toán theo hoá đơn /
// Phiếu thu-chi (in được).
// Chỉ ĐỌC; sửa thông tin vẫn qua FormBanGhi (truyền vào qua `sua`).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { collection, doc, documentId, getDocs, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'
import { dinhDangSo, soThanhChu } from '../lib/so'
import { hienNgay, ngayVN, tongTien, TEN_TRANG_THAI_DON, type DonHang } from '../lib/donHang'
import { maHoaDon, soSanh, thanhToanHD, trangThaiHD, TEN_TT_HD, type HoaDon as HD } from '../lib/hoaDon'
import { maPhieuThu, maTTHD, soCaiNo, suKienTuHoaDon, suKienTuPhieuThu, TEN_LOAI_NO } from '../lib/soNoKhach'
import { MA_DAU_KY, phanBoNo, TEN_TINH_TRANG } from '../lib/phanBoNo'
import { tomTatXuatHD, TEN_LOAI_NGUOI_MUA, type LoaiNguoiMua, type XuatHD } from '../lib/xuatHD'
import type { BanGhi } from './DanhMuc'

interface PhieuThu {
  KhachHangId: string; Ngay?: string | null; GioMay?: number; TienMat: number; ChuyenKhoan: number
  TraVo?: Record<string, number>; TienHoanCoc?: number; DaGhiSo?: boolean; Nguon?: 'TaiXe' | 'VanPhong'
  CK?: { TrangThai: string } | null; GhiChu?: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp | null
}
interface CongNo { NoTien?: number; NoVo?: Record<string, number>; DauKy?: { NoTien?: number } | null }

const TABS = ['Thông tin', 'Lịch sử đặt hàng', 'Lịch sử bán hàng', 'Nợ cần thu', 'Thanh toán theo hoá đơn', 'Phiếu thu/chi'] as const
type Tab = (typeof TABS)[number]
const TEN_CK: Record<string, string> = { ChoXacNhan: 'chờ xác nhận', DaXacNhan: 'đã xác nhận', KhongThay: 'không thấy tiền' }
const tongVo = (m?: Record<string, number>) => Object.values(m ?? {}).reduce((t, n) => t + n, 0)
const ngayTao = (t: unknown) => (t && typeof (t as Timestamp).toDate === 'function' ? (t as Timestamp).toDate().toLocaleDateString('vi-VN') : null)
const ngayCuaPT = (p: PhieuThu) => p.Ngay ?? (p.TaoLuc ? ngayVN(0, p.TaoLuc.toDate()) : ngayVN())
const ckThat = (ck: number, t?: { TrangThai: string } | null) => (t?.TrangThai === 'KhongThay' ? 0 : ck)
type LocSo = 'tat' | 'ban' | 'tt'

/** Một phiếu thu / chi để hiện và in. */
interface Phieu {
  key: string; ma: string; loai: 'thu' | 'chi'; nguon: 'giao' | 'thuno'; ngay: string; thuTu: number
  tm: number; ck: number; ckTT?: string; lyDo: string; vao: { ma: string; soTien: number }[]
  nguoi: string; ghiChu: string; choChot: boolean
}

const thoat = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** In phiếu thu / phiếu chi (khổ A5) — cửa sổ riêng. */
function inPhieu(p: Phieu, kh: BanGhi) {
  const w = window.open('', '_blank', 'width=760,height=900')
  if (!w) return alert('Trình duyệt chặn cửa sổ in. Cho phép cửa sổ bật lên rồi thử lại.')
  const tong = p.tm + p.ck
  const ten = p.loai === 'thu' ? 'PHIẾU THU' : 'PHIẾU CHI'
  const [y, m, d] = p.ngay.split('-')
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${ten} ${thoat(p.ma)}</title>
<style>@page{size:A5 landscape;margin:12mm}body{font:14px/1.6 system-ui,sans-serif;margin:24px;color:#111}.dau{display:flex;justify-content:space-between}
h1{text-align:center;font-size:22px;margin:14px 0 0}.ngay{text-align:center;margin:0 0 14px;color:#333}p{margin:3px 0}.nho{color:#555;font-size:12px}
table{border-collapse:collapse;margin:6px 0 4px}td{padding:2px 14px 2px 0}td.s{text-align:right}.ky{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;margin-top:26px}.ky small{display:block;color:#555}</style></head><body>
<div class="dau"><div><b>ĐẠI PHÚC KHANG</b></div><div>Số: <b>${thoat(p.ma)}</b></div></div>
<h1>${ten}</h1><p class="ngay">Ngày ${d} tháng ${m} năm ${y}</p>
<p>${p.loai === 'thu' ? 'Họ tên người nộp tiền' : 'Họ tên người nhận tiền'}: <b>${thoat(kh.Ten)}</b>${kh.MaKH ? ' (' + thoat(kh.MaKH) + ')' : ''}</p>
<p>Địa chỉ: ${thoat(kh.DiaChi)}${kh.SoDienThoai ? ' · ĐT: ' + thoat(kh.SoDienThoai) : ''}</p>
<p>Lý do ${p.loai === 'thu' ? 'nộp' : 'chi'}: ${thoat(p.lyDo)}</p>
${p.vao.length ? `<table>${p.vao.map((v) => `<tr><td>• ${thoat(v.ma)}</td><td class="s">${dinhDangSo(v.soTien)}đ</td></tr>`).join('')}</table>` : ''}
<p>Số tiền: <b>${dinhDangSo(tong)}đ</b>${p.tm && p.ck ? ` (tiền mặt ${dinhDangSo(p.tm)}đ · chuyển khoản ${dinhDangSo(p.ck)}đ)` : p.ck ? ' (chuyển khoản)' : ' (tiền mặt)'}</p>
<p>Viết bằng chữ: <i>${thoat(soThanhChu(tong))}</i></p>
${p.ghiChu ? `<p class="nho">Ghi chú: ${thoat(p.ghiChu)}</p>` : ''}
<div class="ky"><div><b>Người lập phiếu</b><small>(ký, ghi rõ họ tên)</small><br><br><br>${thoat(p.nguoi)}</div><div><b>${p.loai === 'thu' ? 'Người nộp tiền' : 'Người nhận tiền'}</b><small>(ký, ghi rõ họ tên)</small></div><div><b>Thủ quỹ</b><small>(ký, ghi rõ họ tên)</small></div></div>
<script>window.onload=()=>{window.print()}</script></body></html>`)
  w.document.close()
}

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

  // Thanh toán theo hoá đơn: phiếu thu nợ trừ vào khoản cũ nhất trước (phanBoNo).
  const pb = useMemo(() => {
    if (!hd || !pt || cn === undefined) return null
    return phanBoNo(
      cn?.DauKy?.NoTien ?? 0,
      dsHd.filter(({ h }) => !h.KhongGiao).map(({ h, ma }) => ({
        id: h.id, ma, ngay: h.Ngay, thuTu: h.GioMay,
        tong: h.TT.TienMat + h.TT.ChuyenKhoan + h.TT.GhiNo,
        traNgay: h.TT.TienMat + ckThat(h.TT.ChuyenKhoan, h.CK),
        choChot: daChot ? !daChot.has(h.ChuyenId) : false,
      })).filter((x) => x.tong > 0),
      dsPt.map((p) => ({ id: p.id, ma: maPhieuThu(p.id), ngay: ngayCuaPT(p), thuTu: p.GioMay, soTien: p.TienMat + ckThat(p.ChuyenKhoan, p.CK) })).filter((x) => x.soTien > 0),
    )
  }, [hd, pt, cn, dsHd, dsPt, daChot])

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
        choChot: daChot ? !daChot.has(h.ChuyenId) : false,
      })
    }
    for (const p of dsPt) {
      const ngay = ngayCuaPT(p)
      const chu = [p.Nguon === 'TaiXe' ? 'tài xế thu' : 'văn phòng thu', p.GhiChu ?? ''].filter(Boolean).join(' · ')
      const x = vaoPT.get(p.id)
      if (p.TienMat + p.ChuyenKhoan > 0) {
        const vao = (x?.vao ?? []).map((v) => ({ ma: v.ma, soTien: v.soTien }))
        if (x && x.du > 0) vao.push({ ma: 'Trả trước (chưa có hoá đơn)', soTien: x.du })
        r.push({
          key: 'p' + p.id, ma: maPhieuThu(p.id), loai: 'thu', nguon: 'thuno', ngay, thuTu: p.GioMay ?? 0,
          tm: p.TienMat, ck: p.ChuyenKhoan, ckTT: p.CK?.TrangThai, lyDo: 'Thu nợ', vao, nguoi: p.TenNguoiTao ?? '', ghiChu: chu, choChot: p.DaGhiSo !== true,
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

  const [locSo, setLocSo] = useState<LocSo>('tat')
  const [chiConNo, setChiConNo] = useState(false)
  const [sang, setSang] = useState<string | null>(null)
  const goc = useRef<HTMLDivElement>(null)
  /** Bấm mã chứng từ → sang tab có nó, tô sáng dòng. */
  function moi(t: Tab, key: string) {
    setTab(t)
    setChiConNo(false)
    setSang(key)
    setTimeout(() => goc.current?.querySelector(`[data-k="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
  }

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
  const dem: Partial<Record<Tab, number | undefined>> = { 'Lịch sử đặt hàng': don?.length, 'Lịch sử bán hàng': hd?.length, 'Phiếu thu/chi': dsPhieu.length }
  const soHienDong = (so?.dong ?? []).filter((d) => locSo === 'tat' || (locSo === 'ban' ? d.loai === 'ban' || d.loai === 'ckhong' : d.loai === 'tthd' || d.loai === 'thu')).reverse()

  return (
    <div className="ctk" ref={goc}>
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

      {tab === 'Nợ cần thu' && (
        !so ? <p>Đang tải…</p> : (
          <div>
            <div className="ctk-so">
              <div><small>Nợ hiện tại</small><b className={noTien > 0 ? 'so-am' : ''}>{dinhDangSo(noTien)}đ</b></div>
              <div><small>Nợ vỏ</small><b>{dinhDangSo(noVo)}</b></div>
              <div><small>Nợ đầu kỳ</small><b>{dinhDangSo(cn?.DauKy?.NoTien ?? 0)}đ</b></div>
              {so.choChot.length > 0 && <div><small>Chờ chốt chuyến</small><b>{so.tongCho > 0 ? '+' : ''}{dinhDangSo(so.tongCho)}đ</b></div>}
            </div>
            <div className="ctk-loc">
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
                          ? <button type="button" className="nut-chu ctk-ma" onClick={() => moi(d.loai === 'ban' ? 'Thanh toán theo hoá đơn' : 'Phiếu thu/chi', (d.loai === 'ban' ? 'b' : d.nguon!.loai === 'hd' ? 'h' : 'p') + d.nguon!.id)}>{d.ma}</button>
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

      {tab === 'Thanh toán theo hoá đơn' && (
        !pb ? <p>Đang tải…</p> : (
          <div>
            <div className="ctk-so">
              <div><small>Còn nợ theo hoá đơn</small><b className={pb.tongConNo > 0 ? 'so-am' : ''}>{dinhDangSo(pb.tongConNo)}đ</b></div>
              <div><small>Hoá đơn còn nợ</small><b>{pb.hoaDon.filter((h) => h.conNo > 0).length}</b></div>
              {pb.traTruoc > 0 && <div><small>Khách trả trước</small><b>{dinhDangSo(pb.traTruoc)}đ</b></div>}
            </div>
            <div className="ctk-loc">
              <label className="o-chon"><input type="checkbox" checked={chiConNo} onChange={(e) => setChiConNo(e.target.checked)} /> Chỉ hoá đơn còn nợ</label>
            </div>
            <p className="ghi-chu">Tiền thu nợ được trừ vào hoá đơn <b>cũ nhất</b> trước (nợ đầu kỳ, rồi theo ngày) — như KiotViet.</p>
            {pb.hoaDon.length === 0 ? <p className="ghi-chu">Chưa có hoá đơn nào.</p> : (
              <div className="bang-cuon ctk-bang">
                <table className="bang-bc">
                  <thead><tr><th>Mã hoá đơn</th><th>Ngày</th><th className="so">Tổng</th><th className="so">Trả khi giao</th><th>Trả sau (phiếu thu)</th><th className="so">Còn nợ</th><th>Tình trạng</th></tr></thead>
                  <tbody>
                    {[...pb.hoaDon].reverse().filter((h) => !chiConNo || h.conNo > 0).map((h) => (
                      <tr key={h.id || 'dk'} data-k={'b' + h.id} className={sang === 'b' + h.id ? 'ctk-sang' : ''}>
                        <td><b>{h.ma}</b>{h.choChot && <small className="ghi-chu"> ⏳</small>}</td>
                        <td>{h.ngay ? hienNgay(h.ngay) : '—'}</td>
                        <td className="so">{dinhDangSo(h.tong)}</td>
                        <td className="so">{h.traNgay ? dinhDangSo(h.traNgay) : ''}</td>
                        <td>{h.traSau.length === 0 ? '' : h.traSau.map((t) => (
                          <button key={t.id} type="button" className="nut-chu ctk-ma ctk-chip" onClick={() => moi('Phiếu thu/chi', 'p' + t.id)}>{t.ma} · {hienNgay(t.ngay)} · {dinhDangSo(t.soTien)}</button>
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
                  <tr key={p.key} data-k={p.key} className={sang === p.key ? 'ctk-sang' : ''}>
                    <td><b>{p.ma}</b></td>
                    <td>{hienNgay(p.ngay)}</td>
                    <td>{p.loai === 'chi' ? 'Phiếu chi' : p.nguon === 'giao' ? 'Thu khi giao' : 'Thu nợ'}</td>
                    <td className="so">{p.tm ? dinhDangSo(p.tm) : ''}</td>
                    <td className="so">{p.ck ? dinhDangSo(p.ck) : ''}{p.ck && p.ckTT ? <small className={p.ckTT === 'KhongThay' ? ' chu-loi' : ''}> ({TEN_CK[p.ckTT]})</small> : null}</td>
                    <td className={'so' + (p.loai === 'chi' ? ' so-am' : '')}><b>{p.loai === 'chi' ? '-' : ''}{dinhDangSo(p.tm + p.ck)}</b></td>
                    <td>{p.vao.map((v) => `${v.ma}: ${dinhDangSo(v.soTien)}`).join(' · ')}</td>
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
    </div>
  )
}
