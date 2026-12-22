// "Trên xe" từ đâu ra (22/12/2026, Vicky): xe nào → chuyến ngày nào → đơn nào.
// Cách tính: src/lib/tonKho.ts (chuoiChuyen, nguonChuyen). Có nút nhận hàng về kho
// (máy chủ nhanHangTuXe) và kết thúc chuyến thay tài xế (tuChotChuyen).
import { useState } from 'react'
import { collection, query, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useQuyen } from '../lib/quyen'
import LichSuDon, { type BiSua } from './LichSuDon'
import { chuoiChuyen, nguonChuyen, type DonXe, type GiaoXe, type XuatXe } from '../lib/tonKho'
import type { BangTon } from '../../functions/src/tonTheo'

const so = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))
const dau = (n: number) => (n > 0 ? '+' : '') + so(n)
const LUI = 45
const TOI_DA = 25 // chuyến — truy vấn "in" của Firestore tối đa 30 mã

export interface XeCo { id: string; bienSo: string; con: number; chay: { id: string; Ngay: string; SoChuyen: number; TrangThai: string; TaiXe?: { HoTen: string } } | null }

export default function NguonTrenXe({ sp, ten, dvt, xe, bang }: { sp: string; ten: string; dvt: string; xe: XeCo[]; bang: BangTon }) {
  const [tu] = useState(() => ngayVN(-LUI))
  const { ds: px, loi } = useNghe<Omit<XuatXe, 'id' | 'luc'> & { XeId: string; TaoLuc?: Timestamp }>(
    () => query(collection(db, 'PhieuXuat'), where('Ngay', '>=', tu)), [tu])
  return (
    <div className="nguon-xe">
      <p className="ghi-chu">{ten} trên xe = hàng xuất lên xe − hàng đã giao, cộng dồn qua các chuyến.</p>
      {loi && <p className="loi">{loi}</p>}
      {!px ? <p className="dang-tai">Đang tải…</p> : xe.map((x) => (
        <MotXe key={x.id} x={x} sp={sp} ten={ten} dvt={dvt} bang={bang}
          xuat={px.filter((p) => p.XeId === x.id).map((p) => ({ ...p, luc: p.TaoLuc?.toMillis() ?? 0 }))} />
      ))}
    </div>
  )
}

