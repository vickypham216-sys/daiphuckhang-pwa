// Nghe tồn + đơn chờ để tính "có thể bán" (màn lên đơn). Xem lib/tonKho.ts.
import { useMemo } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { useNghe } from './nghe'
import { hangDonCho, type TheoSp } from './tonKho'

type DonCho = { TrangThai: string; ChuyenId?: string | null; Dong: { SanPhamId: string; SoLuong: number }[] }

/** null khi đang tải. `cuaDon(d)` = phần của một đơn đang nằm trong "đơn chờ". */
export function useCoTheBan() {
  const { ds: ton } = useNghe<{ Day?: number }>(() => collection(db, 'TonKho'), [])
  const { ds: chuyen } = useNghe<{ TrangThai: string }>(() => query(collection(db, 'Chuyen'), where('TrangThai', '==', 'LapKeHoach')), [])
  const { ds: don } = useNghe<DonCho>(() => query(collection(db, 'DonHang'), where('TrangThai', 'in', ['Moi', 'DaGan'])), [])
  return useMemo(() => {
    if (!ton || !chuyen || !don) return null
    const cho = hangDonCho(don, chuyen)
    const coTheBan: TheoSp = {}
    for (const t of ton) coTheBan[t.id] = (t.Day ?? 0) - (cho[t.id] ?? 0)
    return {
      coTheBan: (sp: string) => coTheBan[sp] ?? -(cho[sp] ?? 0),
      cuaDon: (d: DonCho | undefined) => (d ? hangDonCho([d], chuyen) : {}),
    }
  }, [ton, chuyen, don])
}
