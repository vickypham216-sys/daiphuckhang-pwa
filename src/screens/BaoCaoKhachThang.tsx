// Báo cáo "Khách lấy theo tháng" (Admin, Kế toán): mỗi khách một dòng, mỗi tháng một cột.
// Logic: src/lib/khachTheoThang.ts. Bố cục giống Báo cáo khách.
import { useMemo, useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import type { PhieuBC } from '../lib/baoCao'
import type { DinhNghiaCot } from '../lib/cotBang'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import { cacThang, khachTheoThang, tenThang, type KhachThang } from '../lib/khachTheoThang'
import { boDau } from './DanhMuc'

interface KH { Ten: string; MaKH?: string | null; SoDienThoai?: string | null; DiaChi?: string; KhuVuc?: string | null; GopVao?: string | null }
type Dong = KhachThang & { ma: string; sdt: string; diaChi: string; khuVuc: string }

const COT: DinhNghiaCot<Dong>[] = [
  { ma: 'ten', ten: 'Tên khách hàng', macDinh: true, lay: (k) => k.ten },
  { ma: 'ma', ten: 'Mã KH', lay: (k) => k.ma },
  { ma: 'sdt', ten: 'Điện thoại', lay: (k) => k.sdt },
  { ma: 'diaChi', ten: 'Địa chỉ', lay: (k) => k.diaChi },
  { ma: 'khuVuc', ten: 'Khu vực', lay: (k) => k.khuVuc },
]

export default function BaoCaoKhachThang() {
  const [soThang, setSoThang] = useState(6)
  const [tien, setTien] = useState(false)
  const [donVi, setDonVi] = useState('')
  const [sanPham, setSanPham] = useState('')
  const [xep, setXep] = useState<'nhieu' | 'giam'>('nhieu')
  const [tim, setTim] = useState('')
  const [moLoc, setMoLoc] = useState(false)
  const [dong, setDong] = useState<string | null>(null)
  const [homNay] = useState(() => ngayVN())
  const tu = cacThang(homNay, soThang)[0] + '-01'
  const { ds: kh } = useNghe<KH>(() => collection(db, 'KhachHang'), [])
  const { ds: pg, loi } = useNghe<PhieuBC>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tu)), [tu])

  const khMap = useMemo(() => new Map((kh ?? []).map((k) => [k.id, k])), [kh])
  const [dsSp, dsDv] = useMemo(() => {
    const sp = new Map<string, string>(), dv = new Set<string>()
    for (const p of pg ?? []) for (const d of p.Dong) { sp.set(d.SanPhamId, d.Ten); dv.add(d.DonVi) }
    return [[...sp].sort((a, b) => a[1].localeCompare(b[1], 'vi')), [...dv].sort()]
  }, [pg])
  const kq = useMemo(() => (kh && pg ? khachTheoThang(pg, khMap, homNay, soThang, { sanPham, donVi, tien }) : null), [kh, pg, khMap, homNay, soThang, sanPham, donVi, tien])

  const q = boDau(tim.trim())
  const hien: Dong[] = (kq?.khach ?? []).map((k) => {
    const x = khMap.get(k.id)
    return { ...k, ma: x?.MaKH ?? '', sdt: x?.SoDienThoai ?? '', diaChi: x?.DiaChi ?? '', khuVuc: x?.KhuVuc ?? '' }
  }).filter((k) => !q || boDau(`${k.ma} ${k.ten} ${k.sdt} ${k.diaChi}`).includes(q))
  if (xep === 'giam') hien.sort((a, b) => a.chenh - b.chenh)

  const thang = kq?.thang ?? []
  const { cot: cotChon, chon, luu } = useCot('bckhach-thang', COT)
  const cot: DinhNghiaCot<Dong>[] = [
    ...cotChon,
    ...thang.map((t): DinhNghiaCot<Dong> => ({ ma: t, ten: tenThang(t), lay: (k) => k.thang[t] ?? 0 })),
    { ma: 'tong', ten: 'Tổng', lay: (k) => k.tong },
    { ma: 'chenh', ten: 'So cùng kỳ tháng trước', lay: (k) => k.chenh },
  ]
  const tong = (c: DinhNghiaCot<Dong>) => (c.ma === 'tong' || thang.includes(c.ma) ? hien.reduce((s, k) => s + Number(c.lay?.(k) ?? 0), 0) : null)
  const dv = tien ? 'đ' : ''

  const radio = <T extends string | number | boolean>(ten: string, gt: T, dang: T, dat: (v: T) => void, nhan: string) => (
    <label key={String(gt)} className="dh2-o-tt">
      <input type="radio" name={ten} checked={gt === dang} onChange={() => dat(gt)} />
      <span>{nhan}</span>
    </label>
  )

  return (
    <div className="man man-rong dh2">
      {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
      <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label="Bộ lọc khách lấy theo tháng">
        <div className="dh2-trai-dau chi-dien-thoai">
          <b>Bộ lọc</b>
          <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
        </div>
        <details className="dh2-nhom" open>
          <summary>Thời gian</summary>
          {[3, 6, 12].map((n) => radio('bct-thang', n, soThang, setSoThang, `${n} tháng gần nhất`))}
        </details>
        <details className="dh2-nhom" open>
          <summary>Hiện số</summary>
          {radio('bct-so', false, tien, setTien, 'Số lượng')}
          {radio('bct-so', true, tien, setTien, 'Tiền hàng')}
        </details>
        <details className="dh2-nhom" open>
          <summary>Mặt hàng</summary>
          <label className="dh-loc-o"><span>Đơn vị</span>
            <select value={donVi} onChange={(e) => { setDonVi(e.target.value); setSanPham('') }}>
              <option value="">Tất cả</option>{dsDv.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="dh-loc-o"><span>Sản phẩm</span>
            <select value={sanPham} onChange={(e) => { setSanPham(e.target.value); setDonVi('') }}>
              <option value="">Tất cả</option>{dsSp.map(([id, ten]) => <option key={id} value={id}>{ten}</option>)}
            </select>
          </label>
        </details>
        <details className="dh2-nhom" open>
          <summary>Xếp theo</summary>
          {radio('bct-xep', 'nhieu', xep, setXep, 'Lấy nhiều nhất')}
          {radio('bct-xep', 'giam', xep, setXep, 'Giảm nhiều nhất so với tháng trước')}
        </details>
        <div className="dh2-trai-cuoi chi-dien-thoai">
          <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {hien.length} khách</button>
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
              <NutExcel cot={cot} ds={hien} tenFile={`Khach lay theo thang ${homNay}`} tenSheet="Khách lấy theo tháng" />
              <span className="chi-may-tinh-flex"><NutCot ds={COT} chon={chon} luu={luu} /></span>
            </div>
          </div>
        </section>

        <section className="the the-rong dh2-bang">
          <div className="dh2-tom">
            <span>{kq ? <><b>{hien.length}</b> khách · số khách có lấy hàng: {thang.map((t) => `${tenThang(t)}: ${kq.soKhach[t] ?? 0}`).join(' · ')}</> : 'Đang tải…'}</span>
          </div>
          {loi && <p className="loi">{loi}</p>}
          {kq && hien.length === 0 && <p className="ghi-chu">{tim ? 'Không tìm thấy khách.' : 'Không có khách nào lấy hàng.'}</p>}
          {hien.length > 0 && (
            <div className="bc-thang">
              <BangCot cot={cot} ds={hien} khoa={(k) => k.id} tong={tong} dongMo={dong} chonDong={(k) => setDong(dong === k.id ? null : k.id)}
                moRong={(k) => (
                  <ul className="bc-thang-ct">
                    {k.hang.map((h) => (
                      <li key={h.ten}><b>{h.ten}</b> ({h.donVi.toLowerCase()}): {thang.filter((t) => h.thang[t]).map((t) => `${tenThang(t)}: ${dinhDangSo(h.thang[t])}${dv}`).join(' · ')}</li>
                    ))}
                  </ul>
                )} />
            </div>
          )}
          <p className="ghi-chu">Tính theo hàng đã giao trên hoá đơn. Bấm vào khách để xem từng mặt hàng.{!tien && !donVi && !sanPham && dsDv.length > 1 && ' Số lượng đang cộng chung bình và thùng, muốn tách thì chọn Đơn vị ở bộ lọc.'} "So cùng kỳ" là từ ngày 1 đến ngày {Number(homNay.slice(8))} của tháng này so với tháng trước.</p>
        </section>
      </div>
    </div>
  )
}
