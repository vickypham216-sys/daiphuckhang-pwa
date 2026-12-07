// Quyền của người đang đăng nhập — ba tầng (functions/src/quyenLogic.ts).
// App hỏi `co('ma')` thay vì hỏi vai trò. Rules + máy chủ kiểm lại đúng y vậy,
// nên ẩn ở đây chỉ để gọn màn hình, không phải lớp bảo vệ.
import { createContext, useContext, type ReactNode } from 'react'
import { doc } from 'firebase/firestore'
import { db } from './firebase'
import { useNgheMot } from './nghe'
import { tinhQuyen, type NguonQuyen } from '../../functions/src/quyenLogic'
import type { NguoiDung } from '../types'

export interface Quyen {
  co: (ma: string) => boolean
  laAdmin: boolean
  nguon: NguonQuyen
}

const Ctx = createContext<Quyen>({ co: () => false, laAdmin: false, nguon: 'khong' })

export function useQuyen(): Quyen {
  return useContext(Ctx)
}

/** Tính quyền từ hồ sơ + mẫu vai trò (nghe trực tiếp — Admin đổi là app đổi theo). */
export function useTinhQuyen(hoSo: NguoiDung | null): Quyen {
  const canMau = !!hoSo && hoSo.VaiTro !== 'Admin' && !Array.isArray(hoSo.Quyen)
  const mau = useNgheMot<{ Quyen?: string[] | null }>(() => (canMau ? doc(db, 'VaiTro', hoSo!.VaiTro) : null), [canMau, hoSo?.VaiTro])
  const q = tinhQuyen(hoSo, canMau ? mau?.Quyen : null)
  return { co: (m) => q.ds.has(m), laAdmin: q.nguon === 'admin', nguon: q.nguon }
}

export function CungCapQuyen({ q, children }: { q: Quyen; children: ReactNode }) {
  return <Ctx.Provider value={q}>{children}</Ctx.Provider>
}
