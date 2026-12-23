// Tổng quan: 10 khách đang nợ tiền nhiều nhất (22/12/2026, Vicky). Nợ HIỆN TẠI
// (CongNoKhach.NoTien — hoá đơn đã chốt chuyến trừ phiếu thu), không theo kỳ chọn.
// Số ngày nợ: trả nợ cũ trước (lib/dsKhach). Hạn nợ chung CaiDat/HanNo, Quản trị đổi ngay tại đây.
// Chỉ đọc 10 dòng đầu; tổng nợ cả hệ thống tính bằng phép cộng trên máy chủ (rẻ, cần mạng).
import { useEffect, useMemo, useState } from 'react'
import { collection, count, doc, documentId, getAggregateFromServer, limit, orderBy, query, sum, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { ngayVN } from '../lib/donHang'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { HAN_NO_MAC_DINH, tinhTrangNo, tuoiNoTheoKhach, type PhieuKH, type ThuKH } from '../lib/dsKhach'
import { dinhDangSo } from '../lib/so'

const CAC_HAN = [7, 15, 30, 45, 60, 90]
interface No { NoTien: number; TenKhach?: string }
const dangNo = () => query(collection(db, 'CongNoKhach'), where('NoTien', '>', 0))

export default function TopNoKhach({ xemHet }: { xemHet?: () => void }) {
  const { ds, loi } = useNghe<No>(() => query(dangNo(), orderBy('NoTien', 'desc'), limit(10)), [])
  const ma = (ds ?? []).map((x) => x.id)
  // Tên lấy từ hồ sơ khách (tên trong sổ nợ có thể là tên cũ).
  const { ds: khach } = useNghe<{ Ten?: string }>(
    () => query(collection(db, 'KhachHang'), where(documentId(), 'in', ma.length ? ma : ['-'])), [ma.join()])
  const { ds: phieu } = useNghe<PhieuKH>(() => query(collection(db, 'PhieuGiao'), where('KhachHangId', 'in', ma.length ? ma : ['-'])), [ma.join()])
  const { ds: thu } = useNghe<ThuKH>(() => query(collection(db, 'PhieuThu'), where('KhachHangId', 'in', ma.length ? ma : ['-'])), [ma.join()])
  const { ds: chuyen } = useNghe<{ TrangThai: string }>(
    () => query(collection(db, 'Chuyen'), where('TrangThai', 'in', ['LapKeHoach', 'DaXuatKho', 'DangGiao', 'VeKho'])), [])
  const homNay = ngayVN()
  const tuoi = useMemo(() => ds && phieu && chuyen && thu
    && tuoiNoTheoKhach(new Map(ds.map((x) => [x.id, x.NoTien])), phieu, new Set(chuyen.map((c) => c.id)), homNay, thu), [ds, phieu, chuyen, homNay, thu])
  const { laAdmin } = useQuyen()
  const cd = useNgheMot<{ SoNgay?: number }>(() => doc(db, 'CaiDat', 'HanNo'), [])
  const han = cd?.SoNgay ?? HAN_NO_MAC_DINH
  const [loiHan, setLoiHan] = useState<string | null>(null)
  const doiHan = (n: number) => {
    setLoiHan(null)
    suaKemNhatKy('CaiDat', 'HanNo', 'set', { SoNgay: n }, { hanhDong: 'sua', moTa: `Hạn nợ ${han} → ${n} ngày`, ten: 'Hạn nợ khách', truoc: cd ?? {} })
      .catch(() => setLoiHan('Chưa đổi được hạn nợ — kiểm tra mạng rồi chọn lại.'))
  }
  const [tong, setTong] = useState<{ tien: number; so: number } | null>(null)
  const dau = (ds ?? []).map((x) => x.NoTien).join()
  useEffect(() => {
    if (!dau) return
    let huy = false
    getAggregateFromServer(dangNo(), { tien: sum('NoTien'), so: count() })
      .then((s) => { if (!huy) setTong(s.data()) }).catch(() => { if (!huy) setTong(null) })
    return () => { huy = true }
  }, [dau])
  if (loi) return null // không có quyền xem công nợ
  const hoSo = new Map((khach ?? []).map((k) => [k.id, k]))
  const top = ds ?? []
  const max = Math.max(1, ...top.map((x) => x.NoTien))
  const tt = new Map(tuoi && cd !== undefined ? top.map((x) => [x.id, tinhTrangNo(tuoi.get(x.id), han)]) : [])
  const soQua = [...tt.values()].filter((x) => x.qua).length
  const tongTop = top.reduce((t, x) => t + x.NoTien, 0)
  return (
    <section className="the the-rong tq-no">
      <div className="tq-dau">
        <h2>Top 10 khách đang nợ nhiều nhất</h2>
        {xemHet && <button className="nut-chu" onClick={xemHet}>Xem tất cả ›</button>}
      </div>
      <p className="ghi-chu">
        Nợ tiền tính đến hiện tại, gồm các chuyến đã chốt
        {tong && tong.tien > 0 && <> · tổng nợ <b>{dinhDangSo(tong.tien)}đ</b> của {dinhDangSo(tong.so)} khách{tong.so > top.length && `, ${top.length} khách này chiếm ${Math.round((tongTop / tong.tien) * 100)}%`}</>}
      </p>
      <div className="tq-han">
        {laAdmin ? (
          <label>Quá hạn khi nợ hơn{' '}
            <select value={han} disabled={cd === undefined} onChange={(e) => doiHan(Number(e.target.value))}>
              {[...new Set([...CAC_HAN, han])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} ngày</option>)}
            </select>
          </label>
        ) : <span>Quá hạn khi nợ hơn {han} ngày</span>}
        {tt.size > 0 && <b className={soQua ? 'so-am' : ''}>{soQua ? `${soQua} khách quá hạn` : 'Chưa có khách quá hạn'}</b>}
      </div>
      {loiHan && <p className="loi">{loiHan}</p>}
      {!ds ? <p className="ghi-chu">Đang tải…</p> : !top.length ? <p className="ghi-chu">Không có khách nào đang nợ.</p> : (
        <ol className="top-muoi">
          {top.map((x) => {
            const k = hoSo.get(x.id)
            const ten = k?.Ten || x.TenKhach || 'Khách chưa rõ tên'
            return (
              <li key={x.id} className={tt.get(x.id)?.qua ? 'qua-han' : ''}>
                <span className="top-ten" title={ten}>{ten}</span>
                <span className="top-thanh"><span style={{ width: `${(x.NoTien / max) * 100}%` }} /></span>
                <span className="top-so">{dinhDangSo(x.NoTien)}đ</span>
                <span className="no-ngay">{tt.get(x.id)?.chu ?? '…'}{tuoi && tuoi.get(x.id)?.dauKy && <small>có nợ đầu kỳ</small>}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
