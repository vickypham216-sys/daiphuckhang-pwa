// Màn danh mục dùng chung: Xe, Sản phẩm, Khách hàng.
//
// Mỗi danh mục chỉ khai báo các TRƯỜNG; thêm / sửa / ngưng / tìm kiếm dùng
// chung một chỗ. KHÔNG có nút xoá: chứng từ cũ còn trỏ tới xe, sản phẩm,
// khách — xoá đi là chứng từ cũ mồ côi. Thay bằng "Ngưng dùng".
import type { KhachGiong } from '../lib/trungKhach'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { addDoc, collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { laLoiMatMang, taoCoMa } from '../lib/maSo'
import { db } from '../lib/firebase'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { dinhDangSo, docSo } from '../lib/so'
import type { DinhNghiaCot } from '../lib/cotBang'
import { BangCot, NutCot, NutExcel, useCot } from '../components/ChonCot'
import NhapKhachExcel from '../components/NhapKhachExcel'

export type KieuTruong = 'chu' | 'sdt' | 'tien' | 'so' | 'co' | 'chon' | 'dai' | 'ngay' | 'email'

export interface Truong {
  ma: string
  nhan: string
  kieu: KieuTruong
  batBuoc?: boolean
  luaChon?: { giaTri: string; nhan: string }[]
  /** Lựa chọn lấy từ chính danh mục (vd. sản phẩm gốc cho hàng KM). `tuId` = bản ghi đang sửa. */
  luaChonDong?: (tatCa: BanGhi[], tuId: string | undefined) => { giaTri: string; nhan: string }[]
  /** Chữ hiện ở cột bảng / Excel thay cho giá trị thô. */
  hienO?: (x: BanGhi) => string
  goiY?: string
  /** Chỉ hiện ô này khi điều kiện đúng (vd giá cọc vỏ chỉ khi CoVo). */
  hienKhi?: (d: BanGhi) => boolean
  /** Thuộc tab nào của form (khi cấu hình có `tabs`); bỏ trống = tab đầu. */
  tab?: string
  /** Lưu VIẾT HOA (tên khách — Vicky 19/12/2026, cho đồng nhất). */
  vietHoa?: boolean
}

export type BanGhi = Record<string, unknown> & { id?: string; TrangThai?: 'Active' | 'Inactive' }

export interface CauHinhDanhMuc {
  boSuuTap: string
  tenMot: string // "xe", "sản phẩm", "khách hàng"
  truong: Truong[]
  /** Dòng chính + dòng phụ trong danh sách. */
  tieuDe: (d: BanGhi) => string
  phu: (d: BanGhi) => ReactNode
  /** Kiểm tra thêm ngoài "bắt buộc"; trả lỗi tiếng Việt hoặc null. */
  kiemTra?: (d: BanGhi, tatCa: BanGhi[]) => string | null
  /** Bản ghi trùng / gần giống tên: cảnh báo khi thêm hoặc đổi tên, không chặn. */
  giong?: (tatCa: BanGhi[]) => (ten: string, boId?: string) => KhachGiong<BanGhi>[]
  coTimKiem?: boolean
  macDinh?: BanGhi
  /** Bản ghi có sẵn (id cố định): người được sửa mở màn mà chưa có → tự tạo để sửa / ngưng được. */
  coSan?: { id: string; du: BanGhi }[]
  /** Chia form thành tab (vd "Thông tin chung" / "Thông tin xuất hoá đơn"). */
  tabs?: string[]
}

/** Giá trị một ô cho bảng / Excel (số giữ là số). */
function giaTriO(t: Truong, v: unknown): string | number | null {
  if (v == null || v === '') return t.kieu === 'co' ? '' : null
  switch (t.kieu) {
    case 'co': return v === true ? 'Có' : ''
    case 'chon': return t.luaChon?.find((l) => l.giaTri === v)?.nhan ?? String(v)
    case 'tien': case 'so': return typeof v === 'number' ? v : String(v)
    case 'ngay': return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v).split('-').reverse().join('/') : String(v)
    default: return String(v)
  }
}

