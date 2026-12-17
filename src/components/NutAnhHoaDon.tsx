// Nút "Gửi / lưu hoá đơn" — dùng ở Hoá đơn (văn phòng) và danh sách đã giao (tài xế).
// 17/12/2026: thêm PDF + menu. Điện thoại: Chia sẻ (Zalo…) ảnh hoặc PDF.
// Máy tính (share của Windows không có Zalo): Chép ảnh → dán Zalo PC (Ctrl+V),
// Tải ảnh, Tải PDF.
import { useEffect, useRef, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { HoaDon } from '../lib/hoaDon'
import { chepAnh, chiaSeFile, coChiaSeFile, pdfTuCanvas, taiVe, veCanvasHoaDon } from '../lib/anhHoaDon'

type Viec = 'chiase-anh' | 'chiase-pdf' | 'chep' | 'tai-anh' | 'tai-pdf'

export default function NutAnhHoaDon({ id, h, ma, nho }: { id: string; h: HoaDon; ma: string; nho?: boolean }) {
  const [mo, setMo] = useState(false)
  const [ban, setBan] = useState(false)
  const [tin, setTin] = useState<string | null>(null)
  const khung = useRef<HTMLSpanElement>(null)
  // Tên file KHÔNG dấu: một số trình duyệt đổi tên có dấu thành "download".
  const ten = `${ma} ${h.TenKhach}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^\w .()-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'hoa-don'
  const thu = new File([new Blob()], ten + '.png', { type: 'image/png' })
  const dienThoai = coChiaSeFile(thu)
  const chepDuoc = typeof window !== 'undefined' && 'ClipboardItem' in window && !!navigator.clipboard?.write

  useEffect(() => {
    if (!mo) return
    const dong = (e: MouseEvent) => { if (!khung.current?.contains(e.target as Node)) setMo(false) }
    document.addEventListener('mousedown', dong)
    return () => document.removeEventListener('mousedown', dong)
  }, [mo])

  async function veCanvas() {
    const ky = h.KyNhan ? await getDoc(doc(db, 'ChuKy', id)).then((s) => (s.data()?.Anh as string | undefined) ?? null).catch(() => null) : null
    return veCanvasHoaDon(h, ma, ky)
  }
  const thanhPng = (c: HTMLCanvasElement) => new Promise<Blob>((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error('Không tạo được ảnh'))), 'image/png'))

  async function lam(v: Viec) {
    setMo(false); setBan(true); setTin(null)
    try {
      if (v === 'chep') {
        const ok = await chepAnh(veCanvas().then(thanhPng))
        setTin(ok ? 'Đã chép ảnh — mở Zalo, bấm Ctrl+V để dán.' : 'Trình duyệt không cho chép ảnh — dùng "Tải ảnh".')
        setBan(false); return
      }
      const c = await veCanvas()
      const png = () => thanhPng(c)
      if (v === 'chiase-anh') await chiaSeFile(new File([await png()], ten + '.png', { type: 'image/png' }))
      else if (v === 'chiase-pdf') await chiaSeFile(new File([await pdfTuCanvas(c)], ten + '.pdf', { type: 'application/pdf' }))
      else if (v === 'tai-anh') { taiVe(await png(), ten + '.png'); setTin('Đã tải ảnh về thư mục Downloads.') }
      else { taiVe(await pdfTuCanvas(c), ten + '.pdf'); setTin('Đã tải PDF về thư mục Downloads.') }
    } catch (e) { setTin((e as Error).message) }
    setBan(false)
  }

  return (
    <span className="nut-hd" ref={khung}>
      <button type="button" className={'nut-vien' + (nho ? ' dh-nho' : '')} onClick={() => setMo(!mo)} disabled={ban} aria-expanded={mo}>
        {ban ? 'Đang tạo…' : '📤 Gửi / lưu hoá đơn ▾'}
      </button>
      {mo && (
        <span className="nut-hd-menu" role="menu">
          {dienThoai && <button type="button" role="menuitem" onClick={() => lam('chiase-anh')}>📲 Chia sẻ ảnh (Zalo…)</button>}
          {dienThoai && <button type="button" role="menuitem" onClick={() => lam('chiase-pdf')}>📲 Chia sẻ PDF</button>}
          {!dienThoai && chepDuoc && <button type="button" role="menuitem" onClick={() => lam('chep')}>📋 Chép ảnh — dán vào Zalo (Ctrl+V)</button>}
          <button type="button" role="menuitem" onClick={() => lam('tai-anh')}>⬇ Tải ảnh (PNG)</button>
          <button type="button" role="menuitem" onClick={() => lam('tai-pdf')}>⬇ Tải PDF</button>
        </span>
      )}
      {tin && <small className="ghi-chu">{tin}</small>}
    </span>
  )
}
