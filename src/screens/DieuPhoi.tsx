// Màn Điều phối — sáng ra Điều phối tạo chuyến (xe + tổ xe) và gán đơn vào.
// Chỉ sửa được khi chuyến còn "Đang xếp đơn"; xuất kho xong là khoá.
import { useEffect, useMemo, useState } from 'react'
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { laQuayKho } from '../../functions/src/banKhoLogic'
import { db } from '../lib/firebase'
import { boGiaoLai, donSangNgay, ganDonVaoChuyen, themDonDangChay } from '../lib/ganDon'
import { donCuChuaGiao } from '../lib/donCu'
import { goi } from '../lib/goiMayChu'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo } from '../lib/so'
import { TEN_TRANG_THAI_DON, diemGiaoCua, hienNgay, ngayVN, tomTatDong, type DonHang as Don } from '../lib/donHang'
import {
  PHU_XE_TOI_DA,
  TEN_TRANG_THAI_CHUYEN,
  doiThuTu,
  kiemTraToXe,
  nguoiBiTrung,
  nhanChuyen,
  soChuyenTiepTheo,
  tongTheoDonVi,
  toXeGanNhat,
  type Chuyen,
  type NguoiTrenXe,
} from '../lib/dieuPhoi'
import type { NguoiDung } from '../types'

type CoId<T> = T & { id: string }
type NV = CoId<NguoiDung> & { uid: string }
interface Xe { BienSo: string; TenXe?: string | null; TaiTrong?: number | null; TrangThai?: string }

