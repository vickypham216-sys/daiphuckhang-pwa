// Nút "Cột hiển thị" (danh sách tick, như KiotViet) + "Xuất Excel" + bảng
// theo cột đã chọn. Lựa chọn lưu trên máy này (mỗi màn một khoá).
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cotDangChon, docCotDaLuu, hangExcel, nhomCot, soDongCon, type DinhNghiaCot } from '../lib/cotBang'
import { taiXlsx } from '../lib/xuatExcel'
import { dinhDangSo } from '../lib/so'

export function useCot<T>(khoa: string, ds: DinhNghiaCot<T>[]) {
  const [chon, setChon] = useState<string[] | null>(() => {
    try {
      const cu = docCotDaLuu(localStorage.getItem('cot:' + khoa), ds)
      const them = ds.filter((c) => c.themSau && (c.themSau === true || cu?.includes(c.themSau)) && !localStorage.getItem(`cot-moi:${khoa}:${c.ma}`)).map((c) => c.ma)
      for (const m of them) localStorage.setItem(`cot-moi:${khoa}:${m}`, '1')
      if (!cu || them.every((m) => cu.includes(m))) return cu
      const moi = [...cu, ...them.filter((m) => !cu.includes(m))]
      localStorage.setItem('cot:' + khoa, JSON.stringify(moi))
      return moi
    } catch {
      return null
    }
  })
  function luu(v: string[] | null) {
    setChon(v)
    try {
      if (v) localStorage.setItem('cot:' + khoa, JSON.stringify(v))
      else localStorage.removeItem('cot:' + khoa)
    } catch {
      /* máy không cho lưu — vẫn dùng được trong phiên này */
    }
  }
  return { cot: cotDangChon(ds, chon), chon: chon ?? ds.filter((c) => c.macDinh).map((c) => c.ma), luu }
}

/** Nút + ngăn chọn cột. Ngăn gắn thẳng vào body, cố định bên phải (điện thoại: từ dưới lên) —
 *  trước đây đặt theo khung chứa nên trang dài là rơi xuống cuối, không xem hết được (23/12/2026). */
export function NutCot<T>({ ds, chon, luu }: { ds: DinhNghiaCot<T>[]; chon: string[]; luu: (v: string[] | null) => void }) {
  const [mo, setMo] = useState(false)
  const nut = useRef<HTMLButtonElement>(null)
  const dong = () => { setMo(false); nut.current?.focus({ preventScroll: true }) }
  return (
    <>
      <button ref={nut} type="button" className="nut-vien" aria-haspopup="dialog" aria-expanded={mo} onClick={() => setMo(true)}>
        ☷ Cột hiển thị ({chon.length})
      </button>
      {mo && createPortal(<NganCot ds={ds} chon={chon} luu={luu} dong={dong} />, document.body)}
    </>
  )
}

const boDau = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

function NganCot<T>({ ds, chon, luu, dong }: { ds: DinhNghiaCot<T>[]; chon: string[]; luu: (v: string[] | null) => void; dong: () => void }) {
  const [tim, setTim] = useState('')
  const ngan = useRef<HTMLDivElement>(null)
  const dongRef = useRef(dong)
  useEffect(() => { dongRef.current = dong })
  useEffect(() => {
    ngan.current?.focus({ preventScroll: true })
    const phim = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return dongRef.current()
      if (e.key !== 'Tab' || !ngan.current) return
      const o = [...ngan.current.querySelectorAll<HTMLElement>('button, input')]
      const dau = o[0], cuoi = o[o.length - 1], nay = document.activeElement
      if (e.shiftKey ? nay === dau || nay === ngan.current : nay === cuoi) { e.preventDefault(); (e.shiftKey ? cuoi : dau).focus() }
    }
    const cu = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', phim)
    return () => { document.removeEventListener('keydown', phim); document.body.style.overflow = cu }
  }, [])
  const s = new Set(chon)
  const nhom = nhomCot(ds).map(([ten, cs]) => [ten, cs.filter((c) => boDau(`${c.ten} ${ten}`).includes(boDau(tim.trim())))] as const).filter(([, cs]) => cs.length)
  // Không cho bỏ hết — bảng rỗng vô nghĩa.
  const dat = (moi: string[]) => { if (moi.length) luu(moi) }
  return (
    <div className="ngan-nen" onMouseDown={(e) => e.target === e.currentTarget && dong()}>
      <div className="ngan-cot" role="dialog" aria-modal="true" aria-label="Chọn cột hiển thị" tabIndex={-1} ref={ngan}>
        <div className="ngan-dau">
          <div><h2>Cột hiển thị</h2><small>Đang hiện {chon.length} / {ds.length} cột · file Excel cũng theo các cột này</small></div>
          <button type="button" className="hop-dong" aria-label="Đóng" onClick={dong}>✕</button>
        </div>
        {ds.length > 8 && <input type="search" className="ngan-tim" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cột…" aria-label="Tìm cột" />}
        <div className="ngan-than">
          {nhom.map(([ten, cs]) => {
            const ma = cs.map((c) => c.ma), het = ma.every((m) => s.has(m))
            return (
              <div key={ten} className="ngan-nhom" role="group" aria-label={ten || 'Các cột'}>
                {ten && (
                  <div className="ngan-nhom-dau"><b>{ten}</b>
                    <button type="button" className="nut-chu" onClick={() => dat(het ? chon.filter((x) => !ma.includes(x)) : [...chon, ...ma.filter((m) => !s.has(m))])}>{het ? 'Bỏ cả nhóm' : 'Chọn cả nhóm'}</button>
                  </div>
                )}
                {cs.map((c) => (
                  <label key={c.ma} className="ngan-cot-dong">
                    <input type="checkbox" checked={s.has(c.ma)} onChange={(e) => dat(e.target.checked
                      ? [...chon, c.ma, ...ds.filter((k) => k.themSau === c.ma && !s.has(k.ma)).map((k) => k.ma)]
                      : chon.filter((x) => x !== c.ma))} />
                    <span>{c.ten}</span>
                  </label>
                ))}
              </div>
            )
          })}
          {nhom.length === 0 && <p className="ghi-chu">Không có cột nào tên như vậy.</p>}
        </div>
        <div className="ngan-chan">
          <button type="button" className="nut-vien" onClick={() => luu(null)}>Về mặc định</button>
          <button type="button" className="nut-vien" onClick={() => luu(ds.map((c) => c.ma))}>Chọn hết</button>
          <button type="button" onClick={dong}>Xong</button>
        </div>
      </div>
    </div>
  )
}

