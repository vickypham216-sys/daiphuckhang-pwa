// Nút "Cột hiển thị" (danh sách tick, như KiotViet) + "Xuất Excel" + bảng
// theo cột đã chọn. Lựa chọn lưu trên máy này (mỗi màn một khoá).
import { useEffect, useRef, useState } from 'react'
import { cotDangChon, docCotDaLuu, nhomCot, type DinhNghiaCot } from '../lib/cotBang'
import { taiXlsx } from '../lib/xuatExcel'
import { dinhDangSo } from '../lib/so'

export function useCot<T>(khoa: string, ds: DinhNghiaCot<T>[]) {
  const [chon, setChon] = useState<string[] | null>(() => {
    try {
      const cu = docCotDaLuu(localStorage.getItem('cot:' + khoa), ds)
      const them = ds.filter((c) => c.themSau && !localStorage.getItem(`cot-moi:${khoa}:${c.ma}`)).map((c) => c.ma)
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

export function NutCot<T>({ ds, chon, luu }: { ds: DinhNghiaCot<T>[]; chon: string[]; luu: (v: string[] | null) => void }) {
  const [mo, setMo] = useState(false)
  const hop = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mo) return
    const dong = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !hop.current?.contains(e.target as Node)) setMo(false)
    }
    document.addEventListener('mousedown', dong)
    document.addEventListener('keydown', dong)
    return () => {
      document.removeEventListener('mousedown', dong)
      document.removeEventListener('keydown', dong)
    }
  }, [mo])
  const s = new Set(chon)
  return (
    <div className="chon-cot" ref={hop}>
      <button type="button" className="nut-vien" aria-expanded={mo} onClick={() => setMo(!mo)}>
        ☷ Cột hiển thị ({chon.length})
      </button>
      {mo && (
        <div className="chon-cot-hop" role="group" aria-label="Chọn cột hiển thị và xuất file">
          {nhomCot(ds).map(([nhom, cs]) => (
            <fieldset key={nhom} className="chon-cot-nhom">
              {nhom && (
                <legend>
                  {nhom}
                  <button type="button" className="nut-chu" onClick={() => {
                    const ma = cs.map((c) => c.ma)
                    const het = ma.every((m) => s.has(m))
                    const moi = het ? chon.filter((x) => !ma.includes(x)) : [...chon, ...ma.filter((m) => !s.has(m))]
                    if (moi.length) luu(moi)
                  }}>{cs.every((c) => s.has(c.ma)) ? 'bỏ nhóm' : 'cả nhóm'}</button>
                </legend>
              )}
              <div className="chon-cot-luoi">
                {cs.map((c) => (
                  <label key={c.ma} className="o-tick">
                    <input
                      type="checkbox"
                      checked={s.has(c.ma)}
                      onChange={(e) => {
                        const moi = e.target.checked ? [...chon, c.ma] : chon.filter((x) => x !== c.ma)
                        // Không cho bỏ hết — bảng rỗng vô nghĩa.
                        if (moi.length) luu(moi)
                      }}
                    />
                    {c.ten}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="hang-nut nho">
            <button type="button" className="nut-vien" onClick={() => luu(ds.map((c) => c.ma))}>Chọn tất cả</button>
            <button type="button" className="nut-vien" onClick={() => luu(null)}>Về mặc định</button>
            <button type="button" onClick={() => setMo(false)}>Xong</button>
          </div>
        </div>
      )}
    </div>
  )
}

export function NutExcel<T>({ cot, ds, tenFile, tenSheet }: { cot: DinhNghiaCot<T>[]; ds: T[]; tenFile: string; tenSheet: string }) {
  return (
    <button
      type="button"
      className="nut-vien"
      disabled={ds.length === 0}
      onClick={() => taiXlsx(tenFile, tenSheet, cot.map((c) => c.ten), ds.map((x) => cot.map((c) => c.lay?.(x) ?? null)))}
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
  return (
    <div className="bang-cuon">
      <table className="bang-bc bang-cot">
        <thead>
          <tr>{cot.map((c) => <th key={c.ma} className={ds.some((x) => typeof c.lay?.(x) === 'number') ? 'so' : ''}>{c.ten}</th>)}</tr>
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
          {ds.map((x) => {
            const k = khoa(x)
            return [
              <tr key={k} className={chonDong ? 'dong-bam' + (dongMo === k ? ' dang-mo' : '') : ''} onClick={chonDong ? () => chonDong(x) : undefined}>
                {cot.map((c) => {
                  const v = c.lay?.(x)
                  return <td key={c.ma} className={(typeof v === 'number' ? 'so ' : '') + 'c-' + c.ma}>{typeof v === 'number' ? dinhDangSo(v) : v ?? ''}</td>
                })}
              </tr>,
              dongMo === k && moRong ? (
                <tr key={k + ':mo'} className="dong-mo-rong">
                  <td colSpan={cot.length}>{moRong(x)}</td>
                </tr>
              ) : null,
            ]
          })}
        </tbody>
      </table>
    </div>
  )
}