function MotXe({ x, sp, ten, dvt, bang, xuat }: { x: XeCo; sp: string; ten: string; dvt: string; bang: BangTon; xuat: XuatXe[] }) {
  const { co } = useQuyen()
  const chuoi = chuoiChuyen(xuat, sp, bang).slice(0, TOI_DA)
  const ids = chuoi.map((c) => c.id)
  const k = ids.join(',')
  const { ds: don } = useNghe<Omit<DonXe, 'id' | 'suaLuc' | 'suaDonLuc' | 'DongBanDau'> & BiSua & { SuaLuc?: Timestamp }>(
    () => query(collection(db, 'DonHang'), where('ChuyenId', 'in', ids.length ? ids : ['-'])), [k])
  const { ds: giao } = useNghe<Omit<GiaoXe, 'id'>>(
    () => query(collection(db, 'PhieuGiao'), where('ChuyenId', 'in', ids.length ? ids : ['-'])), [k])
  const [sl, setSl] = useState(String(Math.max(0, x.con)))
  const [ban, setBan] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)

  const cac = don && giao ? chuoi.map((c) => nguonChuyen(c, don.map((d) => ({ ...d, suaLuc: d.SuaLuc?.toMillis(), suaDonLuc: (d.SuaDonLuc as Timestamp | undefined)?.toMillis() })), giao, sp, bang)) : null
  // Chuyến đang chạy luôn hiện; chuyến cũ chỉ hiện khi làm lệch số trên xe.
  const hien = (cac ?? []).filter((c) => c.lech !== 0 || c.id === x.chay?.id)
  const khac = cac ? x.con - cac.reduce((n, c) => n + c.lech, 0) : 0

  async function lam(viec: () => Promise<string>) {
    setBan(true); setLoi(null); setTin(null)
    try { setTin(await viec()) } catch (e) { setLoi(loiMayChu(e)) } finally { setBan(false) }
  }
  const nhan = () => {
    const n = x.con < 0 ? x.con : docSo(sl) ?? 0
    if (x.con > 0 && (n < 1 || n > x.con)) return setLoi(`Số nhận về kho phải từ 1 đến ${x.con}.`)
    if (!confirm(n < 0
      ? `Trừ kho ${-n} ${dvt} ${ten}, xe ${x.bienSo} về 0?\n\nDùng khi xe đã giao nhiều hơn số ghi lúc xuất. Tổng kho + xe không đổi.`
      : `Nhận ${n} ${dvt} ${ten} từ xe ${x.bienSo} về kho?\n\nĐếm hàng thật trước khi bấm.`)) return
    void lam(async () => {
      await goi('nhanHangTuXe', { XeId: x.id, SanPhamId: sp, SoLuong: Math.abs(n), DangCo: x.con })
      return n < 0 ? 'Đã trừ kho.' : `Đã nhận ${n} ${dvt} về kho.`
    })
  }
  const ketThuc = () => {
    if (!x.chay || !confirm(`Kết thúc chuyến ${x.chay.SoChuyen} ngày ${hienNgay(x.chay.Ngay)} của xe ${x.bienSo} thay tài xế?\n\nHỏi tài xế trước: máy còn phiếu giao hoặc phiếu thu nợ chưa gửi thì KHÔNG bấm. Công nợ khách sẽ vào sổ, hàng còn lại nằm trên xe.`)) return
    void lam(async () => { await goi('tuChotChuyen', { ChuyenId: x.chay!.id, KetThucThay: true }); return 'Đã kết thúc chuyến.' })
  }

  return (
    <section className="nguon-mot-xe">
      <h4>🚚 {x.bienSo}: <b className={x.con < 0 ? 'chu-loi' : ''}>{so(x.con)}</b> {dvt}</h4>
      <p className="ghi-chu">{x.chay
        ? `Đang chạy chuyến ${x.chay.SoChuyen} ngày ${hienNgay(x.chay.Ngay)}${x.chay.TaiXe ? ` · ${x.chay.TaiXe.HoTen}` : ''}.`
        : 'Xe không còn chuyến nào đang chạy.'}{' '}
        {x.con < 0 ? `Số âm: đã giao nhiều hơn số ghi lúc xuất ${-x.con} ${dvt}. Kho đang ghi dư đúng số này.`
          : x.con > 0 && !x.chay ? 'Đây là hàng chưa giao được từ chuyến trước, chưa ai nhận về kho.' : ''}</p>
      {!cac ? <p className="dang-tai">Đang tải…</p> : hien.map((c) => (
        <div key={c.id} className="nguon-chuyen">
          <p><b>{hienNgay(c.ngay)} · chuyến {c.soChuyen}</b>: lên xe {so(c.xuat)}, đã giao {so(c.giao)} → <b className={c.lech < 0 ? 'chu-loi' : ''}>{dau(c.lech)}</b></p>
          <ul>
            {c.don.map((d, i) => (
              <li key={i} className={d.dat !== d.giao ? 'lech' : ''}>{d.ten}{d.ma ? ` (${d.ma})` : ''}: đặt {so(d.dat)}, giao {so(d.giao)}{d.vi && ` · ${d.vi}`}
                {d.donId && <LichSuDon loai="DonHang" id={d.donId} d={don!.find((k) => k.id === d.donId)!} />}</li>
            ))}
            {c.ngoaiDon !== 0 && <li className="lech">{c.ngoaiDon < 0
              ? `Đơn hiện nhiều hơn số lên xe ${so(-c.ngoaiDon)}: đơn được sửa tăng sau khi xe đi.`
              : `Lên xe nhiều hơn đơn ${so(c.ngoaiDon)}: ${c.don.some((d) => d.vi.includes('đơn sửa sau khi xe đi')) ? 'xem đơn có dấu “Đã sửa” ở trên.' : 'đơn được chuyển xe khác sau khi xe đi, hoặc kho xuất dư.'}`}</li>}
          </ul>
        </div>
      ))}
      {cac && khac !== 0 && <p className="ghi-chu">{dau(khac)}: không gắn với chuyến nào trong {LUI} ngày qua (hàng để lại từ lâu, sửa hoá đơn sau khi chốt, hoặc đã nhận về kho một phần).</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {co('xuatkho') && x.con > 0 && !x.chay && (
        <p className="canh-bao">Bấm “Nhận về kho” thì kho tăng thêm đúng số đó. Nếu hàng đã nằm trong kho và đã được đếm vào tồn rồi, nhận xong phải đặt lại tồn theo số đếm thật, không thì kho dư.</p>
      )}
      {co('xuatkho') && x.con !== 0 && !x.chay && (
        <div className="nguon-nut">
          {x.con > 0 && <label>Số đếm thật trên xe <input inputMode="numeric" value={sl} onChange={(e) => setSl(e.target.value)} /></label>}
          <button type="button" disabled={ban} onClick={nhan}>{ban ? 'Đang lưu…' : x.con > 0 ? 'Nhận về kho' : `Trừ kho ${-x.con}, đưa xe về 0`}</button>
        </div>
      )}
      {co('xuatkho') && x.chay?.TrangThai === 'DangGiao' && don && giao && (
        <div className="nguon-nut">
          <button type="button" className="nut-vien" disabled={ban} onClick={ketThuc}>{ban ? 'Đang lưu…' : 'Kết thúc chuyến thay tài xế'}</button>
        </div>
      )}
    </section>
  )
}