const rong = (v: unknown) => v == null || v === '' || (typeof v === 'number' && Number.isNaN(v))

function OTruong({ t, gt, doi }: { t: Truong; gt: unknown; doi: (v: unknown) => void }) {
  if (t.kieu === 'co')
    return (
      <label className="o-tick">
        <input type="checkbox" checked={gt === true} onChange={(e) => doi(e.target.checked)} />
        {t.nhan}
      </label>
    )
  let o: ReactNode
  if (t.kieu === 'chon')
    o = (
      <select value={String(gt ?? '')} onChange={(e) => doi(e.target.value)}>
        {t.luaChon!.map((l) => (
          <option key={l.giaTri} value={l.giaTri}>
            {l.nhan}
          </option>
        ))}
      </select>
    )
  else if (t.kieu === 'dai')
    o = <textarea rows={2} value={String(gt ?? '')} onChange={(e) => doi(e.target.value)} placeholder={t.goiY} />
  else if (t.kieu === 'tien' || t.kieu === 'so')
    o = (
      <input
        inputMode="numeric"
        value={typeof gt === 'number' ? dinhDangSo(gt) : String(gt ?? '')}
        onChange={(e) => {
          const n = docSo(e.target.value)
          doi(n === null ? '' : Number.isNaN(n) ? e.target.value : n)
        }}
        placeholder={t.goiY}
      />
    )
  else if (t.kieu === 'ngay')
    o = <input type="date" value={String(gt ?? '')} onChange={(e) => doi(e.target.value)} />
  else
    o = (
      <input
        type={t.kieu === 'email' ? 'email' : undefined}
        inputMode={t.kieu === 'sdt' ? 'tel' : undefined}
        value={String(gt ?? '')}
        onChange={(e) => doi(e.target.value)}
        placeholder={t.goiY}
        style={t.vietHoa ? { textTransform: 'uppercase' } : undefined}
      />
    )
  return (
    <label>
      {t.nhan}
      {t.batBuoc && ' *'}
      {o}
    </label>
  )
}

/** VIẾT HOA + gộp khoảng trắng (tên khách). */
export const vietHoa = (s: string) => s.replace(/\s+/g, ' ').trim().toLocaleUpperCase('vi-VN')

/** Làm sạch trước khi ghi: cắt khoảng trắng, bỏ ô đang ẩn, kiểm tra kiểu. */
function lamSach(ch: CauHinhDanhMuc, d: BanGhi, tatCa: BanGhi[]): { du: Record<string, unknown> } | { loi: string } {
  const du: Record<string, unknown> = {}
  for (const t of ch.truong) {
    if (t.hienKhi && !t.hienKhi(d)) {
      du[t.ma] = t.kieu === 'co' ? false : null
      continue
    }
    let v = d[t.ma]
    if (typeof v === 'string') v = v.trim()
    if (t.vietHoa && typeof v === 'string') v = vietHoa(v)
    if ((t.kieu === 'tien' || t.kieu === 'so') && !rong(v) && typeof v !== 'number')
      return { loi: `${t.nhan}: "${String(v)}" không phải số.` }
    if (t.batBuoc && rong(v)) return { loi: `Thiếu ${t.nhan.toLowerCase()}.` }
    du[t.ma] = t.kieu === 'co' ? v === true : rong(v) ? null : v
  }
  const loi = ch.kiemTra?.(du, tatCa)
  return loi ? { loi } : { du }
}

