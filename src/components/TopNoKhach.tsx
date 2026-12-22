// Tổng quan: 10 khách đang nợ tiền nhiều nhất (22/12/2026, Vicky). Nợ HIỆN TẠI
// (CongNoKhach.NoTien — hoá đơn đã chốt chuyến trừ phiếu thu), không theo kỳ chọn.
// Chỉ đọc 10 dòng đầu; tổng nợ cả hệ thống tính bằng phép cộng trên máy chủ (rẻ, cần mạng).
import { useEffect, useState } from 'react'
import { collection, count, documentId, getAggregateFromServer, limit, orderBy, query, sum, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'

interface No { NoTien: number; TenKhach?: string }
const dangNo = () => query(collection(db, 'CongNoKhach'), where('NoTien', '>', 0))

export default function TopNoKhach({ xemHet }: { xemHet?: () => void }) {
  const { ds, loi } = useNghe<No>(() => query(dangNo(), orderBy('NoTien', 'desc'), limit(10)), [])
  const ma = (ds ?? []).map((x) => x.id)
  // Tên, mã lấy từ hồ sơ khách (tên trong sổ nợ có thể là tên cũ).
  const { ds: khach } = useNghe<{ Ten?: string; MaKH?: string }>(
    () => query(collection(db, 'KhachHang'), where(documentId(), 'in', ma.length ? ma : ['-'])), [ma.join()])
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
      {!ds ? <p className="ghi-chu">Đang tải…</p> : !top.length ? <p className="ghi-chu">Không có khách nào đang nợ.</p> : (
        <ol className="top-muoi">
          {top.map((x) => {
            const k = hoSo.get(x.id)
            const ten = k?.Ten || x.TenKhach || 'Khách chưa rõ tên'
            return (
              <li key={x.id}>
                <span className="top-ten" title={ten}>{ten}{k?.MaKH && <small> · {k.MaKH}</small>}</span>
                <span className="top-thanh"><span style={{ width: `${(x.NoTien / max) * 100}%` }} /></span>
                <span className="top-so">{dinhDangSo(x.NoTien)}đ</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
