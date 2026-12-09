// Màn Đơn hàng — Sales (và Admin, Điều phối) nhập đơn cho ngày giao.
import { useEffect, useMemo, useState } from 'react'
import { addDoc, collection, increment, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { db } from '../lib/firebase'
import { dinhDangSo, docSo } from '../lib/so'
import { useCoTheBan } from '../lib/dungTonKho'
import { canhBaoLenDon, conChoDon } from '../lib/tonKho'
import {
  TEN_TRANG_THAI_DON,
  hienNgay,
  kiemTraDon,
  ngayVN,
  tomTatDong,
  tongTien,
  type DonHang as Don,
  type DongDon,
} from '../lib/donHang'
import { boDau, type BanGhi } from './DanhMuc'
import { luaChonXe, type Chuyen } from '../lib/dieuPhoi'
import { ganDonVaoChuyen } from '../lib/ganDon'
import { Icon } from '../components/BieuTuong'
import { useNghe } from '../lib/nghe'
import { CHUA_GIAO, daTraTheoDon, gopDon, locDon, quaHan, type KyDon } from '../lib/dsDon'

type CoId<T> = T & { id: string }

function useDanhSach(ten: string) {
  const [ds, setDs] = useState<CoId<BanGhi>[]>([])
  useEffect(
    () =>
      onSnapshot(collection(db, ten), (s) =>
        setDs(s.docs.map((x) => ({ ...(x.data() as BanGhi), id: x.id })).filter((x) => x.TrangThai !== 'Inactive')),
      ),
    [ten],
  )
  return ds
}

function ChonKhach({ khach, chon }: { khach: CoId<BanGhi>[]; chon: (k: CoId<BanGhi>) => void }) {
  const [tim, setTim] = useState('')
  const q = boDau(tim.trim())
  const kq = q
    ? khach.filter((k) => boDau(`${String(k.Ten)} ${String(k.SoDienThoai ?? '')} ${String(k.DiaChi ?? '')}`).includes(q)).slice(0, 8)
    : []
  return (
    <div className="chon-khach">
      <label>
        Khách hàng *
        <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Gõ tên, số điện thoại hoặc địa chỉ" autoFocus />
      </label>
      {q && (
        <ul className="ds-goi-y">
          {kq.map((k) => (
            <li key={k.id}>
              <button type="button" onClick={() => chon(k)}>
                <strong>{String(k.Ten)}</strong>
                <small>{[k.SoDienThoai, k.DiaChi].filter(Boolean).join(' · ')}</small>
              </button>
            </li>
          ))}
          {kq.length === 0 && <li className="ghi-chu">Không thấy khách. Thêm khách mới ở tab Khách hàng.</li>}
        </ul>
      )}
    </div>
  )
}

// Khớp khi MỌI từ gõ vào đều có trong tên (không dấu): "kiem up" → "Lavie Kiềm Úp 19L".
const soAm = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))

export function khopTen(ten: string, tim: string) {
  const t = boDau(ten)
  return boDau(tim).split(/\s+/).filter(Boolean).every((w) => t.includes(w))
}

function ChonSanPham({ ds, them, coTheBan }: { ds: CoId<BanGhi>[]; them: (id: string) => void; coTheBan?: (id: string) => number }) {
  const [tim, setTim] = useState('')
  const q = tim.trim()
  const kq = q ? ds.filter((s) => khopTen(String(s.Ten), q)).slice(0, 8) : []
  function chon(id: string) {
    them(id)
    setTim('')
  }
  return (
    <div className="chon-khach">
      <input
        type="search"
        value={tim}
        onChange={(e) => setTim(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && kq.length > 0) {
            e.preventDefault()
            chon(kq[0].id)
          }
        }}
        placeholder="+ Thêm sản phẩm (gõ tên)"
        aria-label="Tìm sản phẩm"
      />
      {q && (
        <ul className="ds-goi-y">
          {kq.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => chon(s.id)}>
                <strong>{String(s.Ten)}</strong>
                <small>
                  {String(s.DonVi ?? '').toLowerCase()}
                  {s.CoVo ? ' · có vỏ' : ''} · {dinhDangSo(Number(s.GiaBan ?? 0))}đ
                  {coTheBan && <span className={coTheBan(s.id) <= 0 ? 'chu-loi' : ''}> · có thể bán {soAm(coTheBan(s.id))}</span>}
                </small>
              </button>
            </li>
          ))}
          {kq.length === 0 && <li className="ghi-chu">Không thấy sản phẩm (hoặc đã có trong đơn).</li>}
        </ul>
      )}
    </div>
  )
}

