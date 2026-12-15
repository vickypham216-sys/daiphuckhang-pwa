// Nút "Gửi / lưu hoá đơn" — dùng ở Hoá đơn (văn phòng) và danh sách đã giao (tài xế).
import { useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { HoaDon } from '../lib/hoaDon'
import { chiaSeHoacLuu, veAnhHoaDon } from '../lib/anhHoaDon'

export default function NutAnhHoaDon({ id, h, ma, nho }: { id: string; h: HoaDon; ma: string; nho?: boolean }) {
  const [ban, setBan] = useState(false)
  const [tin, setTin] = useState<string | null>(null)
  async function bam() {
    setBan(true); setTin(null)
    try {
      const ky = h.KyNhan ? await getDoc(doc(db, 'ChuKy', id)).then((s) => (s.data()?.Anh as string | undefined) ?? null).catch(() => null) : null
      const blob = await veAnhHoaDon(h, ma, ky)
      const kq = await chiaSeHoacLuu(blob, `${ma} ${h.TenKhach}.png`.replace(/[\\/:*?"<>|]/g, ''))
      if (kq === 'luu') setTin('Đã lưu ảnh hoá đơn vào máy.')
    } catch (e) { setTin((e as Error).message) }
    setBan(false)
  }
  return (
    <>
      <button type="button" className={'nut-vien' + (nho ? ' dh-nho' : '')} onClick={bam} disabled={ban}>{ban ? 'Đang tạo…' : '📤 Gửi / lưu hoá đơn'}</button>
      {tin && <small className="ghi-chu">{tin}</small>}
    </>
  )
}