export function NutExcel<T>({ cot, ds, tenFile, tenSheet }: { cot: DinhNghiaCot<T>[]; ds: T[]; tenFile: string; tenSheet: string }) {
  return (
    <button
      type="button"
      className="nut-vien"
      disabled={ds.length === 0}
      onClick={() => taiXlsx(tenFile, tenSheet, cot.map((c) => c.ten), hangExcel(cot, ds))}
    >
      ⤓ Xuất Excel ({ds.length})
    </button>
  )
}

/** Bảng theo cột đã chọn. Số canh phải, có dấu chấm ngàn. Cuộn ngang nếu nhiều cột. */
export function BangCot<T>({ cot, ds, khoa, chonDong, dongMo, moRong, tong }: {
  cot: DinhNghiaCot<T>[]
  /** Dòng tổng ngay dưới tiêu đề (như KiotViet): trả số cho cột cần cộng, null cho cột khác. */
  tong?: (c: DinhNghiaCot<T>) => number | null
  ds: T[]
  khoa: (x: T) => string
  chonDong?: (x: T) => void
  dongMo?: string | null
  moRong?: (x: T) => React.ReactNode
}) {
  const theoDong = cot.some((c) => c.layDong)
  const laSo = (c: DinhNghiaCot<T>) => ds.some((x) => (c.layDong ? c.layDong(x).some((v) => typeof v === 'number') : typeof c.lay?.(x) === 'number'))
  const o = (c: DinhNghiaCot<T>, v: string | number | null | undefined, gop?: number, nhan?: string | null) =>
    <td key={c.ma} rowSpan={gop} className={(typeof v === 'number' ? 'so ' : '') + 'c-' + c.ma}>{typeof v === 'number' ? dinhDangSo(v) : v ?? ''}{nhan && <span className="nhan-sua">{nhan}</span>}</td>
  return (
    <div className="bang-cuon">
      <table className={'bang-bc bang-cot' + (theoDong ? ' theo-dong' : '')}>
        <thead>
          <tr>{cot.map((c) => <th key={c.ma} className={laSo(c) ? 'so' : ''}>{c.ten}</th>)}</tr>
        </thead>
        <tbody>
          {tong && ds.length > 0 && (
            <tr className="dong-tong">
              {cot.map((c) => {
                const v = tong(c)
                return <td key={c.ma} className={v == null ? '' : 'so'}>{v == null ? '' : dinhDangSo(v)}</td>
              })}
            </tr>
          )}
          {!theoDong && ds.map((x) => {
            const k = khoa(x)
            return [
              <tr key={k} className={chonDong ? 'dong-bam' + (dongMo === k ? ' dang-mo' : '') : ''} onClick={chonDong ? () => chonDong(x) : undefined}>
                {cot.map((c) => o(c, c.lay?.(x), undefined, c.nhan?.(x)))}
              </tr>,
              dongMo === k && moRong ? (
                <tr key={k + ':mo'} className="dong-mo-rong">
                  <td colSpan={cot.length}>{moRong(x)}</td>
                </tr>
              ) : null,
            ]
          })}
        </tbody>
        {/* Mỗi mục một tbody: cột chung gộp ô, cột theo dòng con mỗi dòng một hàng. */}
        {theoDong && ds.map((x) => {
          const k = khoa(x), n = soDongCon(cot, x)
          return (
            <tbody key={k} className={'nhom-dong' + (chonDong ? ' dong-bam' : '') + (dongMo === k ? ' dang-mo' : '')} onClick={chonDong ? () => chonDong(x) : undefined}>
              {Array.from({ length: n }, (_, i) => (
                <tr key={i}>{cot.map((c) => (c.layDong ? o(c, c.layDong(x)[i]) : i === 0 ? o(c, c.lay?.(x), n, c.nhan?.(x)) : null))}</tr>
              ))}
              {dongMo === k && moRong && <tr className="dong-mo-rong"><td colSpan={cot.length}>{moRong(x)}</td></tr>}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
