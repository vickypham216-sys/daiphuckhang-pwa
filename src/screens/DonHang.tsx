// Màn Đơn hàng — Sales (và Admin, Điều phối) nhập đơn cho ngày giao.
import LichSuDon, { NhanDaSua, chuDaSua } from '../components/LichSuDon'
import { soSanh as soSanhNK } from '../../functions/src/nhatKyLogic'
import GhiChuThem from '../components/GhiChuThem'
import { DONG_CONG_TY } from '../lib/congTy'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { addDoc, collection, doc, setDoc, increment, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { db } from '../lib/firebase'
import { goi } from '../lib/goiMayChu'
import { dinhDangSo, docSo } from '../lib/so'
import { useCoTheBan } from '../lib/dungTonKho'
import { canhBaoLenDon, conChoDon } from '../lib/tonKho'
import {
  TEN_TRANG_THAI_DON,
  hienNgay,
  kiemTraDon,
  LUI_NGAY_TOI_DA,
  ngayVN,
  tomTatDong,
  tongTien,
  diemGiaoCua,
  DIEM_GIAO_TOI_DA,
  type DonHang as Don,
  type DongDon,
} from '../lib/donHang'
import { FormBanGhi, boDau, taoKhach, type BanGhi } from './DanhMuc'
import { KHACH_HANG, SAN_PHAM } from './cauHinhDanhMuc'
import { coNoiDung, docNhap, ghiNhap, xoaNhap } from '../lib/nhapDon'
import { useQuyen } from '../lib/quyen'
import { luaChonXe, type Chuyen } from '../lib/dieuPhoi'
import { ganDonVaoChuyen, themDonDangChay } from '../lib/ganDon'
import { Icon } from '../components/BieuTuong'
import { useNghe, useNgheMot } from '../lib/nghe'
import { soVoiHienTai, xemDonChep, xoaDonChep } from '../lib/chepDon'
import { chepChu, chuDonHang } from '../lib/chuHoaDon'
import ChonDiemCu from '../components/ChonDiemCu'
import DsDiemGiao from '../components/DsDiemGiao'
import { taiXlsx } from '../lib/xuatExcel'
import { laLoiMatMang, taoCoMa } from '../lib/maSo'
import { DS_PTTT, TEN_PTTT, ptttHienThi, ptttTheoDon, type PTTT, CHUA_GIAO, TEN_LOC_TRA, khopTra, type LocTra, daTraTheoDon, giaoTheoDon, gopDon, locDon, quaHan, soNgayCho, type KyDon } from '../lib/dsDon'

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

/** Popup "Thêm khách hàng" ngay trong form đơn (mẫu KiotViet, 09/12/2026). */
function ThemKhachNhanh({ tenDau, khach, uid, xong, dong }: { tenDau: string; khach: CoId<BanGhi>[]; uid: string; xong: (k: CoId<BanGhi>) => void; dong: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [dong])
  return (
    <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && dong()}>
      <div className="hop" role="dialog" aria-modal="true" aria-labelledby="tk-tieu-de">
        <div className="hop-dau">
          <h2 id="tk-tieu-de">Thêm khách hàng</h2>
          <button type="button" className="hop-dong" aria-label="Đóng" onClick={dong}>✕</button>
        </div>
        <FormBanGhi ch={KHACH_HANG} dau={/^[\d\s.+-]{6,}$/.test(tenDau) ? { SoDienThoai: tenDau.replace(/[\s.-]/g, '') } : { Ten: tenDau }} tatCa={khach} nutLuu="Lưu và chọn khách" huy={dong} dungLai={(k) => xong(k as CoId<BanGhi>)}
          luu={async (du) => {
            const { id } = await taoKhach(du, khach, uid)
            xong({ ...(du as BanGhi), id })
          }} />
      </div>
    </div>
  )
}

function ChonKhach({ khach, chon, uid, duocThem }: { khach: CoId<BanGhi>[]; chon: (k: CoId<BanGhi>) => void; uid: string; duocThem: boolean }) {
  const [tim, setTim] = useState('')
  const [moThem, setMoThem] = useState(false)
  const q = boDau(tim.trim())
  const kq = q
    ? khach.filter((k) => boDau(`${String(k.MaKH ?? '')} ${String(k.Ten)} ${String(k.SoDienThoai ?? '')} ${String(k.DiaChi ?? '')}`).includes(q)).slice(0, 8)
    : []
  return (
    <div className="chon-khach">
      <div className="chon-khach-hang">
        <label>
          Khách hàng *
          <span className="o-tim-them">
            <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Gõ mã, tên, số điện thoại hoặc địa chỉ" autoFocus />
            {duocThem && <button type="button" className="nut-them-khach" onClick={() => setMoThem(true)} aria-label="Thêm khách hàng mới" title="Thêm khách hàng mới (không cần vào mục Khách hàng)">+</button>}
          </span>
        </label>
      </div>
      {q && (
        <ul className="ds-goi-y">
          {kq.map((k) => (
            <li key={k.id}>
              <button type="button" onClick={() => chon(k)}>
                <strong>{String(k.Ten)}</strong>
                <small>{[k.MaKH, k.SoDienThoai, k.DiaChi].filter(Boolean).join(' · ')}</small>
              </button>
            </li>
          ))}
          {kq.length === 0 && !duocThem && <li className="ghi-chu">Không thấy khách. Nhờ người có quyền Khách hàng thêm.</li>}
          {duocThem && (
            <li className="goi-y-them">
              <button type="button" onClick={() => setMoThem(true)}>
                <strong>+ Thêm khách mới “{tim.trim()}”</strong>
                <small>{kq.length === 0 ? 'Không thấy khách này — tạo mới và chọn luôn' : 'Không phải các khách trên? Tạo mới'}</small>
              </button>
            </li>
          )}
        </ul>
      )}
      {moThem && <ThemKhachNhanh tenDau={tim.trim()} khach={khach} uid={uid} dong={() => setMoThem(false)} xong={(k) => { setMoThem(false); chon(k) }} />}
    </div>
  )
}

// Khớp khi MỌI từ gõ vào đều có trong tên (không dấu): "kiem up" → "Lavie Kiềm Úp 19L".
const soAm = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))

export function khopTen(ten: string, tim: string) {
  const t = boDau(ten)
  return boDau(tim).split(/\s+/).filter(Boolean).every((w) => t.includes(w))
}

/** Popup "Thêm sản phẩm" ngay trong form đơn (14/12/2026) — không phải rời đơn sang Danh mục. */
function ThemSpNhanh({ tenDau, tatCa, uid, xong, dong }: { tenDau: string; tatCa: CoId<BanGhi>[]; uid: string; xong: (id: string) => void; dong: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [dong])
  return (
    <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && dong()}>
      <div className="hop" role="dialog" aria-modal="true" aria-labelledby="tsp-tieu-de">
        <div className="hop-dau">
          <h2 id="tsp-tieu-de">Thêm sản phẩm</h2>
          <button type="button" className="hop-dong" aria-label="Đóng" onClick={dong}>✕</button>
        </div>
        <FormBanGhi ch={SAN_PHAM} dau={{ ...(SAN_PHAM.macDinh ?? {}), Ten: tenDau }} tatCa={tatCa} nutLuu="Lưu và thêm vào đơn" huy={dong}
          luu={async (du) => {
            const ref = await addDoc(collection(db, 'SanPham'), { ...du, TrangThai: 'Active', TaoLuc: serverTimestamp(), TaoBoi: uid })
            xong(ref.id)
          }} />
      </div>
    </div>
  )
}

function ChonSanPham({ ds, tatCa, them, coTheBan, uid, duocThem }: {
  ds: CoId<BanGhi>[]; tatCa: CoId<BanGhi>[]; them: (id: string) => void; coTheBan?: (id: string) => number; uid: string; duocThem: boolean
}) {
  const [tim, setTim] = useState('')
  const [moThem, setMoThem] = useState(false)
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
          {kq.length === 0 && !duocThem && <li className="ghi-chu">Không thấy sản phẩm (hoặc đã có trong đơn). Nhờ người có quyền Sản phẩm thêm.</li>}
          {duocThem && (
            <li className="goi-y-them">
              <button type="button" onClick={() => setMoThem(true)}>
                <strong>+ Thêm sản phẩm mới “{q}”</strong>
                <small>{kq.length === 0 ? 'Chưa có mã hàng này — tạo mới và thêm luôn vào đơn' : 'Không phải các hàng trên? Tạo mới'}</small>
              </button>
            </li>
          )}
        </ul>
      )}
      {duocThem && !q && <button type="button" className="nut-lien fd-them-sp" onClick={() => setMoThem(true)}>+ Sản phẩm mới chưa có trong danh mục</button>}
      {moThem && <ThemSpNhanh tenDau={q} tatCa={tatCa} uid={uid} dong={() => setMoThem(false)} xong={(id) => { setMoThem(false); setTim(''); them(id) }} />}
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
  /** Sao chép: lấy khách + hàng của `dau` làm đơn MỚI (không sửa đơn cũ). */
  saoChep?: boolean
  uid: string
  tenToi: string
  /** Tin của đơn vừa tạo (khi bấm "Tạo & lên đơn khác"). */
  tinTruoc?: string | null
  /** `tiep` = tạo xong mở ngay form đơn mới. */
  xong: (tin: string, tiep?: boolean) => void
  huy: () => void
  /** Đóng form nhưng GIỮ nháp (nút "Lưu tạm" / ✕). */
  luuTam?: () => void
  /** Bỏ nháp đang khôi phục, mở form trống. */
  lamLai?: () => void
}

