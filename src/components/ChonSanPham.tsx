// Ô "Thêm sản phẩm" gõ tên → chọn từng mặt hàng. Dùng chung: Đặt hàng, Hoá đơn bán tại kho.
import { useEffect, useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { CoId } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { FormBanGhi, boDau, type BanGhi } from '../screens/DanhMuc'
import { SAN_PHAM } from '../screens/cauHinhDanhMuc'

// Khớp khi MỌI từ gõ vào đều có trong tên (không dấu): "kiem up" → "Lavie Kiềm Úp 19L".
export const soAm = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))

export function khopTen(ten: string, tim: string) {
  const t = boDau(ten)
  return boDau(tim).split(/\s+/).filter(Boolean).every((w) => t.includes(w))
}

/** Popup "Thêm sản phẩm" ngay trong form đơn (14/12/2026) — không phải rời đơn sang Danh mục. */
function ThemSpNhanh({ tenDau, tatCa, uid, xong, dong }: { tenDau: string; tatCa: CoId<BanGhi>[]; uid: string; xong: (id: string) => void; dong: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [dong])
  return (
    <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && dong()}>
      <div className="hop" role="dialog" aria-modal="true" aria-labelledby="tsp-tieu-de">
        <div className="hop-dau">
          <h2 id="tsp-tieu-de">Thêm sản phẩm</h2>
          <button type="button" className="hop-dong" aria-label="Đóng" onClick={dong}>✕</button>
        </div>
        <FormBanGhi ch={SAN_PHAM} dau={{ ...(SAN_PHAM.macDinh ?? {}), Ten: tenDau }} tatCa={tatCa} nutLuu="Lưu và thêm vào đơn" huy={dong}
          luu={async (du) => {
            const ref = await addDoc(collection(db, 'SanPham'), { ...du, TrangThai: 'Active', TaoLuc: serverTimestamp(), TaoBoi: uid })
            xong(ref.id)
          }} />
      </div>
    </div>
  )
}

export default function ChonSanPham({ ds, tatCa, them, coTheBan, nhanTon = 'có thể bán', uid, duocThem }: {
  ds: CoId<BanGhi>[]; tatCa: CoId<BanGhi>[]; them: (id: string) => void; coTheBan?: (id: string) => number; nhanTon?: string; uid: string; duocThem: boolean
}) {
  const [tim, setTim] = useState('')
  const [moThem, setMoThem] = useState(false)
  const q = tim.trim()
  const kq = q ? ds.filter((s) => khopTen(String(s.Ten), q)).slice(0, 8) : []
  function chon(id: string) {
    them(id)
    setTim('')
  }
  return (
    <div className="chon-khach">
      <input
        type="search"
        value={tim}
        onChange={(e) => setTim(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && kq.length > 0) {
            e.preventDefault()
            chon(kq[0].id)
          }
        }}
        placeholder="+ Thêm sản phẩm (gõ tên)"
        aria-label="Tìm sản phẩm"
      />
      {q && (
        <ul className="ds-goi-y">
          {kq.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => chon(s.id)}>
                <strong>{String(s.Ten)}</strong>
                <small>
                  {String(s.DonVi ?? '').toLowerCase()}
                  {s.CoVo ? ' · có vỏ' : ''} · {dinhDangSo(Number(s.GiaBan ?? 0))}đ
                  {coTheBan && <span className={coTheBan(s.id) <= 0 ? 'chu-loi' : ''}> · {nhanTon} {soAm(coTheBan(s.id))}</span>}
                </small>
              </button>
            </li>
          ))}
          {kq.length === 0 && !duocThem && <li className="ghi-chu">Không thấy sản phẩm (hoặc đã có trong đơn). Nhờ người có quyền Sản phẩm thêm.</li>}
          {duocThem && (
            <li className="goi-y-them">
              <button type="button" onClick={() => setMoThem(true)}>
                <strong>+ Thêm sản phẩm mới “{q}”</strong>
                <small>{kq.length === 0 ? 'Chưa có mã hàng này — tạo mới và thêm luôn vào đơn' : 'Không phải các hàng trên? Tạo mới'}</small>
              </button>
            </li>
          )}
        </ul>
      )}
      {duocThem && !q && <button type="button" className="nut-lien fd-them-sp" onClick={() => setMoThem(true)}>+ Sản phẩm mới chưa có trong danh mục</button>}
      {moThem && <ThemSpNhanh tenDau={q} tatCa={tatCa} uid={uid} dong={() => setMoThem(false)} xong={(id) => { setMoThem(false); setTim(''); them(id) }} />}
    </div>
  )
}