function useTruyVan<T>(tao: () => ReturnType<typeof query> | ReturnType<typeof collection>, deps: unknown[]) {
  const [ds, setDs] = useState<CoId<T>[] | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  useEffect(() => {
    setDs(null)
    return onSnapshot(
      tao(),
      (s) => setDs(s.docs.map((x) => ({ ...(x.data() as T), id: x.id }))),
      (e) => setLoi(e.message),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ds, loi }
}

const loiGhi = (e: unknown) =>
  (e as { code?: string }).code === 'permission-denied'
    ? 'Không lưu được: chuyến đã xuất kho, hoặc tài khoản không có quyền.'
    : (e as Error).message ?? String(e)

// ── Form tạo chuyến / sửa tổ xe ─────────────────────────────────────────
function FormChuyen({
  ngay,
  dau,
  xe,
  nhanVien,
  chuyenNgay,
  chuyenGanDay,
  donCho,
  uid,
  xong,
  huy,
}: {
  ngay: string
  dau?: CoId<Chuyen>
  xe: CoId<Xe>[]
  nhanVien: NV[]
  chuyenNgay: CoId<Chuyen>[]
  chuyenGanDay: CoId<Chuyen>[]
  donCho: CoId<Don>[]
  uid: string
  xong: (tin: string) => void
  huy: () => void
}) {
  const [xeId, setXeId] = useState(dau?.XeId ?? '')
  const [taiXe, setTaiXe] = useState(dau?.TaiXe.uid ?? '')
  const [phuXe, setPhuXe] = useState<string[]>(dau?.PhuXe.map((p) => p.uid) ?? [])
  const [ghiChu, setGhiChu] = useState(dau?.GhiChu ?? '')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const [daDienSan, setDaDienSan] = useState<string | null>(null)

  // Thủ kho cũng đi giao được (22/12/2026, Vicky).
  const dsTaiXe = nhanVien.filter((n) => n.VaiTro === 'TaiXe' || n.VaiTro === 'ThuKho' || n.uid === taiXe)
  // Tài xế cũng có thể đi phụ xe cho người khác.
  const dsPhuXe = nhanVien.filter((n) => ['PhuXe', 'TaiXe', 'ThuKho'].includes(n.VaiTro) && n.uid !== taiXe)
  const ten = (u: string) => nhanVien.find((n) => n.uid === u)?.HoTen ?? '(không rõ)'

  function chonXe(id: string) {
    setXeId(id)
    if (dau) return
    // Điền sẵn tổ xe của chuyến gần nhất của xe này — đổi người thì sửa.
    const to = toXeGanNhat([...chuyenNgay, ...chuyenGanDay], id)
    const conLam = new Set(nhanVien.map((n) => n.uid))
    if (to && conLam.has(to.TaiXe.uid)) {
      setTaiXe(to.TaiXe.uid)
      setPhuXe(to.PhuXe.map((p) => p.uid).filter((u) => conLam.has(u)))
      setDaDienSan('Đã điền sẵn tổ xe của chuyến gần nhất của xe này. Đổi người thì sửa bên dưới.')
    } else setDaDienSan(null)
  }

  const donDuKien = dau ? [] : donCho.filter((d) => d.XeDuKien?.XeId === xeId)

  const trung = nguoiBiTrung(
    [taiXe, ...phuXe].filter(Boolean),
    chuyenNgay.filter((c) => c.id !== dau?.id),
  )

  async function luu() {
    setLoi(null)
    if (!xeId) return setLoi('Chưa chọn xe.')
    const l = kiemTraToXe(taiXe, phuXe)
    if (l) return setLoi(l)
    const nguoi = (u: string): NguoiTrenXe => ({ uid: u, HoTen: ten(u) })
    setBan(true)
    try {
      if (dau) {
        await updateDoc(doc(db, 'Chuyen', dau.id), {
          TaiXe: nguoi(taiXe),
          PhuXe: phuXe.map(nguoi),
          ToXeUids: [taiXe, ...phuXe],
          GhiChu: ghiChu.trim() || null,
          SuaLuc: serverTimestamp(),
          SuaBoi: uid,
        })
        xong(`Đã sửa tổ xe ${nhanChuyen(dau)}.`)
      } else {
        const x = xe.find((v) => v.id === xeId)!
        const so = soChuyenTiepTheo(chuyenNgay, xeId)
        const ref = await addDoc(collection(db, 'Chuyen'), {
          Ngay: ngay,
          XeId: xeId,
          BienSo: x.BienSo,
          SoChuyen: so,
          TaiXe: nguoi(taiXe),
          PhuXe: phuXe.map(nguoi),
          ToXeUids: [taiXe, ...phuXe],
          DonIds: [],
          TrangThai: 'LapKeHoach',
          GhiChu: ghiChu.trim() || null,
          TaoBoi: uid,
          TaoLuc: serverTimestamp(),
        })
        const nhan = nhanChuyen({ BienSo: x.BienSo, SoChuyen: so })
        // Đơn người lên đơn đã chọn sẵn xe này → tự vào chuyến mới.
        const duKien = donDuKien.map((d) => d.id)
        if (duKien.length) {
          try {
            await ganDonVaoChuyen(ref.id, duKien, uid)
            return xong(`Đã tạo chuyến ${nhan} và tự gán ${duKien.length} đơn dự kiến cho xe này.`)
          } catch (e) {
            return xong(`Đã tạo chuyến ${nhan}, nhưng chưa tự gán được đơn dự kiến (${loiGhi(e)}). Gán tay bên dưới.`)
          }
        }
        xong(`Đã tạo chuyến ${nhan}. Chọn đơn rồi bấm "Gán vào chuyến này".`)
      }
    } catch (e) {
      setLoi(loiGhi(e))
      setBan(false)
    }
  }

  return (
    <section className="the the-rong">
      <h2>{dau ? `Sửa tổ xe ${nhanChuyen(dau)}` : `Tạo chuyến ${hienNgay(ngay)}`}</h2>
      {!dau && (
        <label>
          Xe *
          <select value={xeId} onChange={(e) => chonXe(e.target.value)}>
            <option value="">— Chọn xe —</option>
            {xe.map((x) => (
              <option key={x.id} value={x.id}>
                {x.BienSo}
                {x.TenXe ? ` · ${x.TenXe}` : ''} — chuyến {soChuyenTiepTheo(chuyenNgay, x.id)}
              </option>
            ))}
          </select>
        </label>
      )}
      {xe.length === 0 && !dau && <p className="ghi-chu">Chưa có xe. Admin thêm ở tab Xe.</p>}
      {daDienSan && <p className="ghi-chu">{daDienSan}</p>}
      {donDuKien.length > 0 && (
        <p className="ghi-chu">🚚 {donDuKien.length} đơn đã chọn sẵn xe này ({donDuKien.map((d) => d.TenKhach).join(', ')}) sẽ tự vào chuyến.</p>
      )}
      <label>
        Tài xế *
        <select
          value={taiXe}
          onChange={(e) => {
            setTaiXe(e.target.value)
            setPhuXe(phuXe.filter((p) => p !== e.target.value))
          }}
        >
          <option value="">— Chọn tài xế —</option>
          {dsTaiXe.map((n) => (
            <option key={n.uid} value={n.uid}>
              {n.HoTen}{n.VaiTro === 'ThuKho' ? ' (thủ kho)' : ''}
            </option>
          ))}
        </select>
      </label>
      {dsTaiXe.length === 0 && <p className="ghi-chu">Chưa có tài khoản vai trò Tài xế. Admin tạo ở tab Nhân viên.</p>}
      <fieldset className="nhom-tick">
        <legend>
          Phụ xe ({phuXe.length}/{PHU_XE_TOI_DA})
        </legend>
        {dsPhuXe.length === 0 && <p className="ghi-chu">Chưa có tài khoản Phụ xe.</p>}
        {dsPhuXe.map((n) => (
          <label key={n.uid} className="o-tick">
            <input
              type="checkbox"
              checked={phuXe.includes(n.uid)}
              disabled={!phuXe.includes(n.uid) && phuXe.length >= PHU_XE_TOI_DA}
              onChange={(e) => setPhuXe(e.target.checked ? [...phuXe, n.uid] : phuXe.filter((p) => p !== n.uid))}
            />
            {n.HoTen}
            {n.VaiTro !== 'PhuXe' && <small> ({n.VaiTro === 'ThuKho' ? 'thủ kho' : 'tài xế'})</small>}
          </label>
        ))}
      </fieldset>
      {trung.length > 0 && (
        <p className="canh-bao">
          ⚠ {trung.map((t) => `${ten(t.uid)} đang ở chuyến ${t.o}`).join('; ')}. Vẫn lưu được nếu người đó chạy xong
          chuyến kia rồi mới đi chuyến này.
        </p>
      )}
      <label>
        Ghi chú chuyến
        <textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
      </label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>
          {ban ? 'Đang lưu…' : dau ? 'Lưu tổ xe' : 'Tạo chuyến'}
        </button>
        <button className="nut-vien" onClick={huy} disabled={ban}>
          Huỷ
        </button>
      </div>
    </section>
  )
}

// ── Màn chính ───────────────────────────────────────────────────────────
export default function DieuPhoi({ uid }: { uid: string }) {
  const [ngay, setNgay] = useState(ngayVN())
  const [chon, setChon] = useState<Set<string>>(new Set())
  const [form, setForm] = useState<'moi' | CoId<Chuyen> | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const { ds: chuyenRaw, loi: loiChuyen } = useTruyVan<Chuyen>(
    () => query(collection(db, 'Chuyen'), where('Ngay', '==', ngay)),
    [ngay],
  )
  const { ds: donRaw, loi: loiDon } = useTruyVan<Don>(
    () => query(collection(db, 'DonHang'), where('NgayGiao', '==', ngay)),
    [ngay],
  )
  // Đơn ngày trước chưa giao được (31/12/2026): còn chờ gán, hoặc tài xế báo không giao được.
  const { ds: conCho, loi: loiCho } = useTruyVan<Don>(() => query(collection(db, 'DonHang'), where('TrangThai', 'in', ['Moi', 'KhongGiao'])), [])
  // 7 ngày gần nhất — chỉ để điền sẵn tổ xe. Lọc 1 trường nên không cần chỉ mục.
  const { ds: ganDay } = useTruyVan<Chuyen>(
    () => query(collection(db, 'Chuyen'), where('Ngay', '>=', ngayVN(-7))),
    [],
  )
  const { ds: dangGiao } = useTruyVan<Chuyen>(() => query(collection(db, 'Chuyen'), where('TrangThai', '==', 'DangGiao')), [])
  const chuyenQuen = (dangGiao ?? []).filter((c) => c.Ngay < ngayVN()).sort((a, b) => a.Ngay.localeCompare(b.Ngay) || a.SoChuyen - b.SoChuyen)
  const duocKetThuc = useQuyen().co('xuatkho')
  const { ds: xeRaw } = useTruyVan<Xe>(() => collection(db, 'Xe'), [])
  const { ds: nvRaw, loi: loiNv } = useTruyVan<NguoiDung>(() => collection(db, 'NguoiDung'), [])

  const xe = (xeRaw ?? []).filter((x) => x.TrangThai !== 'Inactive').sort((a, b) => a.BienSo.localeCompare(b.BienSo))
  const nhanVien: NV[] = (nvRaw ?? [])
    .filter((n) => n.TrangThai !== 'Inactive')
    .map((n) => ({ ...n, uid: n.id }))
    .sort((a, b) => a.HoTen.localeCompare(b.HoTen, 'vi'))
  const chuyen = (chuyenRaw ?? [])
    .filter((c) => c.TrangThai !== 'Huy' && !laQuayKho(c))
    .sort((a, b) => a.BienSo.localeCompare(b.BienSo) || a.SoChuyen - b.SoChuyen)
  const donTheoId = useMemo(() => new Map((donRaw ?? []).map((d) => [d.id, d])), [donRaw])
  const donCho = (donRaw ?? [])
    .filter((d) => d.TrangThai === 'Moi')
    .sort((a, b) => a.DiaChi.localeCompare(b.DiaChi, 'vi'))

  const donCu = useMemo(() => donCuChuaGiao(conCho ?? [], ngay, ngayVN()), [conCho, ngay])
  const choHet = [...donCu, ...donCho]
  const khachHomNay = new Set((donRaw ?? []).filter((d) => d.TrangThai !== 'Huy').map((d) => d.KhachHangId))

  // Bỏ chọn đơn không còn "chờ" (người khác vừa gán / Sales vừa huỷ).
  useEffect(() => {
    const con = new Set(choHet.map((d) => d.id))
    if ([...chon].some((id) => !con.has(id))) setChon(new Set([...chon].filter((id) => con.has(id))))
  }, [donRaw, donCu]) // eslint-disable-line react-hooks/exhaustive-deps

  async function lam(viec: () => Promise<void>, tinXong: string) {
    setLoi(null)
    setTin(null)
    setBan(true)
    try {
      await viec()
      setTin(tinXong)
    } catch (e) {
      setLoi(loiGhi(e))
    } finally {
      setBan(false)
    }
  }

  // Đơn đang chọn, giữ thứ tự đang hiện; đơn ngày trước phải dời ngày trước khi gán.
  const daChon = () => ({ cu: donCu.map((d) => d.id).filter((id) => chon.has(id)), nay: donCho.map((d) => d.id).filter((id) => chon.has(id)) })

  // Gán: một transaction đọc chuyến + từng đơn, chỉ ghi khi chuyến còn đang
  // xếp và MỌI đơn còn "chờ" — hai người cùng gán một đơn thì người sau bị từ chối.
  const ganVao = (c: CoId<Chuyen>) => {
    const { cu, nay } = daChon()
    const ids = [...cu, ...nay]
    return lam(async () => {
      await ganDonVaoChuyen(c.id, [...await donSangNgay(c.id, cu), ...nay], uid)
      setChon(new Set())
    }, `Đã gán ${ids.length} đơn vào ${nhanChuyen(c)}.`)
  }

  // Chuyến đang chạy: hàng đã chất lên xe mà đơn lên thiếu (30/12/2026) — qua máy chủ.
  const [them, setThem] = useState<string | null>(null)
  const [layKho, setLayKho] = useState(true)
  const themVao = async (c: CoId<Chuyen>) => {
    const { cu, nay } = daChon()
    const ids = [...cu, ...nay]
    setLoi(null); setTin(null); setBan(true)
    try {
      const kq = await themDonDangChay(c.id, [...await donSangNgay(c.id, cu), ...nay], layKho)
      setChon(new Set()); setThem(null); setLayKho(true)
      setTin(`Đã thêm ${ids.length} đơn vào ${kq.Nhan}. Gọi báo tài xế ${c.TaiXe.HoTen} mở app để thấy đơn mới.${kq.canhBao.length ? ` ⚠ Sổ kho thiếu: ${kq.canhBao.join('; ')}. Kiểm lại tồn kho.` : ''}`)
    } catch (e) { setLoi((e as Error).message) }
    setBan(false)
  }

  const boRa = (c: CoId<Chuyen>, donId: string) =>
    lam(async () => {
      await runTransaction(db, async (tx) => {
        const refC = doc(db, 'Chuyen', c.id)
        const sc = await tx.get(refC)
        if (sc.data()?.TrangThai !== 'LapKeHoach') throw new Error('Chuyến này đã khoá.')
        tx.update(doc(db, 'DonHang', donId), { ChuyenId: null, TrangThai: 'Moi', XeGan: null, XeDuKien: null, SuaLuc: serverTimestamp(), SuaBoi: uid })
        tx.update(refC, { DonIds: (sc.data()!.DonIds as string[]).filter((x) => x !== donId), SuaLuc: serverTimestamp(), SuaBoi: uid })
      })
    }, `Đã bỏ đơn của ${donTheoId.get(donId)?.TenKhach ?? ''} khỏi ${nhanChuyen(c)}.`)

  // Đổi xe cho đơn đã gán (21/12/2026): cả khi chuyến đã xuất kho / đang giao — qua máy chủ.
  const [doi, setDoi] = useState<{ donId: string; chuyenId: string } | null>(null)
  const [dich, setDich] = useState('')
  const doiXe = (c: CoId<Chuyen>, d: CoId<Don>) => {
    const moi = chuyen.find((x) => x.id === dich)
    const dangChay = c.TrangThai !== 'LapKeHoach'
    const chuyenHang = dangChay && !!moi && moi.TrangThai !== 'LapKeHoach' && moi.XeId !== c.XeId
    if (dangChay && !confirm(`${moi ? `Chuyển đơn ${d.TenKhach} sang ${nhanChuyen(moi)}` : `Bỏ đơn ${d.TenKhach} khỏi ${nhanChuyen(c)}, trả về chờ gán`}?\n\n`
      + (chuyenHang
        ? `Hàng của đơn (${tomTatDong(d.Dong)}) sẽ chuyển trên sổ từ xe ${c.BienSo} sang xe ${moi!.BienSo}. Hai xe cần sang hàng cho nhau (hoặc xe ${moi!.BienSo} dùng hàng dư). Gọi báo cả hai tài xế.`
        : `Hàng của đơn đã lên xe ${c.BienSo} sẽ nằm lại trên xe đó (tính là hàng còn trên xe). Gọi báo tài xế ${c.TaiXe.HoTen} đừng giao đơn này.`))) return
    return lam(async () => {
      await goi('doiChuyenDon', { DonId: d.id, ChuyenMoi: dich || null })
      setDoi(null); setDich('')
    }, moi ? `Đã chuyển đơn ${d.TenKhach} sang ${nhanChuyen(moi)}${chuyenHang ? ' (kèm hàng)' : ''}.` : `Đã trả đơn ${d.TenKhach} về chờ gán.`)
  }

  const dichChuyen = (c: CoId<Chuyen>, i: number, buoc: -1 | 1) =>
    lam(() => updateDoc(doc(db, 'Chuyen', c.id), { DonIds: doiThuTu(c.DonIds, i, buoc), SuaLuc: serverTimestamp(), SuaBoi: uid }), '')

  const huyChuyen = (c: CoId<Chuyen>) => {
    if (!confirm(`Huỷ chuyến ${nhanChuyen(c)}?`)) return
    return lam(() => updateDoc(doc(db, 'Chuyen', c.id), { TrangThai: 'Huy', SuaLuc: serverTimestamp(), SuaBoi: uid }), `Đã huỷ ${nhanChuyen(c)}.`)
  }

  // Chưa tải xong xe / nhân viên thì đợi, đừng báo nhầm "Chưa có xe" (22/12/2026).
  if (form && !(xeRaw && nvRaw && ganDay))
    return <div className="man"><p className="dang-tai" role="status">Đang tải xe và nhân viên…</p>{loiNv && <p className="loi">{loiNv}</p>}<button className="nut-vien" onClick={() => setForm(null)}>Quay lại</button></div>
  if (form)
    return (
      <div className="man">
        <FormChuyen
          ngay={ngay}
          dau={form === 'moi' ? undefined : form}
          xe={xe}
          nhanVien={nhanVien}
          chuyenNgay={chuyenRaw ?? []}
          chuyenGanDay={ganDay ?? []}
          donCho={donCho}
          uid={uid}
          xong={(t) => {
            setTin(t)
            setForm(null)
          }}
          huy={() => setForm(null)}
        />
      </div>
    )

  // Chuyến ngày cũ còn "Đang giao": chặn xe chạy chuyến mới nếu còn đơn chưa có phiếu (22/12/2026).
  const ketThuc = (c: CoId<Chuyen>) => {
    if (!confirm(`Kết thúc ${nhanChuyen(c)} ngày ${hienNgay(c.Ngay)} thay tài xế ${c.TaiXe.HoTen}?\n\nTiền mặt trên phiếu của chuyến sẽ chuyển sang "Nhận tiền tài xế".`)) return
    return lam(() => goi('tuChotChuyen', { ChuyenId: c.id, KetThucThay: true }), `Đã kết thúc ${nhanChuyen(c)} ngày ${hienNgay(c.Ngay)}.`)
  }
  const chonNhom = (ds: CoId<Don>[], bat: boolean) => {
    const s = new Set(chon)
    for (const d of ds) if (bat) s.add(d.id); else s.delete(d.id)
    setChon(s)
  }
  const boLai = (d: CoId<Don>) => {
    if (!confirm(`Khách ${d.TenKhach} không lấy đơn này nữa?\n\nĐơn sẽ không hiện ở Điều phối nữa. Hoá đơn "không giao được" vẫn giữ.`)) return
    return lam(() => boGiaoLai(d.id), `Đã bỏ đơn của ${d.TenKhach}, không giao lại.`)
  }
  const theDon = (d: CoId<Don>) => (
            <li key={d.id}>
              <label className="o-tick don-cho">
                <input
                  type="checkbox"
                  checked={chon.has(d.id)}
                  onChange={(e) => {
                    const s = new Set(chon)
                    if (e.target.checked) s.add(d.id)
                    else s.delete(d.id)
                    setChon(s)
                  }}
                />
                <span>
                  <strong>{d.TenKhach}</strong>
                  {d.NgayGiao < ngay && <small className="dp-nhan-cu">{d.TrangThai === 'KhongGiao' ? 'Không giao được' : 'Chưa giao'} {hienNgay(d.NgayGiao)}{d.MaDon ? ` · ${d.MaDon}` : ''}</small>}
                  {d.NgayGiao < ngay && khachHomNay.has(d.KhachHangId) && <small className="dp-nhan-cu">⚠ Khách đã có đơn khác trong ngày, kiểm lại kẻo giao hai lần</small>}
                  {diemGiaoCua(d).length > 0 && <small>🚚 Giao hộ {diemGiaoCua(d).length} điểm: {diemGiaoCua(d).map((x) => x.Ten).join(', ')}</small>}
                  <small>📍 {d.DiaChi}</small>
                  <small>{tomTatDong(d.Dong)}</small>
                  {d.XeDuKien && <small>🚚 Dự kiến xe {d.XeDuKien.BienSo}</small>}
                </span>
              </label>
              {d.TrangThai === 'KhongGiao' && <button type="button" className="nut-lien" disabled={ban} onClick={() => boLai(d)}>Khách không lấy nữa</button>}
            </li>
  )

  const loiTai = loiChuyen || loiDon || loiCho || loiNv
  // Bố cục (12/12/2026): máy tính 2 cột — đơn chờ gán (trái, dính khi cuộn) |
  // các chuyến (phải); chọn đơn bên trái rồi bấm "Gán" ở chuyến mà không cuộn.
  return (
    <div className={'man man-rong dp' + (chon.size ? ' co-chon' : '')}>
      <section className="the the-rong">
        <div className="hang-ngay">
          <h2>Điều phối {hienNgay(ngay)}</h2>
          <input type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} aria-label="Chọn ngày" />
        </div>
        <div className="hang-nut nho">
          <button className={ngay === ngayVN() ? '' : 'nut-vien'} onClick={() => setNgay(ngayVN())}>Hôm nay</button>
          <button className={ngay === ngayVN(1) ? '' : 'nut-vien'} onClick={() => setNgay(ngayVN(1))}>Ngày mai</button>
        </div>
      </section>

      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}
      {loiTai && <p className="loi">{loiTai}</p>}
      {chuyenQuen.length > 0 && (
        <section className="the the-rong" aria-label="Chuyến ngày cũ chưa kết thúc">
          <h2>Chuyến ngày cũ chưa kết thúc ({chuyenQuen.length})</h2>
          <p className="ghi-chu">Tổ xe chưa bấm "Xong giao, về kho", nên tiền mặt chưa sang kế toán và xe có thể bị chặn chuyến mới.</p>
          {chuyenQuen.map((c) => (
            <div key={c.id} className="dong-soat">
              <strong>{nhanChuyen(c)} · {hienNgay(c.Ngay)} · {c.TaiXe.HoTen}</strong>
              <div className="hang-nut">
                <button className="nut-vien" onClick={() => setNgay(c.Ngay)}>Xem chuyến</button>
                {duocKetThuc && <button disabled={ban} onClick={() => ketThuc(c)}>Kết thúc chuyến</button>}
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="dp-luoi">
      {/* Đơn chờ gán */}
      <section className="the the-rong dp-trai">
        <h2>Đơn chờ gán xe ({choHet.length})</h2>
        {!donRaw && <p>Đang tải…</p>}
        <div className="dp-cuon">
        {donCu.length > 0 && (
          <div className="dp-don-cu">
            <h3>Ngày trước chưa giao ({donCu.length})</h3>
            {donCu.length > 1 && (
              <label className="o-tick">
                <input type="checkbox" checked={donCu.every((d) => chon.has(d.id))} onChange={(e) => chonNhom(donCu, e.target.checked)} />
                Chọn tất cả đơn ngày trước
              </label>
            )}
            <ul className="ds-don-cho dp-ds-cho">{donCu.map(theDon)}</ul>
            <p className="ghi-chu">Gán vào chuyến là đơn tự đổi sang ngày {hienNgay(ngay)}. Khách không lấy nữa thì huỷ đơn ở mục Đặt hàng.</p>
            {donCho.length > 0 && <h3>Đơn trong ngày ({donCho.length})</h3>}
          </div>
        )}
        {donRaw && choHet.length === 0 && <p className="ghi-chu">Không còn đơn nào chờ gán.</p>}
        {donCho.length > 1 && (
          <label className="o-tick">
            <input
              type="checkbox"
              checked={donCho.every((d) => chon.has(d.id))}
              onChange={(e) => chonNhom(donCho, e.target.checked)}
            />
            Chọn tất cả
          </label>
        )}
        <ul className="ds-don-cho dp-ds-cho">
          {donCho.map(theDon)}
        </ul>
        </div>
        {chon.size > 0 && (
          <div className="dp-da-chon">
            <span>Đã chọn <b>{chon.size}</b> đơn — bấm <b>Gán</b> ở chuyến muốn giao, hoặc <b>Thêm</b> ở chuyến đang giao.</span>
            <button type="button" className="nut-lien" onClick={() => setChon(new Set())}>Bỏ chọn</button>
          </div>
        )}
      </section>

      {/* Chuyến */}
      <div className="dp-phai">
      <div className="dp-phai-dau">
        <h2>Chuyến trong ngày ({chuyen.length})</h2>
        <button onClick={() => { setForm('moi'); setTin(null); setLoi(null) }}>+ Tạo chuyến</button>
      </div>
      {chuyenRaw && chuyen.length === 0 && <p className="ghi-chu">Chưa có chuyến nào trong ngày — bấm "+ Tạo chuyến".</p>}
      <div className="dp-ds-chuyen">
      {/* Chuyến còn gán được (đang xếp đơn) lên đầu; trong nhóm giữ thứ tự cũ. */}
      {[...chuyen].sort((x, y) => (x.TrangThai === 'LapKeHoach' ? 0 : 1) - (y.TrangThai === 'LapKeHoach' ? 0 : 1)).map((c) => {
        const xeCua = (xeRaw ?? []).find((x) => x.id === c.XeId)
        const don = c.DonIds.map((id) => donTheoId.get(id)).filter((d): d is CoId<Don> => !!d)
        const tong = tongTheoDonVi(don.map((d) => d.Dong))
        const tongSo = Object.values(tong).reduce((s, n) => s + n, 0)
        const qua = xeCua?.TaiTrong ? tongSo > xeCua.TaiTrong : false
        const mo = c.TrangThai === 'LapKeHoach'
        return (
          <section key={c.id} className="the the-rong chuyen">
            <div className="chuyen-dau">
              <h2>
                {c.BienSo} · Chuyến {c.SoChuyen}
              </h2>
              <span className={'nhan-tt ' + (mo ? 'tt-Moi' : 'tt-DaGan')}>{TEN_TRANG_THAI_CHUYEN[c.TrangThai]}</span>
            </div>
            <p className="ghi-chu">
              🚚 {c.TaiXe.HoTen}
              {c.PhuXe.length > 0 && ` · Phụ xe: ${c.PhuXe.map((p) => p.HoTen).join(', ')}`}
            </p>
            {c.GhiChu && <p className="ghi-chu">📝 {c.GhiChu}</p>}
            <p className={qua ? 'canh-bao' : 'ghi-chu'}>
              {don.length} đơn ·{' '}
              {Object.entries(tong).map(([dv, n]) => `${dinhDangSo(n)} ${dv.toLowerCase()}`).join(', ') || 'chưa có hàng'}
              {xeCua?.TaiTrong ? ` / xe chở ${dinhDangSo(xeCua.TaiTrong)}` : ''}
              {qua && ' — VƯỢT sức chở'}
            </p>
            <ol className="ds-don-chuyen">
              {don.map((d, i) => (
                <li key={d.id}>
                  <span>
                    <strong>{d.TenKhach}</strong>
                    <small>{d.DiaChi}</small>
                    <small>{tomTatDong(d.Dong)}</small>
                    {d.TrangThai === 'DaGan' && ['LapKeHoach', 'DaXuatKho', 'DangGiao'].includes(c.TrangThai) && !(doi?.donId === d.id) && (
                      <button className="nut-vien nut-doi-xe" disabled={ban} onClick={() => { setDoi({ donId: d.id, chuyenId: c.id }); setDich(''); setTin(null); setLoi(null) }}>⇄ Đổi xe</button>
                    )}
                    {d.TrangThai !== 'DaGan' && c.TrangThai !== 'LapKeHoach' && <small className="nhan-tt tt-DaGan">{TEN_TRANG_THAI_DON[d.TrangThai] ?? d.TrangThai}</small>}
                  </span>
                  {mo && (
                    <span className="nut-dong">
                      <button className="nut-vien" aria-label="Lên" disabled={ban || i === 0} onClick={() => dichChuyen(c, c.DonIds.indexOf(d.id), -1)}>↑</button>
                      <button className="nut-vien" aria-label="Xuống" disabled={ban || i === don.length - 1} onClick={() => dichChuyen(c, c.DonIds.indexOf(d.id), 1)}>↓</button>
                      <button className="nut-vien nut-nguy-vien" aria-label="Bỏ khỏi chuyến" title="Bỏ khỏi chuyến" disabled={ban} onClick={() => boRa(c, d.id)}>✕</button>
                    </span>
                  )}
                  {doi?.donId === d.id && (
                    <span className="doi-xe">
                      <select value={dich} onChange={(e) => setDich(e.target.value)} aria-label="Chuyển sang">
                        <option value="">↩ Trả về chờ gán</option>
                        {chuyen.filter((x) => x.id !== c.id && (x.TrangThai === 'LapKeHoach' || (c.TrangThai !== 'LapKeHoach' && ['DaXuatKho', 'DangGiao'].includes(x.TrangThai)))).map((x) => (
                          <option key={x.id} value={x.id}>{nhanChuyen(x)} · {x.TaiXe.HoTen}{x.TrangThai === 'LapKeHoach' ? '' : x.XeId === c.XeId ? ' · đang chạy' : ' · đang chạy — chuyển cả hàng'}</option>
                        ))}
                      </select>
                      <button disabled={ban} onClick={() => doiXe(c, d)}>Chuyển</button>
                      <button className="nut-vien" onClick={() => setDoi(null)}>Huỷ</button>
                      <small>Sang xe <b>đang chạy</b>: hàng của đơn được chuyển trên sổ từ xe {c.BienSo} sang xe đó (hai xe sang hàng cho nhau). Sang chuyến chưa xuất kho: hàng nằm lại xe {c.BienSo}, kho xuất cho chuyến mới.</small>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {mo && choHet.length > 0 && (
              <div className="hang-nut">
                <button disabled={ban || chon.size === 0} onClick={() => ganVao(c)}>
                  {chon.size > 0 ? `Gán ${chon.size} đơn vào chuyến này` : 'Chọn đơn chờ để gán'}
                </button>
              </div>
            )}
            {['DaXuatKho', 'DangGiao'].includes(c.TrangThai) && chon.size > 0 && (them !== c.id ? (
              <div className="hang-nut">
                <button className="nut-vien" disabled={ban} onClick={() => { setThem(c.id); setLayKho(true); setLoi(null); setTin(null) }}>+ Thêm {chon.size} đơn vào chuyến đang giao</button>
              </div>
            ) : (
              <div className="them-dang-chay">
                <b>Thêm {chon.size} đơn: {choHet.filter((d) => chon.has(d.id)).map((d) => `${d.TenKhach} (${tomTatDong(d.Dong)})`).join('; ')}</b>
                <label className="o-tick"><input type="radio" name={'tdc' + c.id} checked={layKho} onChange={() => setLayKho(true)} /><span>Lấy thêm từ kho<small>Đơn lên thiếu nên kho chưa trừ số này. App trừ kho và cộng lên xe.</small></span></label>
                <label className="o-tick"><input type="radio" name={'tdc' + c.id} checked={!layKho} onChange={() => setLayKho(false)} /><span>Dùng hàng dư đã ghi trên xe<small>Kho đã xuất dư cho xe rồi. App chỉ gán đơn, không trừ kho nữa.</small></span></label>
                <div className="hang-nut">
                  <button disabled={ban} onClick={() => themVao(c)}>{ban ? 'Đang thêm…' : 'Hàng đã trên xe, thêm đơn'}</button>
                  <button className="nut-vien" disabled={ban} onClick={() => setThem(null)}>Thôi</button>
                </div>
              </div>
            ))}
            {mo && (
              <div className="hang-nut nho">
                <button className="nut-vien" onClick={() => { setForm(c); setTin(null); setLoi(null) }}>Sửa tổ xe</button>
                {c.DonIds.length === 0 && (
                  <button className="nut-vien nut-nguy-vien" onClick={() => huyChuyen(c)}>Huỷ chuyến</button>
                )}
              </div>
            )}
          </section>
        )
      })}
      </div>
      </div>
      </div>
    </div>
  )
}