function FormDon({ sanPham, xe, duocGan, khach, dau, saoChep, uid, tenToi, tinTruoc, xong, huy, luuTam, lamLai }: FormProps) {
  const laSua = !!dau && !saoChep
  // Sửa đơn ĐÃ GÁN XE (chuyến chưa xuất kho, 17/12/2026): giữ nguyên ngày, xe, chuyến.
  const suaDaGan = laSua && dau?.TrangThai === 'DaGan'
  const chuyenDon = useNgheMot<{ TrangThai: string; BienSo: string; SoChuyen: number }>(() => (suaDaGan && dau?.ChuyenId ? doc(db, 'Chuyen', dau.ChuyenId) : null), [suaDaGan, dau?.ChuyenId])
  const chuyenDangChay = !!chuyenDon && ['DaXuatKho', 'DangGiao'].includes(chuyenDon.TrangThai)
  // Đơn MỚI (không sửa, không chép): tiếp tục nháp đã lưu trên máy nếu có.
  const coNhap = !dau
  const [nhap] = useState(() => (coNhap ? docNhap(uid) : null))
  const homNay = ngayVN()
  const { co } = useQuyen()
  const [kh, setKh] = useState<{ id: string; Ten: string; DiaChi: string; SoDienThoai: string | null; GhiChu: string | null } | null>(
    dau ? !dau.KhachHangId ? null : { id: dau.KhachHangId, Ten: dau.TenKhach, DiaChi: dau.DiaChi, SoDienThoai: dau.SoDienThoai, GhiChu: dau.GhiChuKhach } : nhap?.kh ?? null,
  )
  const [ngayTaoDon, setNgayTaoDon] = useState(dau && !saoChep ? ngayTao(dau) ?? homNay : homNay)
  const [ngay, setNgay] = useState(dau && !saoChep ? dau.NgayGiao : nhap && nhap.ngay >= homNay ? nhap.ngay : ngayVN(1))
  // Số lượng + giá theo sản phẩm. Giá điền sẵn giá mặc định, sửa được.
  const [sl, setSl] = useState<Record<string, string>>(() =>
    nhap ? nhap.sl : Object.fromEntries((dau?.Dong ?? []).map((d) => [d.SanPhamId, String(d.SoLuong)])),
  )
  const [gia, setGia] = useState<Record<string, number>>(() =>
    nhap ? nhap.gia : Object.fromEntries((dau?.Dong ?? []).map((d) => [d.SanPhamId, d.DonGia])),
  )
  // Thứ tự sản phẩm đã thêm vào đơn (theo lúc thêm).
  const [daChon, setDaChon] = useState<string[]>(() => nhap ? nhap.daChon : (dau?.Dong ?? []).map((d) => d.SanPhamId))
  const [oSlMoi, setOSlMoi] = useState<string | null>(null)
  const [ghiChu, setGhiChu] = useState(dau?.GhiChu ?? nhap?.ghiChu ?? '')
  const [pttt, setPttt] = useState<PTTT | ''>(dau?.ThanhToanDuKien ?? (nhap?.pttt as PTTT | '' | undefined) ?? '')
  // Giao hộ (17/12/2026): đại lý đặt, giao tới khách của đại lý — công nợ vẫn của đại lý.
  // Giao nhiều điểm: một đơn tổng của đại lý + danh sách điểm giao (người nhận, địa chỉ, hàng).
  type ODiem = { Ten: string; SoDienThoai: string; DiaChi: string; Hang: string }
  const diemTrong: ODiem = { Ten: '', SoDienThoai: '', DiaChi: '', Hang: '' }
  const [diem, setDiem] = useState<ODiem[]>(() => !dau ? nhap?.diem ?? [] : diemGiaoCua(dau).map((x) => ({ Ten: x.Ten, SoDienThoai: x.SoDienThoai ?? '', DiaChi: x.DiaChi, Hang: x.Hang ?? '' })))
  const suaDiem = (i: number, o: Partial<ODiem>) => setDiem(diem.map((x, j) => (j === i ? { ...x, ...o } : x)))
  /** Thêm điểm cũ: điền vào điểm còn trống đầu tiên, hết chỗ trống thì thêm điểm mới. Hàng để trống cho người lên đơn ghi. */
  const themDiemCu = (x: { Ten: string; SoDienThoai: string | null; DiaChi: string }) => setDiem((ds) => {
    const o = { Ten: x.Ten, SoDienThoai: x.SoDienThoai ?? '', DiaChi: x.DiaChi }
    const i = ds.findIndex((y) => !y.Ten.trim() && !y.DiaChi.trim() && !y.SoDienThoai.trim())
    return i >= 0 ? ds.map((y, j) => (j === i ? { ...y, ...o } : y)) : ds.length < DIEM_GIAO_TOI_DA ? [...ds, { ...o, Hang: '' }] : ds
  })
  // Xe giao: '' = để điều phối xếp; 'c:<chuyến>' = vào thẳng chuyến; 'x:<xe>' = xe dự kiến.
  const [xeChon, setXeChon] = useState(dau?.XeDuKien && !saoChep ? `x:${dau.XeDuKien.XeId}` : nhap?.xeChon ?? '')
  // Tự lưu nháp mỗi lần đổi (chỉ đơn mới). Rỗng → xoá nháp.
  useEffect(() => {
    if (!coNhap) return
    const d = { kh, ngay, sl, gia, daChon, ghiChu, pttt, xeChon, diem, luc: Date.now() }
    if (coNoiDung(d)) ghiNhap(uid, d)
    else xoaNhap(uid)
  }, [coNhap, uid, kh, ngay, sl, gia, daChon, ghiChu, pttt, xeChon, diem])
  const coGiDo = coNoiDung({ kh, daChon })
  function huyNhap() {
    if (coNhap && coGiDo && !confirm('Bỏ đơn đang nhập? (Muốn giữ lại để làm tiếp thì bấm "Lưu tạm".)')) return
    if (coNhap) xoaNhap(uid)
    huy()
  }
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
  const cuaDau = useMemo(() => (laSua ? tk?.cuaDon(dau) ?? {} : {}), [tk, dau, laSua])
  const duocBan = tk ? (id: string) => conChoDon(tk.coTheBan(id), cuaDau[tk.idTon(id)] ?? 0) : undefined
  // Hàng KM tồn chung: cảnh báo theo TỔNG các dòng cùng tồn (30 Lavie + 3 KM = 33).
  const soCungTon = (id: string) => (tk ? Object.entries(sl).filter(([k]) => tk.idTon(k) === tk.idTon(id)).reduce((t, [, v]) => t + Number(v || 0), 0) : Number(sl[id] || 0))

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

  async function luu(tiep = false) {
    setLoi(null)
    const l = kiemTraDon({ KhachHangId: kh?.id ?? '', NgayGiao: ngay, Dong: dong }, homNay)
    if (l) return setLoi(l)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayTaoDon) || ngayTaoDon > homNay) return setLoi('Ngày tạo đơn không hợp lệ (không được sau hôm nay).')
    if (ngay < ngayTaoDon) return setLoi(`Ngày giao (${hienNgay(ngay)}) trước ngày tạo đơn (${hienNgay(ngayTaoDon)}).`)
    const diemLuu = diem.filter((x) => x.Ten.trim() || x.DiaChi.trim() || x.Hang.trim())
    if (diemLuu.some((x) => !x.Ten.trim() || !x.DiaChi.trim())) return setLoi('Điểm giao: mỗi điểm cần tên người nhận và địa chỉ.')
    setBan(true)
    const xeX = !suaDaGan && xeHien.startsWith('x:') ? dsXe.find((x) => x.id === xeHien.slice(2)) : undefined
    const xeDuKien = suaDaGan ? dau?.XeDuKien ?? null : xeX ? { XeId: xeX.id, BienSo: xeX.BienSo } : null
    // Đơn cũ (bản một điểm) có thể đã đè địa chỉ đại lý — lấy lại từ danh sách khách.
    const goc = khach.find((k) => k.id === kh!.id)
    const du = {
      KhachHangId: kh!.id,
      TenKhach: kh!.Ten,
      DiaChi: goc ? String(goc.DiaChi ?? '') : kh!.DiaChi,
      SoDienThoai: goc ? (goc.SoDienThoai as string) ?? null : kh!.SoDienThoai ?? null,
      DiemGiao: diemLuu.length ? diemLuu.map((x) => ({ Ten: x.Ten.trim().slice(0, 80), SoDienThoai: x.SoDienThoai.replace(/[^\d+]/g, '') || null, DiaChi: x.DiaChi.trim().slice(0, 200), Hang: x.Hang.trim().slice(0, 120) || null })) : null,
      GiaoHo: null,
      GhiChuKhach: kh!.GhiChu ?? null,
      NgayGiao: ngay,
      NgayTao: ngayTaoDon,
      Dong: dong,
      GhiChu: ghiChu.trim() || null,
      XeDuKien: xeDuKien,
      ThanhToanDuKien: pttt || null,
    }
    try {
      let id: string
      let tinXong: string
      if (dau && laSua && JSON.stringify(du.Dong) === JSON.stringify(dau.Dong) && soSanhNK(dau as unknown as Record<string, unknown>, du).length === 0) {
        // Bấm lưu mà không đổi gì: không ghi, đơn không bị mang dấu "Đã sửa".
        id = dau.id
        tinXong = `Đơn của ${kh!.Ten} không có gì thay đổi`
      } else if (dau && laSua) {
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
        const ref = doc(collection(db, 'DonHang'))
        const moi = (ma: string | null) => ({
          ...du,
          MaDon: ma,
          TrangThai: 'Moi',
          ChuyenId: null,
          DongBanDau: dong,
          TaoBoi: uid,
          TenNguoiTao: tenToi,
          TaoLuc: serverTimestamp(),
        })
        // Mã DH tự tăng cần mạng (transaction). Mất mạng → vẫn lưu đơn, chưa có mã.
        let ma: string | null = null
        try {
          ma = await taoCoMa('DonHang', ref, moi)
        } catch (e) {
          if (!laLoiMatMang(e)) throw e
          await setDoc(ref, moi(null))
        }
        id = ref.id
        tinXong = `Đã tạo đơn ${ma ?? '(chưa có mã — mất mạng)'} cho ${kh!.Ten}, giao ${hienNgay(ngay)}`
      }
      if (!suaDaGan && /^[cg]:/.test(xeHien)) {
        try {
          if (xeHien.startsWith('g:')) {
            const kq = await themDonDangChay(xeHien.slice(2), [id], true)
            return xong(`${tinXong}, đã thêm vào chuyến đang giao ${kq.Nhan}. Báo tài xế mở app để thấy đơn.${kq.canhBao.length ? ` ⚠ Sổ kho thiếu: ${kq.canhBao.join('; ')}.` : ''}`, tiep)
          }
          const nhan = await ganDonVaoChuyen(xeHien.slice(2), [id], uid)
          return xong(`${tinXong}, đã vào chuyến ${nhan}.`, tiep)
        } catch (e) {
          return xong(`${tinXong}, nhưng CHƯA vào chuyến được (${e instanceof Error ? e.message : String(e)}). Gán ở tab Điều phối.`, tiep)
        }
      }
      xong(xeDuKien ? `${tinXong}. Xe ${xeDuKien.BienSo} chưa có chuyến: đơn sẽ tự vào khi điều phối tạo chuyến cho xe này.` : `${tinXong}.`, tiep)
    } catch (e) {
      setLoi((e as { code?: string }).code === 'permission-denied' ? 'Không lưu được: đơn đã được gán xe hoặc bạn không có quyền.' : String(e))
      setBan(false)
    }
  }

  // Ctrl/⌘ + Enter = lưu đơn.
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !ban) { e.preventDefault(); void luu() }
    }
    window.addEventListener('keydown', phim)
    return () => window.removeEventListener('keydown', phim)
  })

  // Khách đã chọn: công nợ. (Bỏ "Lặp lại đơn" — Vicky 17/12/2026.)
  const [no, setNo] = useState<{ NoTien?: number; NoVo?: Record<string, number> } | null>(null)
  useEffect(() => {
    setNo(null)
    if (!kh) return
    return onSnapshot(doc(db, 'CongNoKhach', kh.id), (x) => setNo(x.data() ?? {}), () => setNo(null))
  }, [kh])
  const noVo = Object.values(no?.NoVo ?? {}).reduce((t, n) => t + n, 0)
  // Đơn chép: nhắc giá cũ khác giá hiện tại / hàng, khách đã ngưng (danh mục tải xong mới so).
  const soCu = saoChep && sanPham.length > 0 ? soVoiHienTai(dong, sanPham) : null
  const khNgung = !!saoChep && !!kh && khach.length > 0 && !khach.some((k) => k.id === kh.id)
  const tongSl = dong.reduce((t, d) => t + d.SoLuong, 0)
  const ngayNhanh: [string, string][] = [[ngayVN(-1), 'Hôm qua'], [ngayVN(0), 'Hôm nay'], [ngayVN(1), 'Ngày mai'], [ngayVN(2), 'Ngày kia']]

  return (
    <section className="the the-rong fd">
      <div className="fd-dau">
        <h2>{laSua ? `Sửa đơn ${dau?.MaDon ?? ''}` : saoChep ? `Đơn mới (chép từ ${dau?.MaDon ?? dau?.TenKhach})` : 'Đơn mới'}</h2>
        <button type="button" className="nut-chu fd-dong" onClick={coNhap && luuTam ? luuTam : huy} disabled={ban} aria-label={coNhap ? 'Đóng (giữ nháp)' : 'Đóng'} title={coNhap ? 'Đóng — đơn đang nhập được giữ lại' : undefined}>✕</button>
      </div>
      {tinTruoc && <p className="tin-tot" role="status">✔ {tinTruoc}</p>}
      {soCu && (soCu.lechGia.length > 0 || soCu.ngung.length > 0 || khNgung) && (
        <div className="fd-nhap" role="status">
          <span>
            {khNgung && <>⚠ Khách này đã ngưng.<br /></>}
            {soCu.ngung.length > 0 && <>⚠ Đã ngưng bán: {soCu.ngung.map((d) => d.Ten).join(', ')}.<br /></>}
            {soCu.lechGia.length > 0 && <>Đang dùng giá cũ, khác giá bán hiện tại: {soCu.lechGia.map((d) => `${d.Ten} ${dinhDangSo(d.DonGia)}đ (nay ${dinhDangSo(d.giaMoi)}đ)`).join(', ')}.</>}
          </span>
          {soCu.lechGia.length > 0 && <button type="button" className="nut-lien" onClick={() => setGia((g) => ({ ...g, ...Object.fromEntries(soCu.lechGia.map((d) => [d.SanPhamId, d.giaMoi])) }))}>Dùng giá hiện tại</button>}
        </div>
      )}
      {nhap && coNoiDung(nhap) && (
        <p className="fd-nhap" role="status">
          <span>↺ Đang tiếp tục đơn nhập dở (lưu lúc {new Date(nhap.luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} {hienNgay(new Date(nhap.luc + 7 * 3600_000).toISOString().slice(0, 10))}).</span>
          {lamLai && <button type="button" className="nut-lien" onClick={() => { if (confirm('Bỏ đơn nhập dở và làm đơn mới từ đầu?')) lamLai() }}>Bỏ nháp, làm mới</button>}
        </p>
      )}
      <div className="fd-luoi">
        <div className="fd-chinh">
          <div className="fd-khoi">
            {kh ? (
              <div className="khach-da-chon">
                <div>
                  <strong>{kh.Ten}</strong>
                  {(() => { const g = khach.find((k) => k.id === kh.id); return <small>{(g ? [g.SoDienThoai, g.DiaChi] : [kh.SoDienThoai, kh.DiaChi]).filter(Boolean).join(' · ')}</small> })()}
                  {kh.GhiChu && <small>📝 {kh.GhiChu}</small>}
                  {no && ((no.NoTien ?? 0) > 0 || noVo > 0) && (
                    <small className="fd-no">Đang nợ {(no.NoTien ?? 0) > 0 ? `${dinhDangSo(no.NoTien)}đ` : ''}{(no.NoTien ?? 0) > 0 && noVo > 0 ? ' · ' : ''}{noVo > 0 ? `${noVo} vỏ` : ''}</small>
                  )}
                </div>
                <button type="button" className="nut-vien" onClick={() => setKh(null)}>Đổi</button>
              </div>
            ) : null}
            {kh ? (
              <div className="fd-giaoho">
                <label className="fd-giaoho-bat">
                  <input type="checkbox" checked={diem.length > 0} onChange={(e) => setDiem(e.target.checked ? [{ ...diemTrong }, { ...diemTrong }] : [])} />
                  <span>🚚 Giao hộ nhiều điểm cho khách của {kh.Ten} <small>(một đơn tổng — tiền, vỏ thu ở các điểm đều tính công nợ cho {kh.Ten})</small></span>
                </label>
                {diem.length > 0 && <ChonDiemCu khachId={kh.id} daCo={diem} chon={themDiemCu}
                  day={diem.length >= DIEM_GIAO_TOI_DA && diem.every((x) => x.Ten.trim() || x.DiaChi.trim() || x.SoDienThoai.trim())} />}
                {diem.map((x, i) => (
                  <div key={i} className="fd-giaoho-o">
                    <div className="fd-diem-dau"><b>Điểm {i + 1}</b><button type="button" className="nhap-bo" aria-label={`Bỏ điểm ${i + 1}`} onClick={() => setDiem(diem.filter((_, j) => j !== i))}>✕</button></div>
                    <label>Người nhận *<input value={x.Ten} maxLength={80} placeholder="VD: Quán cà phê Mai" onChange={(e) => suaDiem(i, { Ten: e.target.value })} /></label>
                    <label>SĐT<input inputMode="tel" value={x.SoDienThoai} placeholder="Không bắt buộc" onChange={(e) => suaDiem(i, { SoDienThoai: e.target.value })} /></label>
                    <label className="fd-giaoho-dc">Địa chỉ *<input value={x.DiaChi} maxLength={200} placeholder="Số nhà, đường, phường" onChange={(e) => suaDiem(i, { DiaChi: e.target.value })} /></label>
                    <label className="fd-giaoho-dc">Hàng giao điểm này<input value={x.Hang} maxLength={120} placeholder="VD: 3 bình 20L, thu 2 vỏ" onChange={(e) => suaDiem(i, { Hang: e.target.value })} /></label>
                  </div>
                ))}
                {diem.length > 0 && diem.length < DIEM_GIAO_TOI_DA && <button type="button" className="nut-vien dh-nho" onClick={() => setDiem([...diem, { ...diemTrong }])}>+ Thêm điểm giao</button>}
                {diem.length > 0 && <p className="ghi-chu">Số lượng trong bảng hàng là TỔNG cả đơn. Khách cuối nợ thì tài xế ghi phiếu tay cho khách ký; tiền thu được nộp chung, cả đơn vào công nợ {kh.Ten}.</p>}
              </div>
            ) : (
              <ChonKhach
                khach={khach}
                uid={uid}
                duocThem={co('khach')}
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
          </div>

          <div className="fd-khoi bang-sp">
            <h3 className="fd-tieu">Hàng hoá</h3>
            {sanPham.length === 0 && !co('sanpham') ? (
              <p className="ghi-chu">Chưa có sản phẩm. Nhờ người có quyền Sản phẩm thêm.</p>
            ) : (
              <ChonSanPham ds={conLai} tatCa={dsSp} them={themSp} coTheBan={duocBan} uid={uid} duocThem={co('sanpham')} />
            )}
            {dsDaChon.length > 0 && (
              <div className="bang-sp-dau">
                <span>Sản phẩm</span>
                <span>Số lượng</span>
                <span>Đơn giá (đ)</span>
                <span />
              </div>
            )}
            {dsDaChon.length === 0 && <p className="ghi-chu">Chưa có sản phẩm nào. Gõ tên ở ô trên để thêm.</p>}
            {dsDaChon.map((s) => (
              <div key={s.id} className={'bang-sp-dong' + (Number(sl[s.id] || 0) > 0 ? ' co-sl' : '')}>
                <span>
                  {String(s.Ten)}
                  <small>{String(s.DonVi ?? '').toLowerCase()}{s.CoVo ? ' · có vỏ' : ''}
                    {duocBan && <> · có thể bán <b className={duocBan(s.id) <= 0 ? 'chu-loi' : ''}>{soAm(duocBan(s.id))}</b></>}
                    {Number(sl[s.id] || 0) > 0 && <> · <b>{dinhDangSo(Number(sl[s.id]) * (gia[s.id] ?? Number(s.GiaBan ?? 0)))}đ</b></>}</small>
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
                  const cb = canhBaoLenDon(soCungTon(s.id), duocBan(s.id), String(s.DonVi ?? '').toLowerCase())
                  return cb && <p className="canh-bao-ton" role="status">⚠ {cb}</p>
                })()}
              </div>
            ))}
            {vuaBo && !daChon.includes(vuaBo.id) && (
              <p className="vua-bo" role="status">
                Đã bỏ {vuaBo.ten} khỏi đơn.
                <button type="button" className="nut-vien" onClick={hoanTac}>Hoàn tác</button>
              </p>
            )}
          </div>
        </div>

        <aside className="fd-ben">
          <div className="fd-khoi">
            <span className="fd-nhan">Ngày tạo đơn</span>
            <input type="date" aria-label="Ngày tạo đơn" value={ngayTaoDon} max={homNay} min={ngayVN(-LUI_NGAY_TOI_DA)}
              onChange={(e) => e.target.value && setNgayTaoDon(e.target.value)} />
            {ngayTaoDon !== homNay && <small className="ghi-chu">Đơn ghi ngày {hienNgay(ngayTaoDon)} (giờ nhập thật vẫn được lưu).</small>}
          </div>
          <div className="fd-khoi">
            <span className="fd-nhan">Ngày giao *</span>
            {suaDaGan ? <>
              <p className="ghi-chu">{hienNgay(ngay)} · đã gán xe {dau?.XeGan ?? ''} — đổi ngày / xe ở Điều phối (bỏ khỏi chuyến).</p>
              {chuyenDangChay && <p className="canh-bao">Chuyến đang giao: tài xế thấy số mới khi máy có mạng. Tăng số thì kiểm hàng trên xe còn đủ; số lên xe thực được chỉnh theo số kho đếm lúc chốt chuyến.</p>}
            </> : <>
            <div className="dai-chip">
              {ngayNhanh.map(([n, t]) => (
                <button key={n} type="button" className={ngay === n ? 'chip dang-chon' : 'chip'} onClick={() => setNgay(n)}>{t}</button>
              ))}
            </div>
            <input type="date" aria-label="Ngày giao" value={ngay} min={ngayVN(-LUI_NGAY_TOI_DA)} onChange={(e) => e.target.value && setNgay(e.target.value)} />
            {!ngayNhanh.some(([n]) => n === ngay) && <small className="ghi-chu">{hienNgay(ngay)}</small>}
            {ngay < homNay && <small className="canh-bao-chu">⚠ Đơn lùi ngày ({hienNgay(ngay)}): hoá đơn tính vào ngày của chuyến giao — Điều phối gán vào chuyến ngày {hienNgay(ngay)} để doanh thu đúng ngày.</small>}

            {xe.length > 0 && (
              <label>
                Xe giao
                <select value={xeHien} onChange={(e) => setXeChon(e.target.value)}>
                  <option value="">— Để điều phối xếp —</option>
                  {luaChon.map((o) => <option key={o.gt} value={o.gt}>{o.nhan}</option>)}
                </select>
                {xeHien.startsWith('x:') && <small className="ghi-chu">Xe chưa có chuyến ngày {hienNgay(ngay)} — đơn tự vào khi điều phối tạo chuyến.</small>}
                {xeHien.startsWith('g:') && <small className="canh-bao-chu">⚠ Chỉ chọn khi hàng của đơn này đã nằm trên xe. App trừ tồn kho và cộng hàng lên xe.</small>}
              </label>
            )}
            </>}

            <span className="fd-nhan">Thanh toán dự kiến</span>
            <div className="dai-chip">
              {([['', 'Chưa rõ'], ...DS_PTTT.map((k) => [k, TEN_PTTT[k]])] as [PTTT | '', string][]).map(([k, t]) => (
                <button key={k || 'x'} type="button" className={pttt === k ? 'chip dang-chon' : 'chip'} onClick={() => setPttt(k)}>{t}</button>
              ))}
            </div>

            <label>
              Ghi chú đơn
              <textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Giao trước 9h, gọi trước khi tới…" />
            </label>
          </div>

          <div className="fd-khoi fd-tong">
            <div><span>Số mặt hàng</span><b>{dong.length}</b></div>
            <div><span>Tổng số lượng</span><b>{dinhDangSo(tongSl)}</b></div>
            <div className="fd-tong-tien"><span>Khách cần trả</span><b>{dinhDangSo(tongTien(dong))}đ</b></div>
            <small className="ghi-chu">Người tạo: {laSua ? dau?.TenNguoiTao : tenToi}{laSua ? ` · người sửa: ${tenToi}` : ''}</small>
          </div>
          {loi && <p className="loi" role="alert">{loi}</p>}
          <div className="fd-nut">
            <span className="fd-nut-tong">{dong.length} mặt hàng · <b>{dinhDangSo(tongTien(dong))}đ</b></span>
            <button onClick={() => luu()} disabled={ban} title="Ctrl + Enter">
              {ban ? 'Đang lưu…' : laSua ? 'Lưu thay đổi' : 'Tạo đơn'}
            </button>
            {!laSua && <button className="nut-vien" onClick={() => luu(true)} disabled={ban}>Tạo &amp; lên đơn khác</button>}
            {coNhap && luuTam && <button className="nut-vien" onClick={luuTam} disabled={ban} title="Đóng form, giữ đơn đang nhập để làm tiếp sau">Lưu tạm</button>}
            <button className="nut-chu" onClick={huyNhap} disabled={ban}>Huỷ</button>
          </div>
          {coNhap && <small className="ghi-chu fd-tu-luu">Đơn đang nhập tự lưu trên máy này — sang mục khác rồi quay lại vẫn còn.</small>}
        </aside>
      </div>
    </section>
  )
}

