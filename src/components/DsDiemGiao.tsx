// Danh sách điểm giao hộ của một đơn đại lý (17/12/2026).
import type { DiemGiao } from '../lib/donHang'

export default function DsDiemGiao({ ds }: { ds: DiemGiao[] }) {
  return (
    <ol className="ds-diem-giao">
      {ds.map((x, i) => (
        <li key={i}>
          <b>{x.Ten}</b>
          {x.Hang && <span> — {x.Hang}</span>}
          <small>📍 {x.DiaChi}{x.SoDienThoai && <> · 📞 <a className="goi" href={`tel:${x.SoDienThoai}`}>{x.SoDienThoai}</a></>}</small>
        </li>
      ))}
    </ol>
  )
}