export function FormBanGhi({
  ch,
  dau,
  tatCa,
  luu,
  huy,
  nutLuu,
  chiTruong,
  dungLai,
}: {
  /** Có = hiện nút chọn luôn bản ghi đã có thay vì tạo mới. */
  dungLai?: (x: BanGhi) => void
  /** Chỉ hiện / sửa các trường này (vd chỉ GiaBan với quyền 'suagia'). */
  chiTruong?: string[]
  ch: CauHinhDanhMuc
  dau: BanGhi
  tatCa: BanGhi[]
  luu: (du: Record<string, unknown>) => Promise<void>
  huy?: () => void
  nutLuu: string
}) {
  const [d, setD] = useState<BanGhi>(dau)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const tabs = ch.tabs ?? []
  const [tab, setTab] = useState(tabs[0] ?? '')
  const tabCua = (t: Truong) => t.tab ?? tabs[0] ?? ''

  const tenMoi = String(d.Ten ?? '')
  const timGiong = useMemo(() => ch.giong?.(tatCa), [ch, tatCa])
  // Sửa mà không đổi tên thì không nhắc.
  const giong = useMemo(() => (timGiong && !(dau.id && vietHoa(tenMoi) === vietHoa(String(dau.Ten ?? ''))) ? timGiong(tenMoi, dau.id) : []), [timGiong, tenMoi, dau.id, dau.Ten])
  const nhanGiong = (x: BanGhi) => [x.MaKH, x.Ten].filter(Boolean).join(' · ')

  async function gui() {
    setLoi(null)
    const kq = lamSach(ch, d, tatCa)
    if ('loi' in kq) {
      // Lỗi nằm ở tab đang ẩn → chuyển sang tab đó để người dùng thấy ô cần sửa.
      const l = kq.loi.toLowerCase()
      const t = [...ch.truong].sort((a, b) => b.nhan.length - a.nhan.length).find((x) => l.includes(x.nhan.toLowerCase()))
        ?? (l.includes('hoá đơn') || l.includes('mã số thuế') || l.includes('cccd') ? ch.truong.find((x) => tabs[1] && x.tab === tabs[1]) : undefined)
      if (t && tabs.length) setTab(tabCua(t))
      return setLoi(kq.loi)
    }
    if (giong.length && !confirm(`${giong[0].trung ? 'Đã có' : 'Có'} ${ch.tenMot} tên ${giong[0].trung ? 'giống hệt' : 'gần giống'}:\n${giong.slice(0, 5).map((g) => '• ' + nhanGiong(g.k)).join('\n')}\n\n${dau.id ? 'Vẫn đổi tên' : 'Vẫn tạo mới'} "${vietHoa(tenMoi)}"?`)) return
    setBan(true)
    try {
      await luu(kq.du)
      setD(dau.id ? { ...dau, ...kq.du } : dau) // sửa: giữ số vừa lưu (trước đây về số cũ, bấm Lưu lần nữa là ghi đè ngược)
    } catch (e) {
      setLoi((e as { code?: string }).code === 'permission-denied' ? 'Tài khoản này không được sửa danh mục này.' : String(e))
    } finally {
      setBan(false)
    }
  }

  const canhBaoGiong = giong.length > 0 && (
        <div className="kh-giong" role="status">
          <b>⚠ {giong[0].trung ? 'Đã có khách trùng tên' : 'Có khách tên gần giống'}</b>
          {giong.slice(0, 5).map(({ k }) => (
            <div key={k.id}>
              <span>{nhanGiong(k)}<small>{[k.SoDienThoai, k.DiaChi, k.TrangThai === 'Inactive' && 'ngưng dùng'].filter(Boolean).join(' · ')}</small></span>
              {dungLai && <button type="button" className="nut-vien" onClick={() => dungLai(k)}>Chọn khách này</button>}
            </div>
          ))}
          {giong.length > 5 && <small>và {giong.length - 5} khách nữa</small>}
        </div>
      )

  return (
    <div className={'form-dm' + (tabs.length ? ' co-tab' : '')}>
      {tabs.length > 0 && (
        <div className="form-tab" role="tablist">
          {tabs.map((x) => (
            <button key={x} type="button" role="tab" aria-selected={tab === x} className={tab === x ? 'dang' : ''} onClick={() => setTab(x)}>{x}</button>
          ))}
        </div>
      )}
      {ch.truong
        .filter((t) => !tabs.length || tabCua(t) === tab)
        .filter((t) => !t.hienKhi || t.hienKhi(d))
        .filter((t) => !chiTruong || chiTruong.includes(t.ma))
        .map((t) => (
          <Fragment key={t.ma}>
            <OTruong t={t.luaChonDong ? { ...t, luaChon: t.luaChonDong(tatCa, dau.id) } : t} gt={d[t.ma]} doi={(v) => setD({ ...d, [t.ma]: v })} />
            {t.ma === 'Ten' && canhBaoGiong}
          </Fragment>
        ))}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={gui} disabled={ban}>
          {ban ? 'Đang lưu…' : nutLuu}
        </button>
        {huy && (
          <button className="nut-vien" onClick={huy} disabled={ban}>
            Huỷ
          </button>
        )}
      </div>
    </div>
  )
}

