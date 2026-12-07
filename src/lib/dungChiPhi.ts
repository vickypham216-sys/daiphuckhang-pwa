// Hook + ghi danh mục chi phí (Firestore `DanhMucChiPhi`). Logic thuần: lib/chiPhi.ts.
import { collection, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useNghe } from './nghe'
import { NHOM_CO_SAN, type NhomCP } from './chiPhi'

export function useDanhMucChiPhi() {
  const { ds, loi } = useNghe<NhomCP>(() => collection(db, 'DanhMucChiPhi'), [])
  const theoMa = new Map((ds ?? []).map((n) => [n.MaNhom, n]))
  return { ds, loi, theoMa, ten: (ma: string) => theoMa.get(ma)?.Ten ?? ma }
}

/** Nạp 4 nhóm có sẵn (Xăng, Sửa xe, Lương, Khác) — chỉ những mã chưa có. */
export async function napNhomCoSan(daCo: Set<string>, uid: string) {
  const b = writeBatch(db)
  for (const n of NHOM_CO_SAN) if (!daCo.has(n.MaNhom)) b.set(doc(db, 'DanhMucChiPhi', n.MaNhom), { ...n, TaoBoi: uid, TaoLuc: serverTimestamp() })
  await b.commit()
}

/** Thêm (moi) hoặc sửa tên / trạng thái. Chỉ ghi đúng các trường của nhóm (bỏ `id` của useNghe). */
export async function ghiNhom(n: NhomCP, uid: string, moi: boolean) {
  const d = { MaNhom: n.MaNhom, Ten: n.Ten.trim(), TrangThai: n.TrangThai, GanVoi: n.GanVoi, BatBuocGhiChu: n.BatBuocGhiChu }
  await setDoc(doc(db, 'DanhMucChiPhi', n.MaNhom), moi
    ? { ...d, TaoBoi: uid, TaoLuc: serverTimestamp() }
    : { ...d, SuaBoi: uid, SuaLuc: serverTimestamp() }, { merge: !moi })
}