interface FormProps {
  sanPham: CoId<BanGhi>[]
  xe: CoId<BanGhi>[]
  /** Admin, Điều phối: được gán đơn thẳng vào chuyến đang xếp. */
  duocGan: boolean
  khach: CoId<BanGhi>[]
  dau?: CoId<Don>
  uid: string
  tenToi: string
  xong: (tin: string) => void
  huy: () => void
}

function FormDon({ sanPham, xe, duocGan, khach, dau, uid, tenToi, xong, huy }: FormProps) {
  const homNay = ngayVN()
  const [kh, setKh] = useState<{ id: string; Ten: string; DiaChi: string; SoDienThoai: string | null; GhiChu: string | null } | null>(
    dau ? { id: dau.KhachHangId, Ten: dau.TenKhach, DiaChi: dau.DiaChi, SoDienThoai: dau.SoDienThoai, GhiChu: dau.GhiChuKhach } : null,
  )
  const [ngay, setNgay] = useState(dau?.NgayGiao ?? ngayVN(1))
  // Số lượng + giá theo sản phẩm. Giá điền sẵn giá mặc định, sửa được.
  const [sl, setSl] = useState<Record<string, string>>(() =>
    Object.fromEntries((dau?.Dong ?? []).map((d) => [d.SanPhamId, String(d.SoLuong)])),
  )
  const [gia, setGia] = useState<Record<string, number>>(() =>
    Object.fromEntries((dau?.Dong ?? []).map((d) => [d.SanPhamId, d.DonGia])),
  )
  // Thứ tự sản phẩm đã thêm vào đơn (theo lúc thêm).
  const [daChon, setDaChon] = useState<string[]>(() => (dau?.Dong ?? []).map((d) => d.SanPhamId))
  const [oSlMoi, setOSlMoi] = useState<string | null>(null)
  const [ghiChu, setGhiChu] = useState(dau?.GhiChu ?? '')
  // Xe giao: '' = để điều phối xếp; 'c:<chuyến>' = vào thẳng chuyến; 'x:<xe>' = xe dự kiến.
  const [xeChon, setXeChon] = useState(dau?.XeDuKien ? `x:${dau.XeDuKien.XeId}` : '')
  const [chuyen, setChuyen] = useState<CoId<Chuyen>[]>([])
  useEffect(() => {
    if (!duocGan) return
    return onSnapshot(query(collection(db, 'Chuyen'), where('Ngay', '==', ngay)), (s) =>
      setChuyen(s.docs.map((x) => ({ ...(x.data() as Chuyen), id: x.id }))),
    )
  }, [ngay, duocGan])
  const dsXe = xe.map((x) => ({ id: x.id, BienSo: String(x.BienSo), TenXe: (x.TenXe as string) ?? null }))
  const luaChon = luaChonXe(dsXe, chuyen, duocGan)
  // Lựa chọn cũ không còn: xe vừa có chuyến đang xếp → chuyến đầu của xe đó;
  // còn lại (đổi ngày, chuyến đã khoá) → "để điều phối xếp".
  const xeHien = luaChon.some((o) => o.gt === xeChon)
    ? xeChon
    : xeChon.startsWith('x:')
      ? (luaChon.find((o) => o.gt.startsWith('c:') && chuyen.find((c) => `c:${c.id}` === o.gt)?.XeId === xeChon.slice(2))?.gt ?? '')
      : ''
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  // Có thể bán = tồn − đơn chờ xuất (lib/tonKho.ts). Sửa đơn: cộng lại phần của chính đơn này.
  const tk = useCoTheBan()
  const cuaDau = useMemo(() => tk?.cuaDon(dau) ?? {}, [tk, dau])
  const duocBan = tk ? (id: string) => conChoDon(tk.coTheBan(id), cuaDau[id] ?? 0) : undefined

  // Sản phẩm đã ngưng nhưng có trong đơn cũ vẫn phải hiện để sửa được đơn.
  const dsSp = useMemo(() => {
    const coSan = new Set(sanPham.map((s) => s.id))
    const cu = (dau?.Dong ?? [])
      .filter((d) => !coSan.has(d.SanPhamId))
      .map((d) => ({ id: d.SanPhamId, Ten: d.Ten, DonVi: d.DonVi, CoVo: d.CoVo, GiaBan: d.DonGia }) as CoId<BanGhi>)
    return [...sanPham, ...cu].sort((a, b) => String(a.Ten).localeCompare(String(b.Ten), 'vi'))
  }, [sanPham, dau])

  const spTheoId = new Map(dsSp.map((s) => [s.id, s]))
  const dsDaChon = daChon.map((id) => spTheoId.get(id)).filter((s): s is CoId<BanGhi> => !!s)
  const conLai = sanPham.filter((s) => !daChon.includes(s.id))

  function themSp(id: string) {
    setDaChon((d) => (d.includes(id) ? d : [...d, id]))
    setVuaBo(null)
    setOSlMoi(id)
  }
  // Thêm xong nhảy vào ô số lượng của dòng mới (sau khi dòng đã vẽ ra).
  useEffect(() => {
    if (!oSlMoi) return
    document.getElementById(`sl-${oSlMoi}`)?.focus()
    setOSlMoi(null)
  }, [oSlMoi])
  // Dòng vừa bỏ — giữ lại để bấm "Hoàn tác" nếu bỏ nhầm.
  const [vuaBo, setVuaBo] = useState<{ id: string; ten: string; viTri: number; sl?: string } | null>(null)
  function hoanTac() {
    if (!vuaBo) return
    const { id, viTri, sl: soCu } = vuaBo
    setDaChon((d) => (d.includes(id) ? d : [...d.slice(0, viTri), id, ...d.slice(viTri)]))
    if (soCu !== undefined) setSl((m) => ({ ...m, [id]: soCu }))
    setVuaBo(null)
  }
  function boSp(id: string) {
    setVuaBo({ id, ten: String(spTheoId.get(id)?.Ten ?? ''), viTri: daChon.indexOf(id), sl: sl[id] })
    setDaChon((d) => d.filter((x) => x !== id))
    setSl((m) => {
      const r = { ...m }
      delete r[id]
      return r
    })
  }

  const dong: DongDon[] = dsDaChon
    .map((s) => ({
      SanPhamId: s.id,
      Ten: String(s.Ten),
      DonVi: String(s.DonVi ?? ''),
      CoVo: s.CoVo === true,
      SoLuong: Number(sl[s.id] || 0),
      DonGia: gia[s.id] ?? Number(s.GiaBan ?? 0),
    }))
    .filter((d) => d.SoLuong > 0)

  async function luu() {
    setLoi(null)
    const l = kiemTraDon({ KhachHangId: kh?.id ?? '', NgayGiao: ngay, Dong: dong }, homNay)
    if (l) return setLoi(l)
    setBan(true)
    const xeX = xeHien.startsWith('x:') ? dsXe.find((x) => x.id === xeHien.slice(2)) : undefined
    const xeDuKien = xeX ? { XeId: xeX.id, BienSo: xeX.BienSo } : null
    const du = {
      KhachHangId: kh!.id,
      TenKhach: kh!.Ten,
      DiaChi: kh!.DiaChi,
      SoDienThoai: kh!.SoDienThoai,
      GhiChuKhach: kh!.GhiChu,
      NgayGiao: ngay,
      Dong: dong,
      GhiChu: ghiChu.trim() || null,
      XeDuKien: xeDuKien,
    }
    try {
      let id: string
      let tinXong: string
      if (dau) {
        await suaKemNhatKy('DonHang', dau.id, 'update', {
          ...du,
          SuaLuc: serverTimestamp(),
          SuaBoi: uid,
          SuaDonLuc: serverTimestamp(),
          TenNguoiSua: tenToi,
          SoLanSua: increment(1),
        }, { hanhDong: 'sua', moTa: 'Sửa đơn hàng', ten: `${kh!.Ten} · giao ${du.NgayGiao}`, truoc: dau })
        id = dau.id
        tinXong = `Đã sửa đơn của ${kh!.Ten}`
      } else {
        const ref = await addDoc(collection(db, 'DonHang'), {
          ...du,
          TrangThai: 'Moi',
          ChuyenId: null,
          DongBanDau: dong,
          TaoBoi: uid,
          TenNguoiTao: tenToi,
          TaoLuc: serverTimestamp(),
        })
        id = ref.id
        tinXong = `Đã tạo đơn cho ${kh!.Ten}, giao ${hienNgay(ngay)}`
      }
      if (xeHien.startsWith('c:')) {
        try {
          const nhan = await ganDonVaoChuyen(xeHien.slice(2), [id], uid)
          return xong(`${tinXong}, đã vào chuyến ${nhan}.`)
        } catch (e) {
          return xong(`${tinXong}, nhưng CHƯA vào chuyến được (${e instanceof Error ? e.message : String(e)}). Gán ở tab Điều phối.`)
        }
      }
      xong(xeDuKien ? `${tinXong}. Xe ${xeDuKien.BienSo} chưa có chuyến: đơn sẽ tự vào khi điều phối tạo chuyến cho xe này.` : `${tinXong}.`)
    } catch (e) {
      setLoi((e as { code?: string }).code === 'permission-denied' ? 'Không lưu được: đơn đã được gán xe hoặc bạn không có quyền.' : String(e))
      setBan(false)
    }
  }

  return (
    <section className="the the-rong">
      <h2>{dau ? 'Sửa đơn' : 'Đơn mới'}</h2>
      {kh ? (
        <div className="khach-da-chon">
          <div>
            <strong>{kh.Ten}</strong>
            <small>{[kh.SoDienThoai, kh.DiaChi].filter(Boolean).join(' · ')}</small>
            {kh.GhiChu && <small>📝 {kh.GhiChu}</small>}
          </div>
          <button type="button" className="nut-vien" onClick={() => setKh(null)}>
            Đổi
          </button>
        </div>
      ) : (
        <ChonKhach
          khach={khach}
          chon={(k) =>
            setKh({
              id: k.id,
              Ten: String(k.Ten),
              DiaChi: String(k.DiaChi ?? ''),
              SoDienThoai: (k.SoDienThoai as string) ?? null,
              GhiChu: (k.GhiChu as string) ?? null,
            })
          }
        />
      )}

      <label>
        Ngày giao *
        <input type="date" value={ngay} min={homNay} onChange={(e) => setNgay(e.target.value)} />
      </label>

      <div className="bang-sp">
        {dsDaChon.length > 0 && (
          <div className="bang-sp-dau">
            <span>Sản phẩm</span>
            <span>Số lượng</span>
            <span>Đơn giá (đ)</span>
            <span />
          </div>
        )}
        {dsDaChon.length === 0 && <p className="ghi-chu">Chưa có sản phẩm nào. Gõ tên ở ô bên dưới để thêm.</p>}
        {dsDaChon.map((s) => (
          <div key={s.id} className={'bang-sp-dong' + (Number(sl[s.id] || 0) > 0 ? ' co-sl' : '')}>
            <span>
              {String(s.Ten)}
              <small>{String(s.DonVi ?? '').toLowerCase()}{s.CoVo ? ' · có vỏ' : ''}
                {duocBan && <> · có thể bán <b className={duocBan(s.id) <= 0 ? 'chu-loi' : ''}>{soAm(duocBan(s.id))}</b></>}</small>
            </span>
            <input
              id={`sl-${s.id}`}
              inputMode="numeric"
              aria-label={`Số lượng ${String(s.Ten)}`}
              value={sl[s.id] ?? ''}
              onChange={(e) => setSl({ ...sl, [s.id]: e.target.value.replace(/\D/g, '') })}
              placeholder="0"
            />
            <input
              inputMode="numeric"
              aria-label={`Đơn giá ${String(s.Ten)}`}
              value={dinhDangSo(gia[s.id] ?? Number(s.GiaBan ?? 0))}
              onChange={(e) => {
                const n = docSo(e.target.value)
                setGia({ ...gia, [s.id]: n === null || Number.isNaN(n) ? 0 : n })
              }}
            />
            <button type="button" className="nut-xoa-dong" aria-label={`Bỏ ${String(s.Ten)} khỏi đơn`} title="Bỏ sản phẩm khỏi đơn" onClick={() => boSp(s.id)}>
              <Icon ten="thungrac" co={20} />
            </button>
            {duocBan && (() => {
              const cb = canhBaoLenDon(Number(sl[s.id] || 0), duocBan(s.id), String(s.DonVi ?? '').toLowerCase())
              return cb && <p className="canh-bao-ton" role="status">⚠ {cb}</p>
            })()}
          </div>
        ))}
        {vuaBo && !daChon.includes(vuaBo.id) && (
          <p className="vua-bo" role="status">
            Đã bỏ {vuaBo.ten} khỏi đơn.
            <button type="button" className="nut-vien" onClick={hoanTac}>
              Hoàn tác
            </button>
          </p>
        )}
        {sanPham.length === 0 ? (
          <p className="ghi-chu">Chưa có sản phẩm. Admin thêm ở Danh mục → Sản phẩm.</p>
        ) : (
          <ChonSanPham ds={conLai} them={themSp} coTheBan={duocBan} />
        )}
        <div className="bang-sp-tong">
          Tổng: <strong>{dinhDangSo(tongTien(dong))}đ</strong>
        </div>
      </div>

      {xe.length > 0 && (
        <label>
          Xe giao
          <select value={xeHien} onChange={(e) => setXeChon(e.target.value)}>
            <option value="">— Để điều phối xếp —</option>
            {luaChon.map((o) => (
              <option key={o.gt} value={o.gt}>
                {o.nhan}
              </option>
            ))}
          </select>
          {xeHien.startsWith('x:') && (
            <small className="ghi-chu">Xe này chưa có chuyến ngày {hienNgay(ngay)}. Đơn sẽ tự vào chuyến khi điều phối tạo chuyến cho xe.</small>
          )}
        </label>
      )}

      <label>
        Ghi chú đơn
        <textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Giao trước 9h, thu tiền mặt…" />
      </label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>
          {ban ? 'Đang lưu…' : dau ? 'Lưu thay đổi' : 'Tạo đơn'}
        </button>
        <button className="nut-vien" onClick={huy} disabled={ban}>
          Huỷ
        </button>
      </div>
    </section>
  )
}

