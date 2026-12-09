// Mã số tự tăng (09/12/2026, theo mẫu KiotViet Vicky gửi): DH000001 cho đơn
// đặt hàng, KH000001 cho khách. Bộ đếm ở BoDem/{DonHang|KhachHang} {So},
// tăng trong CÙNG transaction với lần tạo đơn / khách → không trùng.
// Mất mạng: transaction không chạy được → app tạo đơn KHÔNG mã (vẫn lưu được),
// hiện "—" ở cột mã. Đơn / khách cũ (trước 09/12) không có mã.
import { doc, runTransaction, type DocumentReference } from 'firebase/firestore'
import { db } from './firebase'

import { dinhMa, soTiepTheo, type LoaiMa } from './maSoLogic'
export { dinhMa, type LoaiMa } from './maSoLogic'

/**
 * Tạo document có mã tự tăng: đọc bộ đếm, ghi bộ đếm + document trong một
 * transaction. `du(ma)` trả dữ liệu document. Trả mã đã cấp.
 */
export async function taoCoMa(loai: LoaiMa, ref: DocumentReference, du: (ma: string) => Record<string, unknown>, daDung: Set<string> = new Set()): Promise<string> {
  const dem = doc(db, 'BoDem', loai)
  return runTransaction(db, async (tx) => {
    const s = await tx.get(dem)
    const cu = s.exists() ? Number(s.data().So ?? 0) : 0
    const n = soTiepTheo(loai, cu, daDung)
    const ma = dinhMa(loai, n)
    tx.set(dem, { So: n })
    tx.set(ref, du(ma))
    return ma
  })
}

/** Lỗi do mất mạng / máy chủ không trả lời → nên lưu không mã. */
export const laLoiMatMang = (e: unknown) => {
  const c = (e as { code?: string }).code ?? ''
  return c === 'unavailable' || c === 'deadline-exceeded' || /offline/i.test(String((e as Error).message ?? e))
}
