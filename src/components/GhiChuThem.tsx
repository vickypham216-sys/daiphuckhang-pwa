// Ghi chú thêm cho đơn hàng / hoá đơn (15/12 hoá đơn; 17/12/2026 thêm đơn hàng, Vicky).
// Chỉ thêm, không sửa / xoá — giữ dấu ai ghi gì, lúc nào. Rules kiểm quyền ghi.
// Hoá đơn và đơn đặt cùng id (PhieuGiao.DonId == id), nên màn này hiện thêm
// ghi chú của chứng từ kia (chỉ đọc) để không ai phải mở hai nơi.
import { useState } from 'react'
import { addDoc, collection, doc, serverTimestamp, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'

type Noi = 'DonHang' | 'PhieuGiao'
interface GC { NoiDung: string; TenNguoiTao: string; Luc?: Timestamp }

const lucTs = (ts?: Timestamp) => ts?.toDate
  ? ts.toDate().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
  : 'đang lưu…'

function useGhiChu(noi: Noi, id: string | null) {
  const { ds, loi } = useNghe<GC>(() => collection(db, noi, id ?? '-', 'GhiChu'), [noi, id])
  return { ds: (ds ?? []).slice().sort((a, b) => (a.Luc?.toMillis() ?? Infinity) - (b.Luc?.toMillis() ?? Infinity)), tai: ds === null, loi }
}

export default function GhiChuThem({ noi, id, kem, uid, tenToi, coGhi, goiY }: {
  noi: Noi; id: string; /** id chứng từ đi kèm (hoá đơn ↔ đơn) — hiện ghi chú của nó, chỉ đọc. */ kem?: string | null
  uid: string; tenToi: string; coGhi: boolean; goiY?: string
}) {
  const minh = useGhiChu(noi, id)
  const noiKem: Noi = noi === 'DonHang' ? 'PhieuGiao' : 'DonHang'
  const ben = useGhiChu(noiKem, kem ?? null)
  const [nd, setNd] = useState('')
  const [ban, setBan] = useState(false)
  const [loiGhi, setLoiGhi] = useState<string | null>(null)
  const ten = noi === 'DonHang' ? 'đơn hàng' : 'hoá đơn'
  async function ghi() {
    const t = nd.trim()
    if (!t) return
    setBan(true); setLoiGhi(null)
    try {
      await addDoc(collection(db, noi, id, 'GhiChu'), { NoiDung: t.slice(0, 500), TaoBoi: uid, TenNguoiTao: tenToi, Luc: serverTimestamp() })
      setNd('')
    } catch (e) {
      setLoiGhi((e as { code?: string }).code === 'permission-denied' ? 'Bạn không có quyền ghi chú ở đây.' : (e as Error).message)
    }
    setBan(false)
  }
  const dsBen = kem && !ben.loi ? ben.ds : []
  // Ghi chú tài xế ghi lúc giao (PhieuGiao.GhiChuGiao, 17/12/2026) — hiện ở cả đơn và hoá đơn.
  const idPhieu = noi === 'PhieuGiao' ? id : kem ?? null
  const phieu = useNgheMot<{ GhiChuGiao?: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp }>(
    () => (idPhieu ? doc(db, 'PhieuGiao', idPhieu) : null), [idPhieu])
  return (
    <div className="hd-khoi hd-ghichu">
      <h3>Ghi chú {ten}{minh.ds.length > 0 && ` (${minh.ds.length})`}</h3>
      {minh.loi && <p className="loi">{minh.loi}</p>}
      {phieu?.GhiChuGiao && (
        <ul className="hd-gc-ds"><li><p>🚚 {phieu.GhiChuGiao}</p><small className="ghi-chu">Ghi lúc giao · {phieu.TenNguoiTao ?? ''} · {lucTs(phieu.TaoLuc)}</small></li></ul>
      )}
      {!minh.tai && minh.ds.length === 0 && !phieu?.GhiChuGiao && <p className="ghi-chu">Chưa có ghi chú.</p>}
      {minh.ds.length > 0 && (
        <ul className="hd-gc-ds">
          {minh.ds.map((g) => <li key={g.id}><p>{g.NoiDung}</p><small className="ghi-chu">{g.TenNguoiTao} · {lucTs(g.Luc)}</small></li>)}
        </ul>
      )}
      {coGhi && (
        <div className="hd-gc-o">
          <textarea value={nd} maxLength={500} rows={2} placeholder={goiY ?? 'VD: khách hẹn chuyển khoản thứ 6; đã gọi xác nhận…'} aria-label={`Ghi chú ${ten}`}
            onChange={(e) => setNd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ghi() }} />
          <button className="dh-nho" onClick={ghi} disabled={ban || !nd.trim()}>{ban ? 'Đang lưu…' : 'Lưu ghi chú'}</button>
        </div>
      )}
      {loiGhi && <p className="loi" role="alert">{loiGhi}</p>}
      {dsBen.length > 0 && (
        <>
          <h4>Ghi chú bên {noiKem === 'DonHang' ? 'đơn hàng' : 'hoá đơn'} ({dsBen.length})</h4>
          <ul className="hd-gc-ds">
            {dsBen.map((g) => <li key={g.id}><p>{g.NoiDung}</p><small className="ghi-chu">{g.TenNguoiTao} · {lucTs(g.Luc)}</small></li>)}
          </ul>
        </>
      )}
    </div>
  )
}