/** Chi tiết một đơn (dùng chung cho bảng máy tính và thẻ điện thoại). */
function ChiTietDon({ d, daTra, sua, huy }: { d: CoId<Don>; daTra?: number; sua: () => void; huy: () => void }) {
  return (
    <div className="dong-nv-than">
      <p className="ghi-chu">
        📍 {d.DiaChi}
        {d.SoDienThoai && <> · 📞 <a className="goi" href={`tel:${d.SoDienThoai}`}>{d.SoDienThoai}</a></>}
      </p>
      {d.GhiChuKhach && <p className="ghi-chu">Khách: {d.GhiChuKhach}</p>}
      <table className="bang-chi-tiet">
        <tbody>
          {d.Dong.map((x) => (
            <tr key={x.SanPhamId}>
              <td>{x.Ten}</td>
              <td>× {x.SoLuong}</td>
              <td>{dinhDangSo(x.DonGia)}</td>
              <td>{dinhDangSo(x.SoLuong * x.DonGia)}</td>
            </tr>
          ))}
          <tr className="dong-tong">
            <td colSpan={3}>Tổng</td>
            <td>{dinhDangSo(tongTien(d.Dong))}đ</td>
          </tr>
        </tbody>
      </table>
      {daTra != null && <p className="ghi-chu">Khách đã trả lúc giao: {dinhDangSo(daTra)}đ</p>}
      {d.GhiChu && <p className="ghi-chu">Ghi chú: {d.GhiChu}</p>}
      {d.LyDoHuy && <p className="loi">Lý do huỷ: {d.LyDoHuy}</p>}
      <p className="ghi-chu">Người tạo: {d.TenNguoiTao}</p>
      {d.TrangThai === 'Moi' && (
        <div className="hang-nut">
          <button onClick={sua}>Sửa</button>
          <button className="nut-nguy" onClick={huy}>Huỷ đơn</button>
        </div>
      )}
    </div>
  )
}

