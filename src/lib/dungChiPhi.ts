// Hook + ghi danh mục chi phí (Firestore `DanhMucChiPhi`). Logic thuần: lib/chiPhi.ts.
import { collection, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useNghe } from './nghe'
import { suaKemNhatKy } from './ghiNhatKy'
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
export async function ghiNhom(n: NhomCP, uid: string, moi: boolean, truoc?: NhomCP) {
  const d = { MaNhom: n.MaNhom, Ten: n.Ten.trim(), TrangThai: n.TrangThai, GanVoi: n.GanVoi, BatBuocGhiChu: n.BatBuocGhiChu }
  if (moi) return setDoc(doc(db, 'DanhMucChiPhi', n.MaNhom), { ...d, TaoBoi: uid, TaoLuc: serverTimestamp() })
  const doiTT = truoc != null && truoc.TrangThai !== n.TrangThai
  await suaKemNhatKy('DanhMucChiPhi', n.MaNhom, 'merge', { ...d, SuaBoi: uid, SuaLuc: serverTimestamp() },
    { hanhDong: doiTT ? 'trangthai' : 'sua', moTa: doiTT ? (n.TrangThai === 'Inactive' ? 'Ngưng nhóm chi phí' : 'Dùng lại nhóm chi phí') : 'Đổi tên nhóm chi phí', ten: d.Ten, truoc })
}
