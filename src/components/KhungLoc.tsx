// Khung "lọc bên trái + nội dung bên phải" kiểu KiotViet (15/12/2026), dùng chung
// cho cụm Kế toán. Laptop: cột lọc cố định bên trái. Điện thoại: cột lọc thành
// ngăn kéo, mở bằng nút "Bộ lọc" (truyền nutLoc vào thanh trên cùng).
import { useState, type ReactNode } from 'react'

export function NhomLoc({ ten, children, mo = true }: { ten: string; children: ReactNode; mo?: boolean }) {
  return (
    <details className="dh2-nhom" open={mo}>
      <summary>{ten}</summary>
      {children}
    </details>
  )
}

export function ORadio<T extends string | number>({ nhom, gt, dang, dat, children }: { nhom: string; gt: T; dang: T; dat: (v: T) => void; children: ReactNode }) {
  return (
    <label className="dh2-o-tt">
      <input type="radio" name={nhom} checked={gt === dang} onChange={() => dat(gt)} />
      <span>{children}</span>
    </label>
  )
}

/** `dau(nutLoc)`: thanh trên cùng bên phải; đặt nutLoc vào chỗ nút (chỉ hiện trên điện thoại). */
export default function KhungLoc({ nhan, loc, dau, xemNhan, children }: {
  nhan: string
  loc: ReactNode
  dau: (nutLoc: ReactNode) => ReactNode
  xemNhan?: string
  children: ReactNode
}) {
  const [mo, setMo] = useState(false)
  const nutLoc = <button className="nut-vien dh-nho chi-dien-thoai" onClick={() => setMo(true)}>Bộ lọc</button>
  return (
    <div className="man man-rong dh2 kl">
      {mo && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMo(false)} />}
      <aside className={'dh2-trai' + (mo ? ' mo' : '')} aria-label={nhan}>
        <div className="dh2-trai-dau chi-dien-thoai">
          <b>Bộ lọc</b>
          <button className="hop-dong" onClick={() => setMo(false)} aria-label="Đóng">✕</button>
        </div>
        {loc}
        <div className="dh2-trai-cuoi chi-dien-thoai">
          <button className="dh-nho" onClick={() => setMo(false)}>{xemNhan ?? 'Xem kết quả'}</button>
        </div>
      </aside>
      <div className="dh2-phai">
        <section className="the the-rong dh2-dau">{dau(nutLoc)}</section>
        {children}
      </div>
    </div>
  )
}
