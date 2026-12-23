// Dữ liệu nợ của MỘT khách — dùng chung cho màn chi tiết khách và form thu nợ
// (chọn hoá đơn để thu, 10/12/2026). Kèm in phiếu thu / chi.
import { useEffect, useMemo, useState } from 'react'
import { DONG_CONG_TY } from './congTy'
import { collection, doc, documentId, getDocs, query, where, type Timestamp } from 'firebase/firestore'
import { db } from './firebase'
import { useNghe, useNgheMot } from './nghe'
import { dinhDangSo, soThanhChu } from './so'
import { ngayVN, type DonHang } from './donHang'
import { maHoaDon, soSanh, thanhToanHD, trangThaiHD, type HoaDon as HD } from './hoaDon'
import { maPhieuThu, soCaiNo, suKienTuHoaDon, suKienTuPhieuThu } from './soNoKhach'
import { phanBoNo } from './phanBoNo'
import type { BanGhi } from '../screens/DanhMuc'

export interface PhieuThuKH {
  KhachHangId: string; Ngay?: string | null; GioMay?: number; TienMat: number; ChuyenKhoan: number
  TraVo?: Record<string, number>; TienHoanCoc?: number; DaGhiSo?: boolean; Nguon?: 'TaiXe' | 'VanPhong'
  CK?: { TrangThai: string } | null; GhiChu?: string | null; PhanBo?: { HoaDonId: string; Ma?: string; SoTien: number }[] | null; TenNguoiTao?: string; TaoLuc?: Timestamp | null
  SoLanSua?: number; TenNguoiSua?: string; SuaLuc?: Timestamp | null
}
export interface CongNoKH { NoTien?: number; NoVo?: Record<string, number>; DauKy?: { NoTien?: number } | null }

export const ngayCuaPT = (p: PhieuThuKH) => p.Ngay ?? (p.TaoLuc ? ngayVN(0, p.TaoLuc.toDate()) : ngayVN())
export const ckThat = (ck: number, t?: { TrangThai: string } | null) => (t?.TrangThai === 'KhongThay' ? 0 : ck)

/** Một phiếu thu / chi để hiện và in. */
export interface Phieu {
  key: string; ma: string; loai: 'thu' | 'chi'; nguon: 'giao' | 'thuno'; ngay: string; thuTu: number
  tm: number; ck: number; ckTT?: string; lyDo: string; vao: { ma: string; soTien: number; tu?: boolean }[]
  nguoi: string; ghiChu: string; choChot: boolean; soLanSua?: number
}

const thoat = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** In phiếu thu / phiếu chi (khổ A5) — cửa sổ riêng. */
export function inPhieu(p: Phieu, kh: BanGhi) {
  const w = window.open('', '_blank', 'width=760,height=900')
  if (!w) return alert('Trình duyệt chặn cửa sổ in. Cho phép cửa sổ bật lên rồi thử lại.')
  const tong = p.tm + p.ck
  const ten = p.loai === 'thu' ? 'PHIẾU THU' : 'PHIẾU CHI'
  const [y, m, d] = p.ngay.split('-')
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${ten} ${thoat(p.ma)}</title>
<style>@page{size:A5 landscape;margin:12mm}body{font:14px/1.6 system-ui,sans-serif;margin:24px;color:#111}.dau{display:flex;justify-content:space-between}
h1{text-align:center;font-size:22px;margin:14px 0 0}.ngay{text-align:center;margin:0 0 14px;color:#333}p{margin:3px 0}.nho{color:#555;font-size:12px}
table{border-collapse:collapse;margin:6px 0 4px}td{padding:2px 14px 2px 0}td.s{text-align:right}.ky{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;margin-top:26px}.ky small{display:block;color:#555}</style></head><body>
<div class="dau"><div class="nho">${DONG_CONG_TY.map((t, i) => i ? thoat(t) : '<b style="color:#111;font-size:13px">' + thoat(t) + '</b>').join('<br>')}</div><div>Số: <b>${thoat(p.ma)}</b></div></div>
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

export function useNoKhach(id: string) {
  const { ds: don, loi: loiDon } = useNghe<DonHang>(() => query(collection(db, 'DonHang'), where('KhachHangId', '==', id)), [id])
  const { ds: hd, loi: loiHd } = useNghe<HD>(() => query(collection(db, 'PhieuGiao'), where('KhachHangId', '==', id)), [id])
  const { ds: pt, loi: loiPt } = useNghe<PhieuThuKH>(() => query(collection(db, 'PhieuThu'), where('KhachHangId', '==', id)), [id])
  const cn = useNgheMot<CongNoKH>(() => doc(db, 'CongNoKhach', id), [id])


  // Chuyến đã chốt (HoanThanh) thì ghi nợ mới vào sổ. Lấy cả hoá đơn trả đủ, không thì phiếu thu ghi nhầm "chờ chốt chuyến".
  const [daChot, setDaChot] = useState<Set<string> | null>(null)
  const canChuyen = useMemo(() => [...new Set((hd ?? []).map((h) => h.ChuyenId))].sort().join(','), [hd])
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
  const dsHd = useMemo(
    () => (hd ?? [])
      .map((h) => {
        const s = soSanh(h)
        return { h, s, tt: thanhToanHD(h, s.tienHang), ma: maHoaDon(h.id, h.DonId ? donTheoId.get(h.DonId)?.MaDon : undefined, h.MaHD), trangThai: trangThaiHD(h, s.lech) }
      })
      .sort((a, b) => b.h.Ngay.localeCompare(a.h.Ngay) || (b.h.GioMay ?? 0) - (a.h.GioMay ?? 0)),
    [hd, donTheoId],
  )
  const dsPt = useMemo(() => [...(pt ?? [])].sort((a, b) => ngayCuaPT(b).localeCompare(ngayCuaPT(a)) || (b.GioMay ?? 0) - (a.GioMay ?? 0)), [pt])

  // Thanh toán theo hoá đơn: theo phân bổ người thu chọn, phần còn lại cũ trước (phanBoNo).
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
      dsPt.map((p) => ({ id: p.id, ma: maPhieuThu(p.id), ngay: ngayCuaPT(p), thuTu: p.GioMay, soTien: p.TienMat + ckThat(p.ChuyenKhoan, p.CK), phanBo: p.PhanBo ?? undefined })).filter((x) => x.soTien > 0),
    )
  }, [hd, pt, cn, dsHd, dsPt, daChot])

  const so = useMemo(() => {
    if (!hd || !pt || !daChot || cn === undefined) return null
    const sk = [
      ...dsHd.flatMap(({ h, ma }) => suKienTuHoaDon({ ...h, ma }, daChot.has(h.ChuyenId))),
      ...dsPt.flatMap((p) => suKienTuPhieuThu(p, ngayCuaPT(p))),
    ]
    return soCaiNo(cn?.DauKy?.NoTien ?? 0, sk, cn ? cn.NoTien ?? 0 : null)
  }, [hd, pt, daChot, cn, dsHd, dsPt])

  return { don, hd, pt, cn, daChot, donTheoId, dsHd, dsPt, pb, so, loi: loiDon ?? loiHd ?? loiPt }
}
