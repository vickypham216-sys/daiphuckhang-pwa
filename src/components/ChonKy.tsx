// Chọn thời gian cho màn có KhungLoc (02/01/2027): điện thoại = ô chọn ngay ngoài màn,
// laptop = danh sách ở cột lọc trái. Cả hai có "Tuỳ chỉnh" từ ngày – đến ngày.
import { hienNgay, ngayVN } from '../lib/donHang'
import { NhomLoc, ORadio } from './KhungLoc'

export interface Khoang { tu: string; den: string }
interface Props<K extends string> {
  ds: readonly K[]; ten: (k: K) => string
  dang: K | 'tuy'; dat: (k: K | 'tuy') => void
  khoang: Khoang; datKhoang: (k: Khoang) => void
}
export const tenKhoang = (k: Khoang) => (k.tu === k.den ? hienNgay(k.tu) : `${hienNgay(k.tu)} – ${hienNgay(k.den)}`)

function HaiNgay({ khoang: k, datKhoang }: { khoang: Khoang; datKhoang: (k: Khoang) => void }) {
  return (
    <>
      <div className="dh2-ngay">
        <input type="date" aria-label="Từ ngày" value={k.tu} max={ngayVN()} onChange={(e) => e.target.value && datKhoang({ ...k, tu: e.target.value })} />
        <input type="date" aria-label="Đến ngày" value={k.den} max={ngayVN()} onChange={(e) => e.target.value && datKhoang({ ...k, den: e.target.value })} />
      </div>
      {k.tu > k.den && <p className="loi dh-goi-y">Ngày bắt đầu sau ngày kết thúc.</p>}
    </>
  )
}

/** Điện thoại: đặt trong thanh trên cùng (`dh2-hang`). */
export function ChonKyNgoai<K extends string>({ ds, ten, dang, dat, khoang, datKhoang }: Props<K>) {
  return (
    <div className="hd-ky chi-dien-thoai">
      <select aria-label="Thời gian" value={dang} onChange={(e) => dat(e.target.value as K | 'tuy')}>
        {ds.map((k) => <option key={k} value={k}>{ten(k)}</option>)}
        <option value="tuy">Tuỳ chỉnh…</option>
      </select>
      {dang === 'tuy' && <HaiNgay khoang={khoang} datKhoang={datKhoang} />}
    </div>
  )
}

/** Laptop: nhóm "Thời gian" trong cột lọc trái. */
export function NhomKy<K extends string>({ nhom, ds, ten, dang, dat, khoang, datKhoang }: Props<K> & { nhom: string }) {
  return (
    <div className="chi-may-tinh">
      <NhomLoc ten="Thời gian">
        {ds.map((k) => <ORadio key={k} nhom={nhom} gt={k} dang={dang as string} dat={() => dat(k)}>{ten(k)}</ORadio>)}
        <ORadio nhom={nhom} gt="tuy" dang={dang as string} dat={() => dat('tuy')}>Tuỳ chỉnh…</ORadio>
        {dang === 'tuy' && <HaiNgay khoang={khoang} datKhoang={datKhoang} />}
      </NhomLoc>
    </div>
  )
}

/** Kỳ không có gì: nói rõ khoảng ngày, bấm một cái xem khoảng khác. */
export function KyTrong({ gi, khoang, dang, dat }: { gi: string; khoang: Khoang; dang: string; dat: (k: '7ngay' | 'thangtruoc') => void }) {
  return (
    <div className="hd-trong">
      <p className="ghi-chu">Chưa có {gi} nào {khoang.tu === khoang.den ? 'ngày' : 'trong'} {tenKhoang(khoang)}. Xem thời gian khác:</p>
      <div className="hang-nut nho">
        {dang !== '7ngay' && <button type="button" className="nut-vien" onClick={() => dat('7ngay')}>7 ngày</button>}
        {dang !== 'thangtruoc' && <button type="button" className="nut-vien" onClick={() => dat('thangtruoc')}>Tháng trước</button>}
      </div>
    </div>
  )
}