/** Huỷ một hoặc nhiều đơn: chung một lý do (chọn nhanh hoặc gõ). */
const LY_DO_HUY = ['Khách huỷ', 'Lên trùng đơn', 'Lên nhầm', 'Hết hàng', 'Khách đổi ngày — lên đơn mới']
function HopHuy({ ds, dong, xong }: { ds: CoId<Don>[]; dong: () => void; xong: (lyDo: string) => Promise<void> }) {
  const daGan = ds.filter((d) => d.TrangThai === 'DaGan')
  const [lyDo, setLyDo] = useState('')
  const [ban, setBan] = useState(false)
  const tong = ds.reduce((t, d) => t + tongTien(d.Dong), 0)
  return (
    <div className="hop-nen" role="dialog" aria-modal="true" aria-label="Huỷ đơn" onMouseDown={(e) => e.target === e.currentTarget && !ban && dong()}>
      <div className="hop hop-nho">
        <div className="hop-dau">
          <h2>Huỷ {ds.length} đơn</h2>
          <button className="hop-dong" onClick={dong} disabled={ban} aria-label="Đóng">✕</button>
        </div>
        <ul className="huy-ds">
          {ds.slice(0, 8).map((d) => <li key={d.id}><b>{d.MaDon ?? '—'}</b> {d.TenKhach} · giao {hienNgay(d.NgayGiao)} · {dinhDangSo(tongTien(d.Dong))}đ</li>)}
          {ds.length > 8 && <li>… và {ds.length - 8} đơn nữa</li>}
        </ul>
        <p className="ghi-chu">Tổng {dinhDangSo(tong)}đ. Đơn huỷ vẫn giữ trong danh sách (lọc "Đã huỷ") và ghi nhật ký.</p>
        {daGan.length > 0 && (
          <p className="canh-bao">
            ⚠ {daGan.length} đơn đã gán xe ({[...new Set(daGan.map((d) => d.XeGan ?? '?'))].join(', ')}) mà chưa có phiếu giao.
            Hỏi tài xế trước: nếu hàng ĐÃ giao thì phải ghi phiếu giao (có tiền thu), KHÔNG huỷ — huỷ nhầm là mất doanh thu và công nợ khách.
          </p>
        )}
        <div className="dai-chip">
          {LY_DO_HUY.map((x) => (
            <button key={x} type="button" className={lyDo === x ? 'chip dang-chon' : 'chip'} onClick={() => setLyDo(x)}>{x}</button>
          ))}
        </div>
        <label>
          Lý do huỷ *
          <input value={lyDo} maxLength={200} onChange={(e) => setLyDo(e.target.value)} placeholder="Chọn ở trên hoặc gõ lý do" autoFocus />
        </label>
        <div className="hang-nut">
          <button className="nut-nguy" disabled={ban || !lyDo.trim()} onClick={async () => { setBan(true); await xong(lyDo.trim()); setBan(false) }}>
            {ban ? 'Đang huỷ…' : `Huỷ ${ds.length} đơn`}
          </button>
          <button className="nut-vien" onClick={dong} disabled={ban}>Không huỷ</button>
        </div>
      </div>
    </div>
  )
}

