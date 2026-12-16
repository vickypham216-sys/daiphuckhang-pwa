// Nghe tồn + đơn chờ để tính "có thể bán" (màn lên đơn). Xem lib/tonKho.ts.
import { useMemo } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { useNghe } from './nghe'
import { hangDonCho, type TheoSp } from './tonKho'
import { idTon, lapBangTon } from '../../functions/src/tonTheo'

type DonCho = { TrangThai: string; ChuyenId?: string | null; Dong: { SanPhamId: string; SoLuong: number }[] }

/** null khi đang tải. `cuaDon(d)` = phần của một đơn đang nằm trong "đơn chờ". */
export function useCoTheBan() {
  const { ds: ton } = useNghe<{ Day?: number }>(() => collection(db, 'TonKho'), [])
  const { ds: chuyen } = useNghe<{ TrangThai: string }>(() => query(collection(db, 'Chuyen'), where('TrangThai', '==', 'LapKeHoach')), [])
  const { ds: sp } = useNghe<{ TonTheo?: string | null }>(() => collection(db, 'SanPham'), [])
  const { ds: don } = useNghe<DonCho>(() => query(collection(db, 'DonHang'), where('TrangThai', 'in', ['Moi', 'DaGan'])), [])
  return useMemo(() => {
    if (!ton || !chuyen || !don || !sp) return null
    // Hàng KM tồn chung: "có thể bán" của KM = của sản phẩm gốc.
    const bang = lapBangTon(sp)
    const cho = hangDonCho(don, chuyen, bang)
    const coTheBan: TheoSp = {}
    for (const t of ton) coTheBan[t.id] = (t.Day ?? 0) - (cho[t.id] ?? 0)
    return {
      coTheBan: (id: string) => coTheBan[idTon(bang, id)] ?? -(cho[idTon(bang, id)] ?? 0),
      cuaDon: (d: DonCho | undefined) => (d ? hangDonCho([d], chuyen, bang) : {}),
      idTon: (id: string) => idTon(bang, id),
    }
  }, [ton, chuyen, don, sp])
}