const KY_DON: [KyDon, string][] = [['gan', '30 ngày gần đây'], ['homnay', 'Hôm nay'], ['ngaymai', 'Ngày mai'], ['7ngay', '7 ngày qua'], ['thangnay', 'Tháng này'], ['tuychon', 'Tùy chọn']]
const TT_DON = ['Moi', 'DaGan', 'DaGiao', 'KhongGiao', 'Huy'] as const

function khoangKy(ky: KyDon, tuChon: string, denChon: string): { tu: string; den: string } {
  const h = ngayVN()
  switch (ky) {
    case 'gan': return { tu: ngayVN(-30), den: '9999-12-31' }
    case 'homnay': return { tu: h, den: h }
    case 'ngaymai': return { tu: ngayVN(1), den: ngayVN(1) }
    case '7ngay': return { tu: ngayVN(-6), den: h }
    case 'thangnay': return { tu: h.slice(0, 8) + '01', den: h.slice(0, 8) + '31' }
    case 'tuychon': return { tu: tuChon <= denChon ? tuChon : denChon, den: tuChon <= denChon ? denChon : tuChon }
  }
}

export default function DonHang({ uid, tenToi, duocGan }: { uid: string; tenToi: string; duocGan: boolean }) {
  const homNay = ngayVN()
  const [ky, setKy] = useState<KyDon>('gan')
  const [tuChon, setTuChon] = useState(homNay)
  const [denChon, setDenChon] = useState(ngayVN(1))
  const [trangThai, setTrangThai] = useState<string[]>(['Moi', 'DaGan', 'DaGiao', 'KhongGiao'])
  const [tim, setTim] = useState('')
  const [nguoiTao, setNguoiTao] = useState('')
  const [moLoc, setMoLoc] = useState(false)
  const [form, setForm] = useState<'moi' | CoId<Don> | null>(null)
  const [mo, setMo] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const sanPham = useDanhSach('SanPham')
  const khach = useDanhSach('KhachHang')
  const xe = useDanhSach('Xe')
  const { tu, den } = khoangKy(ky, tuChon, denChon)

  // Hai nguồn: (1) MỌI đơn chưa giao, bất kể ngày giao — lỗi cũ là chỉ đọc 1 ngày
  // nên đơn hôm trước chưa giao biến mất; (2) đơn trong kỳ (kể cả đã giao / huỷ).
  const { ds: choGiao, loi: loi1 } = useNghe<Don>(() => query(collection(db, 'DonHang'), where('TrangThai', 'in', [...CHUA_GIAO])), [])
  const { ds: trongKy, loi: loi2 } = useNghe<Don>(() => query(collection(db, 'DonHang'), where('NgayGiao', '>=', tu), where('NgayGiao', '<=', den)), [tu, den])
  const tuPhieu = tu < '2000' ? '2000-01-01' : tu
  const { ds: phieu } = useNghe<{ DonId?: string | null; TT: { TienMat: number; ChuyenKhoan: number } }>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tuPhieu)), [tuPhieu])
  const daTra = useMemo(() => daTraTheoDon(phieu ?? []), [phieu])
  const tatCa = useMemo(() => gopDon(choGiao, trongKy), [choGiao, trongKy])
  const dsNguoiTao = [...new Set(tatCa.map((d) => d.TenNguoiTao))].sort((a, b) => a.localeCompare(b, 'vi'))
  const hien = locDon(tatCa, { tu, den, giuChuaGiao: ky === 'gan', trangThai, tim, nguoiTao }, homNay)
  const daTai = choGiao != null && trongKy != null
  const conHieuLuc = hien.filter((d) => d.TrangThai !== 'Huy')
  const tongCan = conHieuLuc.reduce((s, d) => s + tongTien(d.Dong), 0)
  const tongDaTra = conHieuLuc.reduce((s, d) => s + (daTra[d.id] ?? 0), 0)
  const soChuaGiao = hien.filter((d) => (CHUA_GIAO as readonly string[]).includes(d.TrangThai)).length
  const soQuaHan = hien.filter((d) => quaHan(d, homNay)).length
  // Tổng số lượng theo sản phẩm của đơn chưa giao — điều phối nhìn để biết cần bao nhiêu hàng.
  const tongSp = new Map<string, number>()
  for (const d of hien) if ((CHUA_GIAO as readonly string[]).includes(d.TrangThai)) for (const x of d.Dong) tongSp.set(x.Ten, (tongSp.get(x.Ten) ?? 0) + x.SoLuong)
  const doiTT = (t: string) => setTrangThai((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))

  async function huyDon(d: CoId<Don>) {
    const lyDo = prompt(`Huỷ đơn của ${d.TenKhach}? Nhập lý do:`)
    if (lyDo === null) return
    if (!lyDo.trim()) return setTin('Huỷ đơn cần có lý do.')
    try {
      await suaKemNhatKy('DonHang', d.id, 'update', { TrangThai: 'Huy', LyDoHuy: lyDo.trim(), SuaLuc: serverTimestamp(), SuaBoi: uid },
        { hanhDong: 'huy', moTa: 'Huỷ đơn hàng', ten: `${d.TenKhach} · giao ${d.NgayGiao}`, truoc: d, lyDo: lyDo.trim() })
      setTin(`Đã huỷ đơn của ${d.TenKhach}.`)
      setMo(null)
    } catch {
      setTin('Không huỷ được: đơn đã được gán xe.')
    }
  }

  if (form)
    return (
      <div className="man">
        <FormDon
          sanPham={sanPham}
          xe={xe}
          duocGan={duocGan}
          khach={khach}
          dau={form === 'moi' ? undefined : form}
          uid={uid}
          tenToi={tenToi}
          xong={(t) => {
            setTin(t)
            setForm(null)
          }}
          huy={() => setForm(null)}
        />
      </div>
    )

  const nhanTT = (d: CoId<Don>) => quaHan(d, homNay)
    ? <span className="nhan-tt tt-KhongGiao">Quá hạn · {TEN_TRANG_THAI_DON[d.TrangThai]}</span>
    : <span className={'nhan-tt tt-' + d.TrangThai}>{TEN_TRANG_THAI_DON[d.TrangThai]}</span>
  const chiTiet = (d: CoId<Don>) => <ChiTietDon d={d} daTra={daTra[d.id]} sua={() => { setForm(d); setTin(null) }} huy={() => huyDon(d)} />

  return (
    <div className="man man-rong hh dh">
      <aside className={'hh-loc' + (moLoc ? '' : ' dh-gon')}>
        <section className="the the-rong dh-tim-hang">
          <label className="hh-tim">
            <span className="an-chu">Tìm đơn</span>
            <input type="search" placeholder="Tên khách, SĐT, địa chỉ" value={tim} onChange={(e) => setTim(e.target.value)} />
          </label>
          <button className="nut-vien dh-nut-loc" aria-expanded={moLoc} onClick={() => setMoLoc(!moLoc)}>Bộ lọc{moLoc ? ' ▴' : ' ▾'}</button>
        </section>
        <section className="the the-rong">
          <h3>Ngày giao</h3>
          {KY_DON.map(([m, ten]) => (
            <label key={m} className="hh-chon">
              <input type="radio" name="dh-ky" checked={ky === m} onChange={() => setKy(m)} />
              <span>{ten}</span>
            </label>
          ))}
          {ky === 'tuychon' && (
            <div className="hang-ngay-2">
              <input type="date" value={tuChon} onChange={(e) => e.target.value && setTuChon(e.target.value)} aria-label="Từ ngày" />
              <input type="date" value={denChon} onChange={(e) => e.target.value && setDenChon(e.target.value)} aria-label="Đến ngày" />
            </div>
          )}
          {ky === 'gan' && <p className="ghi-chu dh-goi-y">Đơn chưa giao luôn hiện, kể cả ngày giao cũ hơn.</p>}
        </section>
        <section className="the the-rong">
          <h3>Trạng thái</h3>
          {TT_DON.map((t) => (
            <label key={t} className="hh-chon">
              <input type="checkbox" checked={trangThai.includes(t)} onChange={() => doiTT(t)} />
              <span>{TEN_TRANG_THAI_DON[t]}</span>
              <small>{tatCa.filter((d) => d.TrangThai === t && ((d.NgayGiao >= tu && d.NgayGiao <= den) || (ky === 'gan' && (CHUA_GIAO as readonly string[]).includes(t)))).length}</small>
            </label>
          ))}
        </section>
        {dsNguoiTao.length > 1 && (
          <section className="the the-rong">
            <h3>Người tạo</h3>
            <select value={nguoiTao} onChange={(e) => setNguoiTao(e.target.value)} aria-label="Người tạo">
              <option value="">Tất cả</option>
              {dsNguoiTao.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </section>
        )}
      </aside>

      <section className="the the-rong hh-bang">
        <div className="tq-dau">
          <h2>Đặt hàng <small className="ghi-chu">· {hien.length} đơn{soChuaGiao ? ` · ${soChuaGiao} chưa giao` : ''}</small></h2>
          <button className="dh-tao" onClick={() => { setForm('moi'); setTin(null) }}>+ Đặt hàng</button>
        </div>
        {tin && <p className="tin-tot" role="status">{tin}</p>}
        {soQuaHan > 0 && <p className="loi">⚠ {soQuaHan} đơn đã qua ngày giao mà chưa giao — gán xe lại hoặc huỷ.</p>}
        {tongSp.size > 0 && <p className="ghi-chu">Hàng cần cho đơn chưa giao: {[...tongSp].map(([t, n]) => `${t}: ${n}`).join(' · ')}</p>}
        {(loi1 || loi2) && <p className="loi">{loi1 ?? loi2}</p>}
        {!daTai && !(loi1 || loi2) && <p>Đang tải…</p>}
        {daTai && hien.length === 0 && <p className="ghi-chu">Không có đơn nào khớp bộ lọc.</p>}

        {hien.length > 0 && (
          <div className="bang-cuon chi-may-tinh">
            <table className="bang-bc dh-tb">
              <thead>
                <tr><th>Ngày giao</th><th>Thời gian tạo</th><th>Khách hàng</th><th>Hàng</th><th>Xe</th><th>Khách cần trả</th><th>Khách đã trả</th><th>Trạng thái</th><th>Người tạo</th></tr>
              </thead>
              <tbody>
                <tr className="hh-tong"><td colSpan={5} /><td>{dinhDangSo(tongCan)}</td><td>{dinhDangSo(tongDaTra)}</td><td colSpan={2} /></tr>
                {hien.map((d) => {
                  const tra = daTra[d.id]
                  const can = tongTien(d.Dong)
                  return [
                    <tr key={d.id} className={'dh-dong' + (mo === d.id ? ' dang-mo' : '') + (d.TrangThai === 'Huy' ? ' hh-ngung' : '')} onClick={() => setMo(mo === d.id ? null : d.id)}
                      tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setMo(mo === d.id ? null : d.id)} aria-expanded={mo === d.id}>
                      <td>{hienNgay(d.NgayGiao)}</td>
                      <td>{(d as { TaoLuc?: { toDate(): Date } }).TaoLuc?.toDate().toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) ?? ''}</td>
                      <td><b>{d.TenKhach}</b>{d.SoDienThoai && <small>{d.SoDienThoai}</small>}</td>
                      <td className="dh-hang">{tomTatDong(d.Dong)}</td>
                      <td>{d.XeGan ?? (d.XeDuKien && d.TrangThai === 'Moi' ? <small>dự kiến {d.XeDuKien.BienSo}</small> : '')}</td>
                      <td>{dinhDangSo(can)}</td>
                      <td className={tra != null && tra !== can ? 'so-am' : ''}>{tra != null ? dinhDangSo(tra) : d.TrangThai === 'DaGiao' ? '0' : ''}</td>
                      <td>{nhanTT(d)}</td>
                      <td>{d.TenNguoiTao}</td>
                    </tr>,
                    mo === d.id && <tr key={d.id + '-ct'} className="dong-mo-rong"><td colSpan={9}>{chiTiet(d)}</td></tr>,
                  ]
                })}
              </tbody>
            </table>
          </div>
        )}

        <ul className="ds-nv chi-dien-thoai">
          {hien.map((d) => (
            <li key={d.id} className={'dong-nv' + (d.TrangThai === 'Huy' ? ' da-ngung' : '')}>
              <button className="dong-nv-dau" onClick={() => setMo(mo === d.id ? null : d.id)} aria-expanded={mo === d.id}>
                <span>
                  <strong>{d.TenKhach}</strong>
                  <small>Giao {hienNgay(d.NgayGiao)} · {tomTatDong(d.Dong)} · {dinhDangSo(tongTien(d.Dong))}đ</small>
                  {d.XeGan && <small>🚚 {d.XeGan}</small>}
                  {!d.XeGan && d.XeDuKien && d.TrangThai === 'Moi' && <small>🚚 Dự kiến xe {d.XeDuKien.BienSo}</small>}
                </span>
                {nhanTT(d)}
              </button>
              {mo === d.id && chiTiet(d)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
