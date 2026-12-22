// Cột của bảng có thể chọn hiện / ẩn (giống KiotViet). Hàm thuần để test.

export interface DinhNghiaCot<T = unknown> {
  ma: string
  ten: string
  /** Bật sẵn khi người dùng chưa chọn gì. */
  macDinh?: boolean
  /** Cột thêm sau này: người đã tự chọn cột vẫn được bật một lần (tắt lại được).
   *  Là mã cột khác → chỉ bật khi cột đó đang bật (vd Số lượng, Đơn giá đi theo Hàng hoá). */
  themSau?: boolean | string
  /** Nhóm trong hộp chọn cột (vd "Tiền", "Giao hàng") — nhiều cột thì dễ tìm. */
  nhom?: string
  /** Giá trị cho cả màn hình lẫn Excel. Số giữ là số để Excel cộng được. */
  lay?: (x: T) => string | number | null | undefined
  /** Nhãn nhỏ dưới giá trị, chỉ trên màn hình (vd "Đã sửa"). */
  nhan?: (x: T) => string | null
  /** Cột theo từng dòng con (vd từng mặt hàng): bảng tách mỗi dòng con một hàng, cột khác gộp ô. */
  layDong?: (x: T) => (string | number | null)[]
}

/** Số hàng của một mục khi có cột theo dòng con (ít nhất 1). */
export const soDongCon = <T>(cot: DinhNghiaCot<T>[], x: T) => Math.max(1, ...cot.map((c) => c.layDong?.(x).length ?? 1))

/** Hàng Excel: mỗi dòng con một hàng. Chữ chung (mã, khách…) lặp lại để lọc được;
 *  SỐ chung (tổng tiền…) chỉ ghi ở hàng đầu — cộng cột không bị nhân lên. */
export function hangExcel<T>(cot: DinhNghiaCot<T>[], ds: T[]): (string | number | null)[][] {
  return ds.flatMap((x) => {
    const gt = cot.map((c) => (c.layDong ? c.layDong(x) : c.lay?.(x) ?? null))
    return Array.from({ length: soDongCon(cot, x) }, (_, i) =>
      gt.map((v) => (Array.isArray(v) ? v[i] ?? null : i > 0 && typeof v === 'number' ? null : v)))
  })
}

/** Cột đang chọn, GIỮ THỨ TỰ ĐỊNH NGHĨA. Chưa chọn (null) → cột mặc định. */
export function cotDangChon<C extends { ma: string; macDinh?: boolean }>(ds: C[], chon: string[] | null): C[] {
  if (!chon) return ds.filter((c) => c.macDinh)
  const s = new Set(chon)
  return ds.filter((c) => s.has(c.ma))
}

/** Đọc lựa chọn đã lưu trên máy; hỏng hoặc rỗng → null (dùng mặc định). */
export function docCotDaLuu(chuoi: string | null, ds: { ma: string }[]): string[] | null {
  if (!chuoi) return null
  try {
    const v = JSON.parse(chuoi)
    if (!Array.isArray(v)) return null
    const co = new Set(ds.map((c) => c.ma))
    const kq = v.filter((x): x is string => typeof x === 'string' && co.has(x))
    return kq.length ? kq : null
  } catch {
    return null
  }
}

/** Gom cột theo nhóm, giữ thứ tự xuất hiện của nhóm và của cột. Cột không nhóm → nhóm "". */
export function nhomCot<C extends { nhom?: string }>(ds: C[]): [string, C[]][] {
  const m = new Map<string, C[]>()
  for (const c of ds) {
    const k = c.nhom ?? ''
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(c)
  }
  return [...m]
}
