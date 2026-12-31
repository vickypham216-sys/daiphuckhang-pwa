// Ảnh chụp phiếu giao giấy (31/12/2026, Vicky): chụp ngay trong form giao hoặc bổ sung sau.
// Lưu AnhPhieuGiao/{mã phiếu}__{giờ máy}. Mất sóng vẫn lưu được, có mạng tự gửi.
import { useEffect, useMemo, useRef, useState } from 'react'
import { collection, doc, query, serverTimestamp, setDoc, where, type WriteBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { auth } from '../lib/auth'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { nenAnhPhieu } from '../lib/layViTri'
import { xoaKemNhatKy } from '../lib/ghiNhatKy'

export const SO_ANH_PHIEU = 3
interface Anh { PhieuId: string; Anh: string; TaoBoi: string; TenNguoiTao: string }

const duAnh = (phieuId: string, anh: string, tenToi: string) =>
  ({ PhieuId: phieuId, Anh: anh, TaoBoi: auth.currentUser?.uid ?? '', TenNguoiTao: tenToi, Luc: serverTimestamp() })
/** Ghi các ảnh đã chụp trong form, cùng lượt với phiếu giao (hoặc riêng khi không có batch). */
export function ghiAnhPhieu(phieuId: string, ds: string[], tenToi: string, b?: WriteBatch): Promise<void> {
  const luc = Date.now()
  const viec = ds.map((a, i) => {
    const ref = doc(db, 'AnhPhieuGiao', `${phieuId}__${luc + i}`)
    if (b) { b.set(ref, duAnh(phieuId, a, tenToi)); return undefined }
    return setDoc(ref, duAnh(phieuId, a, tenToi))
  })
  return Promise.all(viec).then(() => undefined)
}

interface Muc { key: string; anh: string; nguoi?: string; xoa?: () => void }

function KhungAnh({ ds, them, loi, setLoi }: { ds: Muc[]; them?: (anh: string) => void; loi: string | null; setLoi: (l: string | null) => void }) {
  const o = useRef<HTMLInputElement>(null)
  const [ban, setBan] = useState(false)
  const [xem, setXem] = useState<string | null>(null)
  const [phong, setPhong] = useState(false)
  const m = ds.find((x) => x.key === xem)
  useEffect(() => {
    if (!xem) return
    // Chặn trước để Esc chỉ đóng ảnh, không đóng luôn hoá đơn bên dưới.
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setXem(null) } }
    document.addEventListener('keydown', k, true)
    return () => document.removeEventListener('keydown', k, true)
  }, [xem])
  async function chon(tep: File | undefined) {
    if (!tep || !them) return
    setLoi(null); setBan(true)
    try { them(await nenAnhPhieu(tep)) } catch (e) { setLoi((e as Error).message) }
    setBan(false)
  }
  return (
    <>
      <div className="ap-ds">
        {ds.map((x, i) => (
          <button key={x.key} type="button" className="nk-anh ap-anh" onClick={() => { setPhong(false); setXem(x.key) }} aria-label={`Xem ảnh phiếu ${i + 1}`}><img src={x.anh} alt={`Phiếu giao ${i + 1}`} /></button>
        ))}
        {them && ds.length < SO_ANH_PHIEU && (
          <button type="button" className="nut-vien ap-them" disabled={ban} onClick={() => o.current?.click()}>{ban ? 'Đang xử lý ảnh…' : ds.length ? '📷 Chụp thêm' : '📷 Chụp phiếu giao'}</button>
        )}
      </div>
      <input ref={o} type="file" accept="image/*" capture="environment" hidden aria-label="Ảnh phiếu giao" onChange={(e) => { void chon(e.target.files?.[0]); e.target.value = '' }} />
      {loi && <p className="loi" role="alert">{loi}</p>}
      {m && (
        <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && setXem(null)}>
          <div className="hop hop-ct" role="dialog" aria-modal="true" aria-label="Ảnh phiếu giao">
            <div className="hop-dau"><h2>Ảnh phiếu giao</h2><button type="button" className="hop-dong" aria-label="Đóng" onClick={() => setXem(null)}>✕</button></div>
            <div className="ap-to"><img className={phong ? 'phong' : undefined} src={m.anh} alt="Phiếu giao" onClick={() => setPhong(!phong)} /></div>
            <small className="ghi-chu">Chạm vào ảnh để {phong ? 'thu nhỏ' : 'phóng to'}.</small>
            {m.nguoi && <p className="ghi-chu">{m.nguoi} chụp</p>}
            {m.xoa && <button type="button" className="nut-vien nut-nguy-vien" onClick={() => { m.xoa!(); setXem(null) }}>{m.nguoi ? 'Xoá ảnh này' : 'Bỏ ảnh, chụp lại'}</button>}
          </div>
        </div>
      )}
    </>
  )
}

/** Trong form giao: ảnh còn nằm trên máy, lưu cùng phiếu. */
export function ChupPhieu({ ds, doi }: { ds: string[]; doi: (ds: string[]) => void }) {
  const [loi, setLoi] = useState<string | null>(null)
  return <KhungAnh loi={loi} setLoi={setLoi} them={(a) => doi([...ds, a])}
    ds={ds.map((a, i) => ({ key: String(i), anh: a, xoa: () => doi(ds.filter((_, j) => j !== i)) }))} />
}

/** Phiếu đã lưu: xem, chụp bổ sung, xoá ảnh nhầm (quyền Sửa hoá đơn). */
export default function AnhPhieu({ phieuId, ten, tenToi, duocThem }: { phieuId: string; ten: string; tenToi: string; duocThem: boolean }) {
  const { co } = useQuyen()
  const { ds, loi: loiDoc } = useNghe<Anh>(() => query(collection(db, 'AnhPhieuGiao'), where('PhieuId', '==', phieuId)), [phieuId])
  const [loi, setLoi] = useState<string | null>(null)
  const xep = useMemo(() => [...(ds ?? [])].sort((a, b) => a.id.localeCompare(b.id)), [ds])
  if (loiDoc) return <p className="loi">{loiDoc}</p>
  if (!ds) return <p className="ghi-chu">Đang tải ảnh phiếu…</p>
  const hong = (e: unknown) => setLoi((e as { code?: string }).code === 'permission-denied' ? 'Không lưu được: bạn không có quyền với phiếu này.' : (e as Error).message)
  return (
    <>
      {xep.length === 0 && !duocThem && <p className="ghi-chu">Chưa có ảnh phiếu giao.</p>}
      <KhungAnh loi={loi} setLoi={setLoi} them={duocThem ? (a) => { ghiAnhPhieu(phieuId, [a], tenToi).catch(hong) } : undefined}
        ds={xep.map((x) => ({
          key: x.id, anh: x.Anh, nguoi: x.TenNguoiTao,
          xoa: co('suahd') ? () => { if (confirm('Xoá ảnh phiếu giao này?')) xoaKemNhatKy('AnhPhieuGiao', x.id, { Anh: `ảnh do ${x.TenNguoiTao} chụp` }, { moTa: 'Xoá ảnh phiếu giao', ten }).catch(hong) } : undefined,
        }))} />
    </>
  )
}
