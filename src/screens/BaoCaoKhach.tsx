// Báo cáo khách (Admin, Kế toán) — mẫu Mia Water. Logic: src/lib/baoCaoKhach.ts.
// Bố cục KiotViet (15/12/2026): lọc trái, bảng có dòng tổng, chọn cột, Excel.
import { useMemo, useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import type { DinhNghiaCot } from '../lib/cotBang'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import { CUA_SO, MOC, tinhKhachNgu, tinhKhachNo, type KhachNgu, type KhachNo } from '../lib/baoCaoKhach'
import { boDau } from './DanhMuc'

interface KH { Ten: string; MaKH?: string | null; SoDienThoai?: string | null; DiaChi?: string; KhuVuc?: string | null; TrangThai?: string }
type DongNgu = KhachNgu & { ma: string; khuVuc: string }
type DongNo = KhachNo & { ma: string; sdt: string; diaChi: string; khuVuc: string }
const ngayVNso = (n: string | null) => (n ? n.split('-').reverse().join('/') : '')

const COT_NGU: DinhNghiaCot<DongNgu>[] = [
  { ma: 'ma', ten: 'Mã KH', macDinh: true, lay: (k) => k.ma },
  { ma: 'ten', ten: 'Tên khách hàng', macDinh: true, lay: (k) => k.ten },
  { ma: 'sdt', ten: 'Điện thoại', macDinh: true, lay: (k) => k.sdt ?? '' },
  { ma: 'diaChi', ten: 'Địa chỉ', lay: (k) => k.diaChi },
  { ma: 'khuVuc', ten: 'Khu vực', lay: (k) => k.khuVuc },
  { ma: 'lanCuoi', ten: 'Giao lần cuối', macDinh: true, lay: (k) => (k.lanCuoi ? ngayVNso(k.lanCuoi) : `chưa mua ${CUA_SO} ngày`) },
  { ma: 'nghi', ten: 'Số ngày nghỉ', macDinh: true, lay: (k) => k.nghi ?? `>${CUA_SO}` },
  { ma: 'lan90', ten: 'Số lần mua 90 ngày', macDinh: true, lay: (k) => k.lan90 },
  { ma: 'tien90', ten: 'Tiền hàng 90 ngày', macDinh: true, lay: (k) => k.tien90 },
]
const COT_NO: DinhNghiaCot<DongNo>[] = [
  { ma: 'ma', ten: 'Mã KH', macDinh: true, lay: (k) => k.ma },
  { ma: 'ten', ten: 'Tên khách hàng', macDinh: true, lay: (k) => k.ten },
  { ma: 'sdt', ten: 'Điện thoại', macDinh: true, lay: (k) => k.sdt },
  { ma: 'diaChi', ten: 'Địa chỉ', lay: (k) => k.diaChi },
  { ma: 'khuVuc', ten: 'Khu vực', lay: (k) => k.khuVuc },
  { ma: 'noVo', ten: 'Nợ vỏ', macDinh: true, lay: (k) => k.noVo },
  { ma: 'noTien', ten: 'Nợ tiền', macDinh: true, lay: (k) => k.noTien },
]

export default function BaoCaoKhach() {
  const [muc, setMuc] = useState<'ngu' | 'no'>('ngu')
  const [moc, setMoc] = useState<number>(30)
  const [tim, setTim] = useState('')
  const [moLoc, setMoLoc] = useState(false)
  const [homNay] = useState(() => ngayVN())
  const [tu] = useState(() => ngayVN(-CUA_SO))
  const { ds: kh } = useNghe<KH>(() => collection(db, 'KhachHang'), [])
  const { ds: pg, loi } = useNghe<{ KhachHangId: string | null; Ngay: string; KhongGiao?: boolean; TienHang?: number }>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tu)), [tu])
  const { ds: cn } = useNghe<{ TenKhach?: string; NoVo?: Record<string, number>; NoTien?: number }>(() => collection(db, 'CongNoKhach'), [])

  const khMap = useMemo(() => new Map((kh ?? []).map((k) => [k.id, k])), [kh])
  const ngu = useMemo<DongNgu[] | null>(() => (kh && pg ? tinhKhachNgu(kh, pg, homNay, moc).map((k) => ({ ...k, ma: khMap.get(k.id)?.MaKH ?? '', khuVuc: khMap.get(k.id)?.KhuVuc ?? '' })) : null), [kh, pg, homNay, moc, khMap])
  const no = useMemo<DongNo[] | null>(() => (cn ? tinhKhachNo(cn).map((k) => {
    const x = khMap.get(k.id)
    return { ...k, ten: x?.Ten ?? k.ten, ma: x?.MaKH ?? '', sdt: x?.SoDienThoai ?? '', diaChi: x?.DiaChi ?? '', khuVuc: x?.KhuVuc ?? '' }
  }) : null), [cn, khMap])

  const cotNgu = useCot('bckhach-ngu', COT_NGU)
  const cotNo = useCot('bckhach-no', COT_NO)
  const q = boDau(tim.trim())
  const khop = (k: { ma: string; ten: string; sdt: string | null; diaChi: string }) => !q || boDau(`${k.ma} ${k.ten} ${k.sdt ?? ''} ${k.diaChi}`).includes(q)
  const hienNgu = (ngu ?? []).filter(khop)
  const hienNo = (no ?? []).filter(khop)
  const soDong = muc === 'ngu' ? hienNgu.length : hienNo.length
  const daTai = muc === 'ngu' ? !!ngu : !!no

  const radio = <T extends string | number>(ten: string, gt: T, dang: T, dat: (v: T) => void, nhan: string) => (
    <label key={String(gt)} className="dh2-o-tt">
      <input type="radio" name={ten} checked={gt === dang} onChange={() => dat(gt)} />
      <span>{nhan}</span>
    </label>
  )

  return (
    <div className="man man-rong dh2">
      {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
      <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label="Bộ lọc báo cáo khách">
        <div className="dh2-trai-dau chi-dien-thoai">
          <b>Bộ lọc</b>
          <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
        </div>
        <details className="dh2-nhom" open>
          <summary>Mối quan tâm</summary>
          {radio('bck-muc', 'ngu', muc, setMuc, 'Khách lâu không mua')}
          {radio('bck-muc', 'no', muc, setMuc, 'Khách đang nợ vỏ / tiền')}
        </details>
        {muc === 'ngu' && (
          <details className="dh2-nhom" open>
            <summary>Không mua từ</summary>
            {MOC.map((m) => radio('bck-moc', m, moc, setMoc, `${m} ngày trở lên`))}
          </details>
        )}
        <div className="dh2-trai-cuoi chi-dien-thoai">
          <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {soDong} khách</button>
        </div>
      </aside>

      <div className="dh2-phai">
        <section className="the the-rong dh2-dau">
          <div className="dh2-hang">
            <label className="dh2-tim">
              <span className="an-chu">Tìm khách</span>
              <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Theo mã, tên, số điện thoại" />
            </label>
            <div className="dh2-nut">
              <button className="nut-vien dh-nho chi-dien-thoai" onClick={() => setMoLoc(true)}>Bộ lọc</button>
              {muc === 'ngu'
                ? <><NutExcel cot={cotNgu.cot} ds={hienNgu} tenFile={`Khach lau khong mua ${moc} ngay ${homNay}`} tenSheet={`Nghỉ ≥ ${moc} ngày`} />
                    <span className="chi-may-tinh-flex"><NutCot ds={COT_NGU} chon={cotNgu.chon} luu={cotNgu.luu} /></span></>
                : <><NutExcel cot={cotNo.cot} ds={hienNo} tenFile={`Khach dang no ${homNay}`} tenSheet="Khách đang nợ" />
                    <span className="chi-may-tinh-flex"><NutCot ds={COT_NO} chon={cotNo.chon} luu={cotNo.luu} /></span></>}
            </div>
          </div>
        </section>

        <section className="the the-rong dh2-bang">
          <div className="dh2-tom">
            <span>
              {daTai ? <><b>{soDong}</b> khách</> : 'Đang tải…'}
              {muc === 'ngu' ? ` · chưa nhận hàng từ ${moc} ngày trở lên; khách mua nhiều trong 90 ngày qua xếp trước — đáng gọi lại nhất`
                : no ? ` · ${dinhDangSo(hienNo.reduce((s, k) => s + k.noVo, 0))} vỏ · ${dinhDangSo(hienNo.reduce((s, k) => s + k.noTien, 0))}đ — thu nợ ở Kế toán → Công nợ` : ''}
            </span>
          </div>
          {loi && <p className="loi">{loi}</p>}
          {daTai && soDong === 0 && <p className="ghi-chu">{tim ? 'Không tìm thấy khách.' : muc === 'ngu' ? `Không có khách nào nghỉ từ ${moc} ngày.` : 'Không khách nào đang nợ.'}</p>}
          {muc === 'ngu' && hienNgu.length > 0 && (
            <BangCot cot={cotNgu.cot} ds={hienNgu} khoa={(k) => k.id}
              tong={(c) => (c.ma === 'lan90' || c.ma === 'tien90' ? hienNgu.reduce((t, k) => t + (Number(c.lay?.(k)) || 0), 0) : null)} />
          )}
          {muc === 'no' && hienNo.length > 0 && (
            <BangCot cot={cotNo.cot} ds={hienNo} khoa={(k) => k.id}
              tong={(c) => (c.ma === 'noVo' || c.ma === 'noTien' ? hienNo.reduce((t, k) => t + (Number(c.lay?.(k)) || 0), 0) : null)} />
          )}
        </section>
      </div>
    </div>
  )
}