/** Bỏ dấu để tìm "nguyen" ra "Nguyễn". */
export const boDau = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

/**
 * Thêm khách (09/12/2026): Mã KH để trống → tự cấp KH000001… (bỏ qua mã đã
 * gõ tay). Mất mạng → lưu không mã. Trả mã đã cấp / đã gõ (null nếu không có).
 */
export async function taoKhach(du: Record<string, unknown>, tatCa: BanGhi[], uid: string): Promise<{ id: string; ma: string | null }> {
  const ref = doc(collection(db, 'KhachHang'))
  const ghi = (ma: string | null) => ({ ...du, MaKH: ma, TrangThai: 'Active', TaoLuc: serverTimestamp(), TaoBoi: uid })
  if (du.MaKH) {
    await setDoc(ref, ghi(String(du.MaKH)))
    return { id: ref.id, ma: String(du.MaKH) }
  }
  try {
    return { id: ref.id, ma: await taoCoMa('KhachHang', ref, ghi, new Set(tatCa.map((x) => String(x.MaKH ?? '')).filter(Boolean))) }
  } catch (e) {
    if (!laLoiMatMang(e)) throw e
    await setDoc(ref, ghi(null))
    return { id: ref.id, ma: null }
  }
}

export default function DanhMuc({ ch, uid, duocSua, duocSuaGhi = duocSua, duocNgung = duocSua, chiTiet, bang, bangKV, chiSuaTruong }: {
  /** Chỉ được sửa các trường này (quyền hẹp, vd 'suagia' → ['GiaBan']). */
  chiSuaTruong?: string[]
  ch: CauHinhDanhMuc; uid: string
  /** Thêm mới (và nạp bản ghi có sẵn). */
  duocSua: boolean
  /** Sửa bản ghi đã có — mặc định như duocSua (khách tách riêng 14/12/2026). */
  duocSuaGhi?: boolean
  /** Ngưng / dùng lại — mặc định như duocSua. */
  duocNgung?: boolean
  /** Có = bấm dòng mở màn chi tiết (ai cũng xem); `sua` = form sửa + nút ngưng (chỉ người được sửa). */
  chiTiet?: (x: BanGhi & { id: string }, sua: ReactNode | undefined) => ReactNode
  /** Thay danh sách bằng bảng riêng (Khách hàng kiểu KiotViet, 15/12/2026). */
  bang?: (a: { ds: BanGhi[] | null; loi: string | null; nutThem: ReactNode; moDong: (x: BanGhi & { id: string }) => ReactNode }) => ReactNode
  /** Bố cục KiotViet (15/12/2026): lọc trái + bảng chọn cột / Excel (máy tính), danh sách thẻ (điện thoại). */
  bangKV?: boolean
}) {
  const [ds, setDs] = useState<BanGhi[] | null>(null)
  const [loiTai, setLoiTai] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [moThem, setMoThem] = useState(false)
  const [moNhap, setMoNhap] = useState(false)
  const [dangSua, setDangSua] = useState<string | null>(null)
  const [tim, setTim] = useState('')
  const [hienNgung, setHienNgung] = useState(false)
  const [locTT, setLocTT] = useState<'dung' | 'ngung' | 'tatca'>('dung')
  const [moLoc, setMoLoc] = useState(false)
  const cotDM: DinhNghiaCot<BanGhi>[] = useMemo(() => [
    ...ch.truong.map((t, i) => ({ ma: t.ma, ten: t.nhan.replace(/\s*\(.*\)\s*$/, ''), nhom: t.tab ?? 'Thông tin', macDinh: !t.tab && i < 6, lay: (x: BanGhi) => (t.hienO ? t.hienO(x) : giaTriO(t, x[t.ma])) })),
    { ma: '_tt', ten: 'Trạng thái', nhom: 'Thông tin', macDinh: true, lay: (x: BanGhi) => (x.TrangThai === 'Inactive' ? 'Ngưng dùng' : 'Đang dùng') },
  ], [ch])
  const { cot, chon, luu: luuCot } = useCot('dm:' + ch.boSuuTap, cotDM)

  useEffect(
    () =>
      onSnapshot(
        collection(db, ch.boSuuTap),
        (s) => setDs(s.docs.map((x) => ({ ...(x.data() as BanGhi), id: x.id }))),
        (e) => setLoiTai(e.message),
      ),
    [ch.boSuuTap],
  )

  const daNap = useRef(false)
  useEffect(() => {
    if (!ds || !duocSua || !ch.coSan || daNap.current) return
    daNap.current = true
    const co = new Set(ds.map((x) => x.id))
    for (const x of ch.coSan)
      if (!co.has(x.id))
        setDoc(doc(db, ch.boSuuTap, x.id), { ...x.du, TrangThai: 'Active', TaoLuc: serverTimestamp(), TaoBoi: uid }).catch(() => { /* lần sau thử lại */ })
  }, [ds, duocSua, ch, uid])

  const tatCa = ds ?? []
  const soNgung = tatCa.filter((x) => x.TrangThai === 'Inactive').length
  const hien = useMemo(() => {
    const q = boDau(tim.trim())
    return tatCa
      .filter((x) => (bangKV ? locTT === 'tatca' || (locTT === 'ngung') === (x.TrangThai === 'Inactive') : hienNgung || x.TrangThai !== 'Inactive'))
      .filter((x) => !q || boDau(ch.tieuDe(x) + ' ' + ch.truong.map((t) => String(x[t.ma] ?? '')).join(' ')).includes(q))
      .sort((a, b) => ch.tieuDe(a).localeCompare(ch.tieuDe(b), 'vi'))
  }, [tatCa, tim, hienNgung, ch, bangKV, locTT])

  async function them(du: Record<string, unknown>) {
    if (ch.boSuuTap === 'KhachHang') {
      const { ma } = await taoKhach(du, tatCa, uid)
      setTin(`Đã thêm khách ${ch.tieuDe(du)}${ma ? ` (${ma})` : ''}.`)
      setMoThem(false)
      return
    }
    await addDoc(collection(db, ch.boSuuTap), { ...du, TrangThai: 'Active', TaoLuc: serverTimestamp(), TaoBoi: uid })
    setTin(`Đã thêm ${ch.tenMot} ${ch.tieuDe(du)}.`)
    setMoThem(false)
  }

  async function sua(id: string, du: Record<string, unknown>) {
    const truoc = tatCa.find((x) => x.id === id)
    if (chiSuaTruong) du = Object.fromEntries(chiSuaTruong.map((k) => [k, du[k]]))
    const ten = ch.tieuDe({ ...truoc, ...du })
    await suaKemNhatKy(ch.boSuuTap, id, 'update', { ...du, SuaLuc: serverTimestamp(), SuaBoi: uid },
      { hanhDong: 'sua', moTa: chiSuaTruong ? `Sửa giá ${ch.tenMot}` : `Sửa ${ch.tenMot}`, ten, truoc })
    setTin(`Đã lưu ${ten}.`)
    setDangSua(null)
  }

  // Đổi một lần tên khách cũ sang VIẾT HOA (Vicky 19/12/2026). Mỗi khách một
  // lần sửa kèm nhật ký (xem / hoàn tác được trong Nhật ký thay đổi).
  const truongHoa = ch.truong.find((t) => t.vietHoa)
  const canHoa = truongHoa && duocSuaGhi ? tatCa.filter((x) => typeof x[truongHoa.ma] === 'string' && x[truongHoa.ma] !== vietHoa(x[truongHoa.ma] as string)) : []
  const [dangHoa, setDangHoa] = useState<string | null>(null)
  async function hoaTatCa() {
    if (!truongHoa || !canHoa.length) return
    if (!confirm(`Đổi ${canHoa.length} tên ${ch.tenMot} sang VIẾT HOA? Mỗi lần đổi có ghi nhật ký.`)) return
    let n = 0; const loi: string[] = []
    for (const x of canHoa) {
      setDangHoa(`Đang đổi ${n + loi.length + 1}/${canHoa.length}…`)
      const cu = String(x[truongHoa.ma])
      try {
        await suaKemNhatKy(ch.boSuuTap, x.id!, 'update', { [truongHoa.ma]: vietHoa(cu), SuaLuc: serverTimestamp(), SuaBoi: uid },
          { hanhDong: 'sua', moTa: `Viết hoa tên ${ch.tenMot}`, ten: cu, truoc: x })
        n++
      } catch { loi.push(cu) }
    }
    setDangHoa(null)
    setTin(`Đã viết hoa ${n} tên ${ch.tenMot}.${loi.length ? ` Lỗi ${loi.length}: ${loi.slice(0, 5).join(', ')}${loi.length > 5 ? '…' : ''}` : ''}`)
  }

  async function doiTrangThai(x: BanGhi) {
    const ngung = x.TrangThai !== 'Inactive'
    if (ngung && !confirm(`Ngưng dùng ${ch.tieuDe(x)}? Chứng từ cũ vẫn giữ nguyên; chỉ không chọn được nữa.`)) return
    try {
      await suaKemNhatKy(ch.boSuuTap, x.id!, 'update', { TrangThai: ngung ? 'Inactive' : 'Active', SuaLuc: serverTimestamp(), SuaBoi: uid },
        { hanhDong: 'trangthai', moTa: `${ngung ? 'Ngưng' : 'Dùng lại'} ${ch.tenMot}`, ten: ch.tieuDe(x), truoc: x })
      setTin(ngung ? `Đã ngưng ${ch.tieuDe(x)}.` : `Đã dùng lại ${ch.tieuDe(x)}.`)
    } catch (e) {
      setTin(String(e))
    }
  }

  const coPhanSua = duocSuaGhi || duocNgung
  const phanSua = (x: BanGhi) => (
    <>
      {duocSuaGhi && (
        <FormBanGhi
          ch={ch}
          dau={x}
          tatCa={tatCa.filter((y) => y.id !== x.id)}
          luu={(du) => sua(x.id!, du)}
          huy={() => setDangSua(null)}
          chiTruong={chiSuaTruong}
          nutLuu="Lưu thay đổi"
        />
      )}
      {duocSuaGhi && duocNgung && <hr />}
      {duocNgung && (
        <button className={x.TrangThai === 'Inactive' ? 'nut-vien' : 'nut-nguy'} onClick={() => doiTrangThai(x)}>
          {x.TrangThai === 'Inactive' ? 'Dùng lại' : 'Ngưng dùng'}
        </button>
      )}
    </>
  )

  const dsThe = (
        <ul className="ds-nv">
      {hien.map((x) => (
        <li key={x.id} className={'dong-nv' + (x.TrangThai === 'Inactive' ? ' da-ngung' : '')}>
          <button
            className="dong-nv-dau"
            onClick={() => (coPhanSua || chiTiet) && setDangSua(dangSua === x.id ? null : x.id!)}
            aria-expanded={dangSua === x.id}
          >
            <span>
              <strong>{ch.tieuDe(x)}</strong>
              <small>{ch.phu(x)}</small>
            </span>
            {x.TrangThai === 'Inactive' && <span className="nhan-ngung">Ngưng dùng</span>}
          </button>
          {dangSua === x.id && (
            <div className="dong-nv-than">
              {chiTiet ? chiTiet(x as BanGhi & { id: string }, coPhanSua ? phanSua(x) : undefined) : phanSua(x)}
            </div>
          )}
        </li>
      ))}
    </ul>
  )

  if (bangKV) {
    const ten = ch.tenMot[0].toUpperCase() + ch.tenMot.slice(1)
    const dem = (t: typeof locTT) => tatCa.filter((x) => t === 'tatca' || (t === 'ngung') === (x.TrangThai === 'Inactive')).length
    return (
      <div className="man man-rong dh2">
        {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
        <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label={'Bộ lọc ' + ch.tenMot}>
          <div className="dh2-trai-dau chi-dien-thoai">
            <b>Bộ lọc</b>
            <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
          </div>
          <details className="dh2-nhom" open>
            <summary>Trạng thái</summary>
            {([['dung', 'Đang dùng'], ['ngung', 'Ngưng dùng'], ['tatca', 'Tất cả']] as const).map(([m, n]) => (
              <label key={m} className="dh2-o-tt">
                <input type="radio" name={'tt-' + ch.boSuuTap} checked={locTT === m} onChange={() => setLocTT(m)} />
                <span>{n}</span><em>{dem(m)}</em>
              </label>
            ))}
          </details>
          <div className="dh2-trai-cuoi chi-dien-thoai">
            <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {hien.length} {ch.tenMot}</button>
          </div>
        </aside>
        <div className="dh2-phai">
          {tin && <p className="tin-tot" role="status">{tin}</p>}
          {duocSua && moThem && (
            <section className="the the-rong dm-them">
              <h2>Thêm {ch.tenMot}</h2>
              <FormBanGhi ch={ch} dau={ch.macDinh ?? {}} tatCa={tatCa} luu={them} huy={() => setMoThem(false)} nutLuu="Thêm" />
            </section>
          )}
          <section className="the the-rong dh2-dau">
            <div className="dh2-hang">
              <label className="dh2-tim">
                <span className="an-chu">Tìm {ch.tenMot}</span>
                <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder={'Tìm ' + ch.tenMot} />
              </label>
              <div className="dh2-nut">
                {duocSua && !moThem && <button className="dh-nho" onClick={() => { setMoThem(true); setTin(null) }}>+ {ten}</button>}
                <button className={'nut-vien dh-nho chi-dien-thoai' + (locTT !== 'dung' ? ' dang-loc' : '')} onClick={() => setMoLoc(true)}>Bộ lọc</button>
                <span className="chi-may-tinh-flex kv-nut">
                  <NutExcel cot={cot} ds={hien} tenFile={ten} tenSheet={ten} />
                  <NutCot ds={cotDM} chon={chon} luu={luuCot} />
                </span>
              </div>
            </div>
          </section>
          <section className="the the-rong dh2-bang">
            <div className="dh2-tom"><span><b>{hien.length}</b> {ch.tenMot}</span></div>
            {loiTai && <p className="loi">{loiTai}</p>}
            {!ds && !loiTai && <p>Đang tải…</p>}
            {ds && hien.length === 0 && <p className="ghi-chu">{tim ? 'Không tìm thấy.' : `Chưa có ${ch.tenMot} nào.`}</p>}
            {hien.length > 0 && (
              <div className="chi-may-tinh">
                <BangCot cot={cot} ds={hien} khoa={(x) => x.id!} dongMo={dangSua}
                  chonDong={(x) => (coPhanSua || chiTiet) && setDangSua(dangSua === x.id ? null : x.id!)}
                  moRong={(x) => <div className="kh-mo dm-mo">{chiTiet ? chiTiet(x as BanGhi & { id: string }, coPhanSua ? phanSua(x) : undefined) : phanSua(x)}</div>} />
              </div>
            )}
            <div className="chi-dien-thoai">{dsThe}</div>
          </section>
        </div>
      </div>
    )
  }

  if (bang)
    return (
      <>
        {tin && <p className="tin-tot man-rong-tin" role="status">{tin}</p>}
        {moThem && (
          <div className="man man-rong">
            <section className="the the-rong">
              <h2>Thêm {ch.tenMot}</h2>
              <FormBanGhi ch={ch} dau={ch.macDinh ?? {}} tatCa={tatCa} luu={them} huy={() => setMoThem(false)} nutLuu="Thêm" />
            </section>
          </div>
        )}
        {canHoa.length > 0 && !moNhap && !moThem && (
          <p className="tin-tot man-rong-tin hoa-ten">
            Có {canHoa.length} {ch.tenMot} tên chưa viết hoa.{' '}
            <button className="dh-nho" onClick={hoaTatCa} disabled={!!dangHoa}>{dangHoa ?? `Viết hoa ${canHoa.length} tên`}</button>
          </p>
        )}
        {moNhap && (
          <div className="man man-rong">
            <section className="the the-rong">
              <h2>Nhập {ch.tenMot} từ Excel</h2>
              <NhapKhachExcel tatCa={tatCa} uid={uid} xong={(t) => { setTin(t); setMoNhap(false) }} huy={() => setMoNhap(false)} />
            </section>
          </div>
        )}
        {bang({
          ds,
          loi: loiTai,
          nutThem: duocSua && !moThem && !moNhap ? <>
            <button className="dh-nho" onClick={() => { setMoThem(true); setTin(null) }}>+ {ch.tenMot[0].toUpperCase() + ch.tenMot.slice(1)}</button>
            {ch.boSuuTap === 'KhachHang' && <button className="dh-nho nut-vien" onClick={() => { setMoNhap(true); setTin(null) }}>⬆ Nhập Excel</button>}
          </> : null,
          moDong: (x) => (chiTiet ? chiTiet(x, coPhanSua ? phanSua(x) : undefined) : coPhanSua ? phanSua(x) : null),
        })}
      </>
    )

  return (
    <div className={'man' + (chiTiet ? ' man-rong' : '')}>
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {duocSua &&
        (moThem ? (
          <section className="the the-rong">
            <h2>Thêm {ch.tenMot}</h2>
            <FormBanGhi ch={ch} dau={ch.macDinh ?? {}} tatCa={tatCa} luu={them} huy={() => setMoThem(false)} nutLuu="Thêm" />
          </section>
        ) : (
          <button onClick={() => { setMoThem(true); setTin(null) }}>+ Thêm {ch.tenMot}</button>
        ))}

      <section className="the the-rong">
        <h2>
          Danh sách {ch.tenMot} ({hien.length})
        </h2>
        {ch.coTimKiem && (
          <input type="search" placeholder="Tìm theo tên, số điện thoại, địa chỉ…" value={tim} onChange={(e) => setTim(e.target.value)} />
        )}
        {loiTai && <p className="loi">{loiTai}</p>}
        {!ds && !loiTai && <p>Đang tải…</p>}
        {ds && hien.length === 0 && <p className="ghi-chu">{tim ? 'Không tìm thấy.' : `Chưa có ${ch.tenMot} nào.`}</p>}
        {dsThe}
        {soNgung > 0 && (
          <label className="o-tick">
            <input type="checkbox" checked={hienNgung} onChange={(e) => setHienNgung(e.target.checked)} />
            Hiện cả {soNgung} {ch.tenMot} đã ngưng
          </label>
        )}
      </section>
    </div>
  )
}
