// Nút "Gửi / lưu hoá đơn" — dùng ở Hoá đơn (văn phòng) và danh sách đã giao (tài xế).
// 17/12/2026: thêm PDF + menu. Điện thoại: Chia sẻ (Zalo…) ảnh hoặc PDF.
// Máy tính (share của Windows không có Zalo): Chép ảnh → dán Zalo PC (Ctrl+V),
// Tải ảnh, Tải PDF.
// 31/12/2026 (Vicky: không chia sẻ được, phải tải về): ảnh + PDF vẽ SẴN khi mở menu, bấm Chia sẻ là gọi
// bảng chia sẻ ngay (iPhone từ chối nếu còn phải chờ mạng sau khi bấm). Chép ảnh / chép chữ có trên mọi máy;
// máy không cho chép hoặc chia sẻ lỗi → hiện ảnh để nhấn giữ.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { HoaDon } from '../lib/hoaDon'
import { chepAnh, chiaSeFile, coChiaSeFile, pdfTuCanvas, taiVe, veCanvasHoaDon } from '../lib/anhHoaDon'
import { chepChu, chuHoaDon } from '../lib/chuHoaDon'

interface San { png: File; pdf: File }
const thanhPng = (c: HTMLCanvasElement) => new Promise<Blob>((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error('Không tạo được ảnh'))), 'image/png'))
/** Chữ ký chưa tải được sau 5 giây (mất sóng) thì vẽ không có chữ ký, đừng để người dùng chờ mãi. */
const toiDa = <T,>(p: Promise<T>, khac: T) => Promise.race([p, new Promise<T>((ok) => setTimeout(() => ok(khac), 5000))])

/** Nút hay nằm sát đáy màn hình điện thoại: mở menu thì cuộn cho thấy đủ. */
const cuonMenu = (e: HTMLElement | null) => e?.scrollIntoView({ block: 'nearest' })

export default function NutAnhHoaDon({ id, h, ma, nho }: { id: string; h: HoaDon; ma: string; nho?: boolean }) {
  const [mo, setMo] = useState(false)
  const [san, setSan] = useState<San | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [xem, setXem] = useState<string | null>(null)
  const khung = useRef<HTMLSpanElement>(null)
  const dangVe = useRef<Promise<San> | null>(null)
  // Tên file KHÔNG dấu: một số trình duyệt đổi tên có dấu thành "download".
  const ten = `${ma} ${h.TenKhach}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^\w .()-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'hoa-don'
  const dienThoai = coChiaSeFile(new File([new Blob()], ten + '.png', { type: 'image/png' }))

  useEffect(() => {
    if (!mo) return
    const dong = (e: MouseEvent) => { if (!khung.current?.contains(e.target as Node)) setMo(false) }
    document.addEventListener('mousedown', dong)
    return () => document.removeEventListener('mousedown', dong)
  }, [mo])
  useEffect(() => () => { if (xem) URL.revokeObjectURL(xem) }, [xem])

  async function ve(): Promise<San> {
    const ky = h.KyNhan ? await toiDa(getDoc(doc(db, 'ChuKy', id)).then((s) => (s.data()?.Anh as string | undefined) ?? null).catch(() => null), null) : null
    const c = await veCanvasHoaDon(h, ma, ky)
    return { png: new File([await thanhPng(c)], ten + '.png', { type: 'image/png' }), pdf: new File([await pdfTuCanvas(c)], ten + '.pdf', { type: 'application/pdf' }) }
  }
  function batTat() {
    if (mo) return setMo(false)
    setTin(null); setSan(null); setMo(true)
    // Vẽ lại mỗi lần mở: hoá đơn có thể vừa được sửa.
    const v = ve(); dangVe.current = v
    v.then((s) => dangVe.current === v && setSan(s), (e) => dangVe.current === v && setTin((e as Error).message))
  }
  const hienAnh = (s: San) => setXem(URL.createObjectURL(s.png))

  // KHÔNG chờ gì trước navigator.share: trình duyệt chỉ cho mở bảng chia sẻ ngay trong lượt bấm.
  function chiaSe(f: File) {
    setMo(false)
    chiaSeFile(f).catch(() => { setTin('Máy không mở được bảng chia sẻ.'); if (san) hienAnh(san) })
  }
  async function chep() {
    setMo(false)
    const v = dangVe.current ?? ve()
    try {
      if (await chepAnh(v.then((s) => s.png))) return setTin(dienThoai ? 'Đã chép ảnh. Mở Zalo, nhấn giữ ô nhắn tin rồi chọn Dán.' : 'Đã chép ảnh. Mở Zalo, bấm Ctrl+V để dán.')
    } catch { /* máy không cho chép → hiện ảnh */ }
    v.then(hienAnh, (e) => setTin((e as Error).message))
  }
  async function chepNoiDung() {
    setMo(false)
    setTin((await chepChu(chuHoaDon(h, ma))) ? 'Đã chép nội dung. Mở Zalo rồi dán.' : 'Máy không cho chép.')
  }
  const tai = (f: File, loai: string) => { setMo(false); taiVe(f, f.name); setTin(`Đã tải ${loai} về máy.`) }

  return (
    <span className="nut-hd" ref={khung}>
      <button type="button" className={'nut-vien' + (nho ? ' dh-nho' : '')} onClick={batTat} aria-expanded={mo}>📤 Gửi / lưu hoá đơn ▾</button>
      {mo && (
        <span className="nut-hd-menu" role="menu" ref={cuonMenu}>
          {dienThoai && <button type="button" role="menuitem" disabled={!san} onClick={() => san && chiaSe(san.png)}>{san ? '📲 Chia sẻ ảnh (Zalo…)' : 'Đang tạo ảnh…'}</button>}
          {dienThoai && san && coChiaSeFile(san.pdf) && <button type="button" role="menuitem" onClick={() => chiaSe(san.pdf)}>📲 Chia sẻ PDF</button>}
          <button type="button" role="menuitem" onClick={chep}>📋 Chép ảnh, dán vào Zalo</button>
          <button type="button" role="menuitem" onClick={chepNoiDung}>📋 Chép nội dung chữ</button>
          <button type="button" role="menuitem" disabled={!san} onClick={() => san && tai(san.png, 'ảnh')}>⬇ Tải ảnh (PNG)</button>
          <button type="button" role="menuitem" disabled={!san} onClick={() => san && tai(san.pdf, 'PDF')}>⬇ Tải PDF</button>
        </span>
      )}
      {tin && <small className="ghi-chu" role="status">{tin}</small>}
      {xem && createPortal(
        <div className="hop-nen" onMouseDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setXem(null) }} onClick={(e) => e.stopPropagation()}>
          <div className="hop hop-anh-hd" role="dialog" aria-modal="true" aria-label="Ảnh hoá đơn">
            <div className="hop-dau"><h2>Ảnh hoá đơn</h2><button type="button" className="hop-dong" aria-label="Đóng" onClick={() => setXem(null)}>✕</button></div>
            <p>{dienThoai || matchMedia('(pointer: coarse)').matches ? 'Nhấn giữ vào ảnh, chọn Sao chép hoặc Chia sẻ.' : 'Bấm chuột phải vào ảnh, chọn Sao chép hình ảnh.'}</p>
            <img src={xem} alt={`Hoá đơn ${ma}`} />
          </div>
        </div>, document.body)}
    </span>
  )
}