type SPGia = { GiaBan?: number; MaHang?: string }
const ngayGio = (t?: { toDate(): Date } | null) =>
  t ? t.toDate().toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
const giaNiemYet = (x: DongDon, sp: Map<string, SPGia>) => Math.max(x.DonGia, Number(sp.get(x.SanPhamId)?.GiaBan ?? x.DonGia))

/** Dòng hàng của đơn kiểu KiotViet: đơn giá niêm yết, giảm giá, giá bán. */
function dongChiTiet(d: Don, sp: Map<string, SPGia>, giao: Record<string, number> | undefined) {
  return d.Dong.map((x) => {
    const niemYet = giaNiemYet(x, sp)
    return { x, ma: sp.get(x.SanPhamId)?.MaHang ?? '', niemYet, giam: niemYet - x.DonGia, giao: giao?.[x.SanPhamId] ?? 0 }
  })
}

const thoat = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** In phiếu đặt hàng: mở cửa sổ riêng chỉ có đơn này (khổ A5 / A4). */
function inDon(d: CoId<Don>, sp: Map<string, SPGia>, kh: BanGhi | undefined) {
  const dong = dongChiTiet(d, sp, undefined)
  const tongNY = dong.reduce((s, r) => s + r.niemYet * r.x.SoLuong, 0)
  const w = window.open('', '_blank', 'width=800,height=900')
  if (!w) return alert('Trình duyệt chặn cửa sổ in. Cho phép cửa sổ bật lên rồi thử lại.')
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu đặt hàng ${thoat(d.MaDon ?? '')}</title>
<style>body{font:14px/1.45 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:14px 0}
th,td{border-bottom:1px solid #ccc;padding:6px 4px;text-align:left}td.s,th.s{text-align:right}.tong td{font-weight:700;border:0}p{margin:2px 0}.nho{color:#555;font-size:12px}</style></head><body>
<p class="nho">${DONG_CONG_TY.map(thoat).join('<br>')}</p><h1 style="margin-top:10px">PHIẾU ĐẶT HÀNG</h1><p class="nho">${thoat(d.MaDon ?? '')} · giao ${thoat(hienNgay(d.NgayGiao))}${d.XeGan ? ' · xe ' + thoat(d.XeGan) : ''}</p>
<p><b>Khách:</b> ${thoat(d.TenKhach)}${kh?.MaKH ? ' (' + thoat(kh.MaKH) + ')' : ''}</p><p><b>Điện thoại:</b> ${thoat(d.SoDienThoai ?? '')}</p><p><b>Địa chỉ:</b> ${thoat(d.DiaChi)}</p>
${d.GhiChuKhach ? `<p><b>Ghi chú giao:</b> ${thoat(d.GhiChuKhach)}</p>` : ''}
<table><thead><tr><th>Mã</th><th>Tên hàng</th><th class="s">SL</th><th class="s">Đơn giá</th><th class="s">Giảm</th><th class="s">Thành tiền</th></tr></thead><tbody>
${dong.map((r) => `<tr><td>${thoat(r.ma)}</td><td>${thoat(r.x.Ten)}</td><td class="s">${r.x.SoLuong}</td><td class="s">${dinhDangSo(r.niemYet)}</td><td class="s">${dinhDangSo(r.giam)}</td><td class="s">${dinhDangSo(r.x.SoLuong * r.x.DonGia)}</td></tr>`).join('')}
<tr class="tong"><td colspan="5" class="s">Tổng tiền hàng</td><td class="s">${dinhDangSo(tongNY)}</td></tr>
<tr class="tong"><td colspan="5" class="s">Giảm giá</td><td class="s">${dinhDangSo(tongNY - tongTien(d.Dong))}</td></tr>
<tr class="tong"><td colspan="5" class="s">Khách cần trả</td><td class="s">${dinhDangSo(tongTien(d.Dong))}</td></tr></tbody></table>
${d.GhiChu ? `<p><b>Ghi chú:</b> ${thoat(d.GhiChu)}</p>` : ''}<p class="nho">Người tạo: ${thoat(d.TenNguoiTao)} · ${thoat(hienNgayTao(d))}</p>
<script>window.onload=()=>{window.print()}</script></body></html>`)
  w.document.close()
}

/** Chi tiết một đơn kiểu KiotViet (09/12/2026): thông tin giao · bảng hàng đặt/giao · tổng · nút. */
function ChiTietDon({ d, daTra, giao, sp, kh, sua, huy, saoChep, uid, tenToi }: {
  d: CoId<Don>; daTra?: number; giao?: Record<string, number>; sp: Map<string, SPGia>; kh?: BanGhi
  sua?: () => void; huy?: () => void; saoChep?: () => void; uid: string; tenToi: string
}) {
  const { co } = useQuyen()
  const [tinChep, setTinChep] = useState<string | null>(null)
  const dong = dongChiTiet(d, sp, giao)
  const tongSL = dong.reduce((s, r) => s + r.x.SoLuong, 0)
  const tongNY = dong.reduce((s, r) => s + r.niemYet * r.x.SoLuong, 0)
  const canTra = tongTien(d.Dong)
  const daGiao = d.TrangThai === 'DaGiao'
  const xuat = () => taiXlsx(`${d.MaDon ?? 'don-' + d.id.slice(0, 6)}.xlsx`, 'Đơn đặt hàng',
    ['Mã hàng', 'Tên hàng', 'Số lượng', 'Đã giao', 'Đơn giá', 'Giảm giá', 'Giá bán', 'Thành tiền'],
    dong.map((r) => [r.ma, r.x.Ten, r.x.SoLuong, r.giao, r.niemYet, r.giam, r.x.DonGia, r.x.SoLuong * r.x.DonGia]))
  return (
    <div className="ctd">
      <div className="ctd-luoi">
        <dl>
          <dt>{diemGiaoCua(d).length ? 'Khách (đại lý)' : 'Người nhận'}</dt><dd><b>{d.TenKhach}</b></dd>
          {diemGiaoCua(d).length > 0 && <><dt>Giao hộ {diemGiaoCua(d).length} điểm</dt><dd><DsDiemGiao ds={diemGiaoCua(d)} /><small className="ghi-chu">Cả đơn tính công nợ cho {d.TenKhach}</small></dd></>}
          <dt>Điện thoại</dt><dd>{d.SoDienThoai ? <a className="goi" href={`tel:${d.SoDienThoai}`}>{d.SoDienThoai}</a> : '—'}</dd>
          <dt>Địa chỉ</dt><dd>{d.DiaChi}</dd>
          {(kh?.KhuVuc || kh?.PhuongXa) ? <><dt>Khu vực</dt><dd>{[kh?.PhuongXa, kh?.KhuVuc].filter(Boolean).join(', ')}</dd></> : null}
        </dl>
        <dl>
          <dt>Mã đặt hàng</dt><dd><b>{d.MaDon ?? '—'}</b></dd>
          <dt>Mã KH</dt><dd>{String(kh?.MaKH ?? '—')}</dd>
          <dt>Ngày giao</dt><dd>{hienNgay(d.NgayGiao)}{d.NgayGiaoGoc && d.NgayGiaoGoc !== d.NgayGiao && <small> (dời từ {hienNgay(d.NgayGiaoGoc)}{d.GiaoLaiTu?.MaDon ? `, giao lại ${d.GiaoLaiTu.MaDon}` : ''})</small>}</dd>
          <dt>Xe giao</dt><dd>{d.XeGan ?? (d.XeDuKien ? `dự kiến ${d.XeDuKien.BienSo}` : 'chưa gán')}</dd>
        </dl>
        <dl>
          <dt>Người tạo</dt><dd>{d.TenNguoiTao}</dd>
          {d.ThanhToanDuKien && <><dt>Thanh toán dự kiến</dt><dd>{TEN_PTTT[d.ThanhToanDuKien]}</dd></>}
          <dt>Thời gian tạo</dt><dd>{hienNgayTao(d) || '—'}</dd>
          <dt>Trạng thái</dt><dd><span className={'nhan-tt tt-' + d.TrangThai}>{TEN_TRANG_THAI_DON[d.TrangThai]}</span></dd>
        </dl>
      </div>
      {(d.GhiChuKhach || d.GhiChu) && (
        <div className="ctd-ghi-chu">
          {d.GhiChuKhach && <p><b>Ghi chú giao:</b> {d.GhiChuKhach}</p>}
          {d.GhiChu && <p><b>Ghi chú đơn:</b> {d.GhiChu}</p>}
        </div>
      )}
      {d.LyDoHuy && <p className="loi">Lý do huỷ: {d.LyDoHuy}</p>}
      <LichSuDon loai="DonHang" id={d.id} d={d} />
      <GhiChuThem noi="DonHang" id={d.id} kem={(d as { PhieuGiaoId?: string | null }).PhieuGiaoId ?? null} uid={uid} tenToi={tenToi}
        coGhi={['donhang', 'suadon', 'huydon', 'dieuphoi', 'baocao', 'ketoan'].some(co)} goiY="VD: khách dặn để hàng ở bảo vệ; đã gọi dời sang chiều…" />
      <div className="bang-cuon">
        <table className="bang-bc ctd-hang">
          <thead><tr><th>Mã hàng</th><th>Tên hàng</th><th>Số lượng{daGiao || giao ? ' (đặt/giao)' : ''}</th><th>Đơn giá</th><th>Giảm giá</th><th>Giá bán</th><th>Thành tiền</th></tr></thead>
          <tbody>
            {dong.map((r) => (
              <tr key={r.x.SanPhamId}>
                <td className="ctd-ma">{r.ma || '—'}</td>
                <td>{r.x.Ten}<small>{r.x.DonVi.toLowerCase()}{r.x.CoVo ? ' · có vỏ' : ''}</small></td>
                <td>{r.x.SoLuong}{(daGiao || giao) && <>/<span className={r.giao < r.x.SoLuong ? 'so-am' : ''}>{r.giao}</span></>}</td>
                <td>{dinhDangSo(r.niemYet)}</td>
                <td>{dinhDangSo(r.giam)}</td>
                <td>{dinhDangSo(r.x.DonGia)}</td>
                <td><b>{dinhDangSo(r.x.SoLuong * r.x.DonGia)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="ctd-tong">
        <dt>Tổng tiền hàng ({tongSL})</dt><dd>{dinhDangSo(tongNY)}</dd>
        <dt>Giảm giá</dt><dd>{dinhDangSo(tongNY - canTra)}</dd>
        <dt>Khách cần trả</dt><dd><b>{dinhDangSo(canTra)}</b></dd>
        <dt>Khách đã trả</dt><dd className={daTra != null && daTra !== canTra ? 'so-am' : ''}>{dinhDangSo(daTra ?? 0)}</dd>
      </dl>
      {tinChep && <p className="tin-tot" role="status">{tinChep}</p>}
      <div className="ctd-nut">
        {sua && <button className="ctd-sua chi-dien-thoai" onClick={sua}>Sửa đơn</button>}
        <div>
          {huy && <button className="nut-vien nut-nguy-vien" onClick={huy}>Huỷ đơn</button>}
          {saoChep && <button className="nut-vien" onClick={saoChep}>Sao chép</button>}
          <button className="nut-vien" onClick={async () => setTinChep((await chepChu(chuDonHang(d))) ? 'Đã chép đơn. Mở Zalo rồi dán.' : 'Máy không cho chép.')}>Chép gửi Zalo</button>
          <button className="nut-vien" onClick={xuat}>Xuất file</button>
        </div>
        <div>
          {sua && <button className="chi-may-tinh-flex" onClick={sua}>Sửa đơn</button>}
          <button className="nut-vien" onClick={() => inDon(d, sp, kh)}>In</button>
        </div>
      </div>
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

type DongDS = CoId<Don> & { MaKH: string | null; kh?: BanGhi }
type NgCanh = { daTra: Record<string, number>; homNay: string; sp: Map<string, SPGia>; pttt: Record<string, PTTT[]> }
/** Tên kênh hiện tại theo id (Admin đổi tên thì đơn cũ đổi theo); đơn cũ chỉ có tên → giữ tên. */
interface CotDon { ma: string; ten: string; so?: boolean; macDinh?: boolean; gt: (d: DongDS, x: NgCanh) => ReactNode; xuat?: (d: DongDS, x: NgCanh) => string | number }
const chuPttt = (d: Don & { id: string }, pttt: Record<string, PTTT[]>) => {
  const h = ptttHienThi(pttt[d.id], d.ThanhToanDuKien)
  return h.ds.length ? (h.duKien ? 'Dự kiến: ' : '') + h.ds.map((x) => TEN_PTTT[x]).join(' + ') : ''
}
/** Ngày tạo đơn: NgayTao (sửa được, 17/12/2026) hoặc ngày của TaoLuc (giờ VN). */
const ngayTao = (d: Don) => { if (d.NgayTao) return d.NgayTao; const t = (d as { TaoLuc?: { toDate(): Date } }).TaoLuc; return t ? new Date(t.toDate().getTime() + 7 * 3600_000).toISOString().slice(0, 10) : null }
/** Hiện ngày tạo: ngày nghiệp vụ, kèm giờ nhập thật nếu khác ngày. */
const hienNgayTao = (d: Don) => {
  const luc = ngayGio((d as { TaoLuc?: { toDate(): Date } }).TaoLuc)
  if (!d.NgayTao) return luc
  const t = (d as { TaoLuc?: { toDate(): Date } }).TaoLuc
  const ngayNhap = t ? new Date(t.toDate().getTime() + 7 * 3600_000).toISOString().slice(0, 10) : null
  return ngayNhap && ngayNhap !== d.NgayTao ? `${hienNgay(d.NgayTao)} (nhập lúc ${luc})` : luc || hienNgay(d.NgayTao)
}
const tongNiemYet = (d: Don, sp: Map<string, SPGia>) => d.Dong.reduce((s, x) => s + giaNiemYet(x, sp) * x.SoLuong, 0)
/** Cột bảng Đặt hàng — chọn ẩn / hiện như KiotViet (lưu trên máy). */
const COT_DON: CotDon[] = [
  { ma: 'maDon', ten: 'Mã đặt hàng', macDinh: true, gt: (d) => <><b>{d.MaDon ?? '—'}</b><NhanDaSua d={d} /></>, xuat: (d) => d.MaDon ?? '' },
  { ma: 'ngayGiao', ten: 'Ngày giao', macDinh: true, gt: (d) => hienNgay(d.NgayGiao), xuat: (d) => d.NgayGiao },
  { ma: 'taoLuc', ten: 'Thời gian tạo', macDinh: true, gt: (d) => hienNgayTao(d), xuat: (d) => hienNgayTao(d) },
  { ma: 'daSua', ten: 'Đã sửa', gt: (d) => chuDaSua(d.SoLanSua) ?? '', xuat: (d) => d.SoLanSua ?? 0 },
  { ma: 'suaLuc', ten: 'Ngày cập nhật', gt: (d) => ngayGio((d as { SuaLuc?: { toDate(): Date } }).SuaLuc), xuat: (d) => ngayGio((d as { SuaLuc?: { toDate(): Date } }).SuaLuc) },
  { ma: 'soNgayCho', ten: 'Số ngày chờ', so: true, gt: (d, x) => soNgayCho(ngayTao(d), d.TrangThai, x.homNay) ?? '', xuat: (d, x) => soNgayCho(ngayTao(d), d.TrangThai, x.homNay) ?? '' },
  { ma: 'maKH', ten: 'Mã KH', macDinh: true, gt: (d) => d.MaKH ?? '—', xuat: (d) => d.MaKH ?? '' },
  { ma: 'khach', ten: 'Khách hàng', macDinh: true, gt: (d) => <b>{d.TenKhach}</b>, xuat: (d) => d.TenKhach },
  { ma: 'sdt', ten: 'Điện thoại', gt: (d) => d.SoDienThoai ?? '', xuat: (d) => d.SoDienThoai ?? '' },
  { ma: 'diaChi', ten: 'Địa chỉ', gt: (d) => d.DiaChi, xuat: (d) => d.DiaChi },
  { ma: 'khuVuc', ten: 'Khu vực', gt: (d) => String(d.kh?.KhuVuc ?? ''), xuat: (d) => String(d.kh?.KhuVuc ?? '') },
  { ma: 'phuongXa', ten: 'Phường/Xã', gt: (d) => String(d.kh?.PhuongXa ?? ''), xuat: (d) => String(d.kh?.PhuongXa ?? '') },
  { ma: 'xe', ten: 'Xe', gt: (d) => d.XeGan ?? (d.XeDuKien && d.TrangThai === 'Moi' ? <small>dự kiến {d.XeDuKien.BienSo}</small> : ''), xuat: (d) => d.XeGan ?? '' },
  { ma: 'pttt', ten: 'Thanh toán', gt: (d, x) => chuPttt(d, x.pttt), xuat: (d, x) => chuPttt(d, x.pttt) },
  { ma: 'nguoiTao', ten: 'Người tạo', gt: (d) => d.TenNguoiTao, xuat: (d) => d.TenNguoiTao },
  { ma: 'hang', ten: 'Hàng đặt', gt: (d) => tomTatDong(d.Dong), xuat: (d) => tomTatDong(d.Dong) },
  { ma: 'soLuong', ten: 'Tổng số lượng', so: true, gt: (d) => dinhDangSo(d.Dong.reduce((t, x) => t + x.SoLuong, 0)), xuat: (d) => d.Dong.reduce((t, x) => t + x.SoLuong, 0) },
  { ma: 'ghiChu', ten: 'Ghi chú', gt: (d) => d.GhiChu ?? '', xuat: (d) => d.GhiChu ?? '' },
  { ma: 'tongHang', ten: 'Tổng tiền hàng', so: true, gt: (d, x) => dinhDangSo(tongNiemYet(d, x.sp)), xuat: (d, x) => tongNiemYet(d, x.sp) },
  { ma: 'giamGia', ten: 'Giảm giá', so: true, gt: (d, x) => dinhDangSo(tongNiemYet(d, x.sp) - tongTien(d.Dong)), xuat: (d, x) => tongNiemYet(d, x.sp) - tongTien(d.Dong) },
  { ma: 'canTra', ten: 'Khách cần trả', so: true, macDinh: true, gt: (d) => dinhDangSo(tongTien(d.Dong)), xuat: (d) => tongTien(d.Dong) },
  { ma: 'daTra', ten: 'Khách đã trả', so: true, macDinh: true,
    gt: (d, x) => { const t = x.daTra[d.id]; return <span className={t != null && t !== tongTien(d.Dong) ? 'so-am' : ''}>{t != null ? dinhDangSo(t) : d.TrangThai === 'DaGiao' ? '0' : ''}</span> },
    xuat: (d, x) => x.daTra[d.id] ?? '' },
  { ma: 'trangThai', ten: 'Trạng thái', macDinh: true, gt: () => null, xuat: (d) => TEN_TRANG_THAI_DON[d.TrangThai] },
]
const KHOA_COT = 'dpk.dathang.cot'
function docCot(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KHOA_COT) ?? 'null')
    if (Array.isArray(v) && v.length) return v.filter((x) => COT_DON.some((c) => c.ma === x))
  } catch { /* trình duyệt chặn lưu → dùng mặc định */ }
  return COT_DON.filter((c) => c.macDinh).map((c) => c.ma)
}

export default function DonHang({ uid, tenToi, duocGan }: { uid: string; tenToi: string; duocGan: boolean }) {
  const homNay = ngayVN()
  const { laAdmin, co } = useQuyen()
  const coTao = co('donhang'), coSua = co('suadon'), coHuy = co('huydon')
  const [ky, setKy] = useState<KyDon>('gan')
  const [tuChon, setTuChon] = useState(homNay)
  const [denChon, setDenChon] = useState(ngayVN(1))
  const [trangThai, setTrangThai] = useState<string[]>(['Moi', 'DaGan', 'DaGiao', 'KhongGiao'])
  const [tim, setTim] = useState('')
  const [nguoiTao, setNguoiTao] = useState('')
  const [khuVuc, setKhuVuc] = useState('')
  const [xeLoc, setXeLoc] = useState('')
  const [locTra, setLocTra] = useState<LocTra>('')
  const [moLoc, setMoLoc] = useState(false)
  const [cheDoHuy, setCheDoHuy] = useState(false)
  const [chiQuaHan, setChiQuaHan] = useState(false)
  const [moHang, setMoHang] = useState(false)
  // Mở từ nút "Sao chép thành đơn mới" ở Hoá đơn / Khách hàng (lib/chepDon.ts).
  const [form, setForm] = useState<'moi' | CoId<Don> | null>(xemDonChep)
  useEffect(() => xoaDonChep(), [])
  // Tạo & lên đơn khác: đổi key để form mới tinh, hiện tin đơn vừa tạo.
  const [lanForm, setLanForm] = useState(0)
  const [tinTiep, setTinTiep] = useState<string | null>(null)
  const [chep, setChep] = useState(() => xemDonChep() != null)
  const [cot, setCot] = useState<string[]>(docCot)
  const [moCot, setMoCot] = useState(false)
  useEffect(() => {
    if (!moCot) return
    const dong = (e: MouseEvent) => !(e.target as HTMLElement).closest?.('.dh-cot') && setMoCot(false)
    document.addEventListener('mousedown', dong)
    return () => document.removeEventListener('mousedown', dong)
  }, [moCot])
  const [mo, setMo] = useState<string | null>(null)
  useEffect(() => {
    const phim = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMo(null); setMoLoc(false) } }
    document.addEventListener('keydown', phim)
    return () => document.removeEventListener('keydown', phim)
  }, [])
  const [tin, setTin] = useState<string | null>(null)
  const [chon, setChon] = useState<Set<string>>(new Set())
  const [huy, setHuy] = useState<CoId<Don>[] | null>(null)
  const sanPham = useDanhSach('SanPham')
  const khach = useDanhSach('KhachHang')
  const xe = useDanhSach('Xe')
  const { tu, den } = khoangKy(ky, tuChon, denChon)

  // Hai nguồn: (1) MỌI đơn chưa giao, bất kể ngày giao — lỗi cũ là chỉ đọc 1 ngày
  // nên đơn hôm trước chưa giao biến mất; (2) đơn trong kỳ (kể cả đã giao / huỷ).
  const { ds: choGiao, loi: loi1 } = useNghe<Don>(() => query(collection(db, 'DonHang'), where('TrangThai', 'in', [...CHUA_GIAO])), [])
  const { ds: trongKy, loi: loi2 } = useNghe<Don>(() => query(collection(db, 'DonHang'), where('NgayGiao', '>=', tu), where('NgayGiao', '<=', den)), [tu, den])
  const tuPhieu = tu < '2000' ? '2000-01-01' : tu
  const { ds: chuyenLKH } = useNghe<{ TrangThai: string }>(() => query(collection(db, 'Chuyen'), where('TrangThai', '==', 'LapKeHoach')), [])
  const lapKH = useMemo(() => new Set((chuyenLKH ?? []).map((c) => c.id)), [chuyenLKH])
  // Chuyến đang chạy (17/12/2026): đơn chưa giao trong chuyến này vẫn sửa được.
  const { ds: chuyenChay } = useNghe<{ TrangThai: string }>(() => query(collection(db, 'Chuyen'), where('TrangThai', 'in', ['DaXuatKho', 'DangGiao'])), [])
  const dangChay = useMemo(() => new Set((chuyenChay ?? []).map((c) => c.id)), [chuyenChay])
  const { ds: phieu } = useNghe<{ DonId?: string | null; KhongGiao?: boolean; TT: { TienMat: number; ChuyenKhoan: number; GhiNo?: number }; Dong: { SanPhamId: string; SoLuong: number }[] }>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tuPhieu)), [tuPhieu])
  const daTra = useMemo(() => daTraTheoDon(phieu ?? []), [phieu])
  const giao = useMemo(() => giaoTheoDon(phieu ?? []), [phieu])
  const ptttDon = useMemo(() => ptttTheoDon(phieu ?? []), [phieu])
  const [ptttLoc, setPtttLoc] = useState<PTTT | ''>('')
  const spMap = useMemo(() => new Map(sanPham.map((x) => [x.id, { GiaBan: Number(x.GiaBan ?? 0), MaHang: x.MaHang ? String(x.MaHang) : undefined }])), [sanPham])
  const khMap = useMemo(() => new Map(khach.map((k) => [k.id, k])), [khach])
  const tatCa: DongDS[] = useMemo(() => gopDon(choGiao, trongKy).map((d) => {
    const kh = khMap.get(d.KhachHangId)
    return { ...d, kh, MaKH: kh?.MaKH ? String(kh.MaKH) : null }
  }), [choGiao, trongKy, khMap])
  const dsNguoiTao = [...new Set(tatCa.map((d) => d.TenNguoiTao))].sort((a, b) => a.localeCompare(b, 'vi'))
  const dsKhuVuc = [...new Set(tatCa.map((d) => String(d.kh?.KhuVuc ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const dsXe = [...new Set(tatCa.map((d) => d.XeGan ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const hien = locDon(tatCa, { tu, den, giuChuaGiao: ky === 'gan', trangThai, tim, nguoiTao }, homNay).filter(
    (d) =>
      (!khuVuc || String(d.kh?.KhuVuc ?? '') === khuVuc) &&
      (!xeLoc || (xeLoc === '-' ? !d.XeGan : d.XeGan === xeLoc)) &&
      khopTra(tongTien(d.Dong), daTra[d.id], locTra) &&
      (!ptttLoc || ptttHienThi(ptttDon[d.id], d.ThanhToanDuKien).ds.includes(ptttLoc)) &&
      (!chiQuaHan || quaHan(d, homNay)),
  )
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

  const huyDon = (d: CoId<Don>) => setHuy([d])
  // Huỷ từng đơn một (mỗi đơn một lần ghi kèm nhật ký) — đơn nào lỗi thì báo, đơn khác vẫn huỷ.
  async function huyNhieu(ds: CoId<Don>[], lyDo: string) {
    const loi: string[] = []
    for (const d of ds) {
      try {
        await suaKemNhatKy('DonHang', d.id, 'update', { TrangThai: 'Huy', LyDoHuy: lyDo, SuaLuc: serverTimestamp(), SuaBoi: uid },
          { hanhDong: 'huy', moTa: 'Huỷ đơn hàng', ten: `${d.MaDon ? d.MaDon + ' · ' : ''}${d.TenKhach} · giao ${d.NgayGiao}`, truoc: d, lyDo })
      } catch {
        loi.push(d.MaDon ?? d.TenKhach)
      }
    }
    const ok = ds.length - loi.length
    // Chuyến chưa bắt đầu mà mọi đơn đã huỷ → máy chủ tự huỷ chuyến (10/12/2026).
    const chuyenIds = [...new Set(ds.filter((d) => !loi.includes(d.MaDon ?? d.TenKhach) && d.ChuyenId).map((d) => d.ChuyenId!))]
    let soChuyenHuy = 0
    for (let i = 0; i < chuyenIds.length; i += 30)
      try {
        soChuyenHuy += (await goi<{ daHuy: string[] }>('tuHuyChuyen', { ChuyenIds: chuyenIds.slice(i, i + 30) })).daHuy.length
      } catch { /* không tự huỷ được thì điều phối huỷ tay — không chặn việc huỷ đơn */ }
    setTin(
      (ok ? `Đã huỷ ${ok} đơn.` : '') + (soChuyenHuy ? ` Đã tự huỷ ${soChuyenHuy} chuyến không còn đơn nào.` : '') +
      (loi.length ? ` Không huỷ được ${loi.length} đơn (${loi.slice(0, 5).join(', ')}${loi.length > 5 ? '…' : ''}) — có thể vừa được gán xe.` : ''),
    )
    setChon(new Set())
    setHuy(null)
    setMo(null)
    if (!loi.length) setCheDoHuy(false)
  }

  // Nháp đơn mới còn trên máy (form đã đóng / vừa quay lại từ mục khác).
  const nhapDo = !form ? docNhap(uid) : null
  if (form)
    return (
      <div className="man man-rong man-fd">
        <FormDon
          sanPham={sanPham}
          xe={xe}
          duocGan={duocGan}
          khach={khach}
          dau={form === 'moi' ? undefined : form}
          saoChep={chep}
          uid={uid}
          tenToi={tenToi}
          key={lanForm}
          tinTruoc={form === 'moi' ? tinTiep : null}
          xong={(t, tiep) => {
            if (form === 'moi') xoaNhap(uid)
            setTin(t)
            setChep(false)
            if (tiep) { setTinTiep(t); setForm('moi'); setLanForm((n) => n + 1) } else { setTinTiep(null); setForm(null) }
          }}
          huy={() => { setForm(null); setChep(false); setTinTiep(null) }}
          luuTam={() => { setForm(null); setTinTiep(null); setTin('Đã lưu tạm đơn đang nhập — bấm "Tiếp tục" để làm tiếp.') }}
          lamLai={() => { xoaNhap(uid); setTinTiep(null); setLanForm((n) => n + 1) }}
        />
      </div>
    )

  // Đơn đã gán xe kẹt (ngày giao đã qua, chưa có phiếu giao): chỉ Admin huỷ được — rules kiểm lại chuyến.
  const coPhieu = new Set((phieu ?? []).map((p) => p.DonId).filter(Boolean))
  // Đơn đã gán xe mà chuyến chưa xuất kho: vẫn sửa / huỷ được (17/12/2026).
  const chuaXuat = (d: CoId<Don>) => d.TrangThai === 'DaGan' && !!d.ChuyenId && lapKH.has(d.ChuyenId)
  const chuaGiaoTrenXe = (d: CoId<Don>) => d.TrangThai === 'DaGan' && !!d.ChuyenId && dangChay.has(d.ChuyenId) && !coPhieu.has(d.id)
  const suaDuoc = (d: CoId<Don>) => coSua && (d.TrangThai === 'Moi' || chuaXuat(d) || chuaGiaoTrenXe(d))
  const ketXe = (d: CoId<Don>) => d.TrangThai === 'DaGan' && d.NgayGiao < homNay && !coPhieu.has(d.id)
  const huyDuoc = (d: CoId<Don>) => ((d.TrangThai === 'Moi' || chuaXuat(d)) && coHuy) || (laAdmin && ketXe(d))
  const dangChon = hien.filter((d) => chon.has(d.id) && huyDuoc(d))
  const choChon = hien.filter(huyDuoc)
  const chonHet = choChon.length > 0 && choChon.every((d) => chon.has(d.id))
  const doiChon = (id: string) => setChon((c) => { const m = new Set(c); if (m.has(id)) m.delete(id); else m.add(id); return m })
  const lyDoKhongChon = (d: CoId<Don>) => d.TrangThai !== 'DaGan' ? 'Đơn đã xong, không huỷ được'
    : ketXe(d) ? 'Đơn gán xe đã quá ngày giao — chỉ Admin huỷ được'
    : 'Chuyến của đơn đã xuất kho — không huỷ đơn được nữa (huỷ hoá đơn sau khi giao)'
  const oChon = (d: CoId<Don>) => (
    <input type="checkbox" className="dh-o-chon" checked={chon.has(d.id) && huyDuoc(d)} disabled={!huyDuoc(d)}
      title={huyDuoc(d) ? 'Chọn đơn' : lyDoKhongChon(d)} aria-label={`Chọn đơn ${d.MaDon ?? d.TenKhach}`}
      onClick={(e) => e.stopPropagation()} onChange={() => doiChon(d.id)} />
  )
  const nhanTT = (d: CoId<Don>) => quaHan(d, homNay)
    ? <span className="nhan-tt tt-KhongGiao">Quá hạn · {TEN_TRANG_THAI_DON[d.TrangThai]}</span>
    : <span className={'nhan-tt tt-' + d.TrangThai}>{TEN_TRANG_THAI_DON[d.TrangThai]}</span>
  const chiTiet = (d: DongDS) => <ChiTietDon d={d} daTra={daTra[d.id]} giao={giao[d.id]} sp={spMap} kh={d.kh} uid={uid} tenToi={tenToi}
    sua={suaDuoc(d) ? () => { setChep(false); setForm(d); setTin(null) } : undefined} huy={huyDuoc(d) ? () => huyDon(d) : undefined} saoChep={coTao ? () => { setChep(true); setForm(d); setTin(null) } : undefined} />
  const cotHien = COT_DON.filter((c) => cot.includes(c.ma))
  const ngCanh: NgCanh = { daTra, homNay, sp: spMap, pttt: ptttDon }
  const doiCot = (m: string) => {
    const moi = cot.includes(m) ? cot.filter((x) => x !== m) : COT_DON.map((c) => c.ma).filter((x) => x === m || cot.includes(x))
    if (!moi.length) return
    setCot(moi)
    try { localStorage.setItem(KHOA_COT, JSON.stringify(moi)) } catch { /* không lưu được thì thôi */ }
  }
  const datCot = (moi: string[]) => {
    setCot(moi)
    try { localStorage.setItem(KHOA_COT, JSON.stringify(moi)) } catch { /* không lưu được thì thôi */ }
  }
  const xuatDs = () => taiXlsx(`dat-hang-${homNay}.xlsx`, 'Đặt hàng', cotHien.map((c) => c.ten), hien.map((d) => cotHien.map((c) => c.xuat?.(d, ngCanh) ?? '')))

  const soLocPhu = [nguoiTao, khuVuc, xeLoc, locTra, ptttLoc].filter(Boolean).length
  const boLocPhu = () => { setNguoiTao(''); setKhuVuc(''); setXeLoc(''); setLocTra(''); setPtttLoc('') }
  const demTT = (t: string) => tatCa.filter((d) => d.TrangThai === t && ((d.NgayGiao >= tu && d.NgayGiao <= den) || (ky === 'gan' && (CHUA_GIAO as readonly string[]).includes(t)))).length
  const dangMo = mo ? tatCa.find((d) => d.id === mo) : undefined
  const batHuy = () => { setCheDoHuy(true); setChon(new Set()); setMo(null) }
  const tatHuy = () => { setCheDoHuy(false); setChon(new Set()) }
  // Bấm dòng: chế độ huỷ → chọn / bỏ chọn; bình thường → mở chi tiết.
  const bamDong = (d: DongDS) => (cheDoHuy ? huyDuoc(d) && doiChon(d.id) : setMo(mo === d.id ? null : d.id))
  const phuThe = (d: DongDS) => cotHien
    .filter((c) => !['khach', 'trangThai', 'canTra'].includes(c.ma))
    .map((c) => { const v = c.xuat?.(d, ngCanh); return v === '' || v == null ? null : typeof v === 'number' ? dinhDangSo(v) : c.ma === 'ngayGiao' ? hienNgay(String(v)) : String(v) })
    .filter(Boolean).join(' · ')
  const chon1 = (nhan: string, v: string, dat: (v: string) => void, ds: [string, string][]) => (
    <label className="dh-loc-o">
      <span>{nhan}</span>
      <select value={v} onChange={(e) => dat(e.target.value)}>
        <option value="">Tất cả</option>
        {ds.map(([g, t]) => <option key={g} value={g}>{t}</option>)}
      </select>
    </label>
  )

  return (
    <div className="man man-rong dh2">
      {/* Cột lọc trái kiểu KiotViet — gọn: chữ nhỏ, nhóm thu gọn được, dính & tự cuộn riêng (máy tính).
          Điện thoại: cùng nội dung, mở thành bảng trượt từ dưới qua nút "Bộ lọc". */}
      {moLoc && <div className="dh2-loc-nen chi-dien-thoai" onClick={() => setMoLoc(false)} />}
      <aside className={'dh2-trai' + (moLoc ? ' mo' : '')} aria-label="Bộ lọc đơn hàng">
        <div className="dh2-trai-dau chi-dien-thoai">
          <b>Bộ lọc</b>
          <button className="hop-dong" onClick={() => setMoLoc(false)} aria-label="Đóng">✕</button>
        </div>
        <details className="dh2-nhom" open>
          <summary>Ngày giao</summary>
          <select value={ky} onChange={(e) => setKy(e.target.value as KyDon)} aria-label="Ngày giao">
            {KY_DON.map(([m, ten]) => <option key={m} value={m}>{ten}</option>)}
          </select>
          {ky === 'tuychon' && (
            <div className="dh2-ngay">
              <input type="date" value={tuChon} onChange={(e) => e.target.value && setTuChon(e.target.value)} aria-label="Từ ngày" />
              <input type="date" value={denChon} onChange={(e) => e.target.value && setDenChon(e.target.value)} aria-label="Đến ngày" />
            </div>
          )}
        </details>
        <details className="dh2-nhom" open>
          <summary>Trạng thái</summary>
          {TT_DON.map((t) => (
            <label key={t} className="dh2-o-tt">
              <input type="checkbox" checked={trangThai.includes(t)} onChange={() => doiTT(t)} />
              <span>{TEN_TRANG_THAI_DON[t]}</span><em>{demTT(t)}</em>
            </label>
          ))}
          {(soQuaHan > 0 || chiQuaHan) && (
            <label className="dh2-o-tt dh2-o-do">
              <input type="checkbox" checked={chiQuaHan} onChange={() => setChiQuaHan(!chiQuaHan)} />
              <span>⚠ Chỉ đơn quá hạn</span><em>{tatCa.filter((d) => quaHan(d, homNay)).length}</em>
            </label>
          )}
        </details>
        <details className="dh2-nhom" open>
          <summary>Lọc thêm{soLocPhu ? ` (${soLocPhu})` : ''}</summary>
          {dsNguoiTao.length > 1 && chon1('Người tạo', nguoiTao, setNguoiTao, dsNguoiTao.map((n) => [n, n]))}
          {chon1('Thanh toán', ptttLoc, (v) => setPtttLoc(v as PTTT | ''), DS_PTTT.map((k): [string, string] => [k, TEN_PTTT[k]]))}
          {chon1('Tiền đã trả', locTra, (v) => setLocTra(v as LocTra), (Object.keys(TEN_LOC_TRA) as LocTra[]).filter(Boolean).map((k): [string, string] => [k, TEN_LOC_TRA[k]]))}
          {chon1('Xe giao', xeLoc, setXeLoc, [['-', 'Chưa gán xe'], ...dsXe.map((n): [string, string] => [n, n])])}
          {dsKhuVuc.length > 0 && chon1('Khu vực', khuVuc, setKhuVuc, dsKhuVuc.map((n) => [n, n]))}
          {soLocPhu > 0 && <button className="nut-chu dh2-bo-loc" onClick={boLocPhu}>Bỏ lọc thêm</button>}
        </details>
        <div className="dh2-trai-cuoi chi-dien-thoai">
          <button className="dh-nho" onClick={() => setMoLoc(false)}>Xem {hien.length} đơn</button>
        </div>
      </aside>

      <div className="dh2-phai">
      {/* Thanh thao tác: tìm + Huỷ đơn + Xuất + Cột + Đặt hàng — một hàng. */}
      <section className="the the-rong dh2-dau">
        <div className="dh2-hang">
          <label className="dh2-tim">
            <span className="an-chu">Tìm đơn</span>
            <input type="search" placeholder="Tìm mã đơn, mã KH, tên khách, SĐT" value={tim} onChange={(e) => setTim(e.target.value)} />
          </label>
          <div className="dh2-nut">
            <button className={'nut-vien dh-nho chi-dien-thoai' + (soLocPhu || chiQuaHan ? ' dang-loc' : '')} onClick={() => setMoLoc(true)}>
              Bộ lọc{soLocPhu + (chiQuaHan ? 1 : 0) ? ` (${soLocPhu + (chiQuaHan ? 1 : 0)})` : ''}
            </button>
            {!cheDoHuy && (coHuy || laAdmin) && <button className="nut-vien dh-nho nut-nguy-vien" onClick={batHuy} title="Chọn nhiều đơn để huỷ">Huỷ<span className="an-dt"> đơn</span></button>}
            <button className="nut-vien dh-nho chi-may-tinh-flex" onClick={xuatDs} disabled={!hien.length}>Xuất file</button>
            <div className="dh-cot">
              <button className="nut-vien dh-nho" aria-expanded={moCot} aria-haspopup="true" onClick={() => setMoCot(!moCot)} title="Chọn dữ liệu hiển thị">☷<span className="an-dt"> Cột</span> ({cot.length})</button>
              {moCot && (
                <div className="dh-cot-tha" role="group" aria-label="Chọn cột hiển thị">
                  <p className="dh-cot-goi-y">Chọn dữ liệu muốn xem. Máy này sẽ nhớ lựa chọn.</p>
                  {COT_DON.map((c) => (
                    <label key={c.ma} className="hh-chon">
                      <input type="checkbox" checked={cot.includes(c.ma)} onChange={() => doiCot(c.ma)} />
                      <span>{c.ten}</span>
                    </label>
                  ))}
                  <div className="dh-cot-nut">
                    <button type="button" className="nut-vien dh-nho" onClick={() => datCot(COT_DON.map((c) => c.ma))}>Chọn tất cả</button>
                    <button type="button" className="nut-vien dh-nho" onClick={() => datCot(COT_DON.filter((c) => c.macDinh).map((c) => c.ma))}>Về mặc định</button>
                    <button type="button" className="dh-nho" onClick={() => setMoCot(false)}>Xong</button>
                  </div>
                </div>
              )}
            </div>
            {coTao && <button className="dh-tao" onClick={() => { setChep(false); setForm('moi'); setTin(null); setTinTiep(null) }}>+ Đặt hàng</button>}
          </div>
        </div>
      </section>

      <section className="the the-rong dh2-bang">
        {cheDoHuy ? (
          <div className="dh-thanh-chon" role="region" aria-label="Chọn đơn để huỷ">
            <span>
              <b>Chọn đơn cần huỷ</b> · đã chọn {dangChon.length}
              {dangChon.length > 0 && ` · ${dinhDangSo(dangChon.reduce((t, d) => t + tongTien(d.Dong), 0))}đ`}
              <small className="ghi-chu"> — {laAdmin ? 'đơn chờ gán xe, hoặc đơn gán xe đã quá ngày chưa giao' : 'chỉ đơn chờ gán xe'}</small>
            </span>
            <button className="nut-vien dh-nho" disabled={!choChon.length} onClick={() => setChon(chonHet ? new Set() : new Set(choChon.map((d) => d.id)))}>
              {chonHet ? 'Bỏ chọn hết' : `Chọn hết (${choChon.length})`}
            </button>
            <button className="nut-nguy dh-nho" disabled={!dangChon.length} onClick={() => setHuy(dangChon)}>Huỷ {dangChon.length || ''} đơn</button>
            <button className="nut-vien dh-nho" onClick={tatHuy}>Thoát</button>
          </div>
        ) : (
          <div className="dh2-tom">
            <span><b>{hien.length}</b> đơn{soChuaGiao ? ` · ${soChuaGiao} chưa giao` : ''} · cần thu <b>{dinhDangSo(tongCan)}đ</b> · đã trả {dinhDangSo(tongDaTra)}đ</span>
            {tongSp.size > 0 && (
              <button className="nut-chu dh2-hang-can" aria-expanded={moHang} onClick={() => setMoHang(!moHang)}>
                Hàng cần cho đơn chưa giao {moHang ? '▴' : '▾'}
              </button>
            )}
          </div>
        )}
        {moHang && !cheDoHuy && tongSp.size > 0 && <p className="ghi-chu dh2-hang-ds">{[...tongSp].map(([t, n]) => `${t}: ${n}`).join(' · ')}</p>}
        {tin && <p className="tin-tot" role="status">{tin} <button className="nut-chu" onClick={() => setTin(null)} aria-label="Đóng">✕</button></p>}
        {nhapDo && coTao && (
          <div className="dh-nhap-do" role="status">
            <span>📝 Đơn đang nhập dở{nhapDo.kh ? `: ${nhapDo.kh.Ten}` : ''} · {nhapDo.daChon.length} mặt hàng</span>
            <button onClick={() => { setChep(false); setForm('moi'); setTin(null); setTinTiep(null) }}>Tiếp tục</button>
          </div>
        )}
        {(loi1 || loi2) && <p className="loi">{loi1 ?? loi2}</p>}
        {!daTai && !(loi1 || loi2) && <p>Đang tải…</p>}
        {daTai && hien.length === 0 && <p className="ghi-chu">Không có đơn nào khớp bộ lọc.</p>}

        {hien.length > 0 && (
          <div className="bang-cuon chi-may-tinh dh2-cuon">
            <table className={'bang-bc dh-tb' + (cheDoHuy ? ' dang-huy' : '')}>
              <thead><tr>
                {cheDoHuy && <th className="c-chon"><input type="checkbox" className="dh-o-chon" checked={chonHet} disabled={!choChon.length} aria-label="Chọn tất cả đơn huỷ được"
                  onChange={() => setChon(chonHet ? new Set() : new Set(choChon.map((d) => d.id)))} /></th>}
                {cotHien.map((c) => <th key={c.ma} className={(c.so ? 'so ' : '') + 'c-' + c.ma}>{c.ten}</th>)}
              </tr></thead>
              <tbody>
                {hien.map((d) => (
                  <tr key={d.id} className={'dh-dong' + (mo === d.id ? ' dang-mo' : '') + (d.TrangThai === 'Huy' ? ' hh-ngung' : '') + (cheDoHuy && !huyDuoc(d) ? ' khong-chon' : '') + (cheDoHuy && chon.has(d.id) && huyDuoc(d) ? ' da-chon' : '')}
                    onClick={() => bamDong(d)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && bamDong(d)} title={cheDoHuy && !huyDuoc(d) ? lyDoKhongChon(d) : undefined}>
                    {cheDoHuy && <td className="c-chon">{oChon(d)}</td>}
                    {cotHien.map((c) => <td key={c.ma} className={(c.so ? 'so ' : '') + 'c-' + c.ma}>{c.ma === 'trangThai' ? nhanTT(d) : c.gt(d, ngCanh)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Điện thoại: thẻ gọn 2 dòng. */}
        <ul className="dh2-the chi-dien-thoai">
          {hien.map((d) => (
            <li key={d.id} className={(d.TrangThai === 'Huy' ? 'da-ngung' : '') + (cheDoHuy && !huyDuoc(d) ? ' khong-chon' : '') + (cheDoHuy && chon.has(d.id) && huyDuoc(d) ? ' da-chon' : '')}>
              <button onClick={() => bamDong(d)} aria-pressed={cheDoHuy ? chon.has(d.id) : undefined} disabled={cheDoHuy && !huyDuoc(d)}>
                {cheDoHuy && <span className={'dh2-o' + (chon.has(d.id) && huyDuoc(d) ? ' co' : '')} aria-hidden="true">{chon.has(d.id) && huyDuoc(d) ? '✓' : ''}</span>}
                <span className="dh2-giua">
                  <span className="dh2-d1"><strong>{d.TenKhach}</strong><b>{dinhDangSo(tongTien(d.Dong))}</b></span>
                  <span className="dh2-d2"><small>{phuThe(d) || hienNgay(d.NgayGiao)}{d.XeGan ? ` · 🚚 ${d.XeGan}` : ''}{d.SoLanSua ? <> · <NhanDaSua d={d} /></> : null}</small>{nhanTT(d)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      </div>
      {/* Chi tiết đơn: ngăn bên phải (máy tính) / toàn màn (điện thoại) — không đẩy danh sách xuống. */}
      {dangMo && !cheDoHuy && (
        <div className="dh2-ngan-nen" onMouseDown={(e) => e.target === e.currentTarget && setMo(null)}>
          <aside className="dh2-ngan" role="dialog" aria-modal="true" aria-label={`Đơn ${dangMo.MaDon ?? dangMo.TenKhach}`}>
            <div className="dh2-ngan-dau">
              <h2>{dangMo.MaDon ?? 'Đơn'} · {dangMo.TenKhach}</h2>
              <button className="hop-dong" onClick={() => setMo(null)} aria-label="Đóng">✕</button>
            </div>
            {chiTiet(dangMo)}
          </aside>
        </div>
      )}
      {huy && <HopHuy ds={huy} dong={() => setHuy(null)} xong={(l) => huyNhieu(huy, l)} />}
    </div>
  )
}
