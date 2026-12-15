// Ô ký tên bằng ngón tay (15/12/2026). Trả ảnh PNG nền trắng (data URL) đã thu
// nhỏ — đủ nhìn rõ, nhẹ để lưu (thường 5–25 KB).
import { useEffect, useRef, useState } from 'react'

const RONG = 600, CAO = 220

export default function KyTen({ doi }: { doi: (anh: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ve = useRef(false)
  const [coNet, setCoNet] = useState(false)

  useEffect(() => { xoa() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function ctx() {
    const c = ref.current!
    const x = c.getContext('2d')!
    x.lineWidth = 3; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#111827'
    return x
  }
  function diem(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = ref.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * RONG, ((e.clientY - r.top) / r.height) * CAO] as const
  }
  function xoa() {
    const c = ref.current
    if (!c) return
    const x = c.getContext('2d')!
    x.fillStyle = '#fff'; x.fillRect(0, 0, RONG, CAO)
    setCoNet(false); doi(null)
  }
  function batDau(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault()
    ref.current!.setPointerCapture(e.pointerId)
    ve.current = true
    const [a, b] = diem(e)
    const x = ctx(); x.beginPath(); x.moveTo(a, b); x.lineTo(a + 0.1, b + 0.1); x.stroke()
  }
  function di(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!ve.current) return
    e.preventDefault()
    const [a, b] = diem(e)
    const x = ctx(); x.lineTo(a, b); x.stroke()
    if (!coNet) setCoNet(true)
  }
  function ket() {
    if (!ve.current) return
    ve.current = false
    if (coNet) doi(ref.current!.toDataURL('image/png'))
  }
  return (
    <div className="ky-ten">
      <canvas ref={ref} width={RONG} height={CAO} aria-label="Ô ký tên của khách"
        onPointerDown={batDau} onPointerMove={di} onPointerUp={ket} onPointerCancel={ket} onPointerLeave={ket} />
      <div className="ky-ten-chan">
        <span className="ghi-chu">{coNet ? '✓ Đã ký' : 'Khách ký vào khung trên'}</span>
        <button type="button" className="nut-vien dh-nho" onClick={xoa} disabled={!coNet}>Ký lại</button>
      </div>
    </div>
  )
}
