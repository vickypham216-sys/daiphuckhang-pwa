// Vị trí GPS + ảnh nhà khách (22/12/2026, Vicky). Tài xế lưu LẦN ĐẦU; đổi cái đã có
// cần quyền sửa khách hoặc xuất kho (kho / văn phòng) — kèm nhật ký. Mất sóng vẫn lưu được.
import { useEffect, useRef, useState } from 'react'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNgheMot, type CoId } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { auth } from '../lib/auth'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import type { DiemGiao } from '../lib/donHang'
import { SAI_SO_TOI_DA, coToaDo, docToaDo, doiDiaChi, linkDuongToaDo, linkXemToaDo, maDiemGiao, type ViTriKhach } from '../lib/viTri'
import { layGPS, nenAnh } from '../lib/layViTri'

export const useViTriKhach = (id: string | null | undefined) =>
  useNgheMot<ViTriKhach>(() => (id ? doc(db, 'ViTriKhach', id) : null), [id])
interface AnhNha { Anh: string | null; TenNguoiTao: string }

interface Props {
  khachId: string; ten: string; diaChi: string; tenToi: string
  viTri: CoId<ViTriKhach> | null | undefined
  /** Thẻ tài xế: ảnh nhỏ + nút còn thiếu. Hồ sơ khách: đủ xem, dán, sửa, bỏ. */
  gon?: boolean
}

export default function NhaKhach({ khachId, ten, diaChi, tenToi, viTri, gon }: Props) {
  const { co } = useQuyen()
  const duocSua = co('suakhach') || co('xuatkho')
  const uid = auth.currentUser?.uid ?? ''
  const anh = useNgheMot<AnhNha>(() => doc(db, 'AnhNhaKhach', khachId), [khachId])
  const [ban, setBan] = useState<'gps' | 'anh' | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [xem, setXem] = useState(false)
  const [dan, setDan] = useState<string | null>(null)
  const chup = useRef<HTMLInputElement>(null)
  const coVT = coToaDo(viTri)
  const coAnh = !!anh?.Anh
  useEffect(() => {
    if (!xem) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setXem(false)
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [xem])

  // Không chờ máy chủ trả lời: mất sóng thì lệnh ghi nằm trên máy, tự gửi khi có mạng.
  const hong = (e: unknown) => {
    setTin(null)
    setLoi((e as { code?: string }).code === 'permission-denied' ? 'Không lưu được: người khác đã lưu trước. Nhờ kho / văn phòng sửa.' : (e as Error).message)
  }
  const ghi = (bst: 'ViTriKhach' | 'AnhNhaKhach', du: Record<string, unknown>, cu: string, moi: string, daCo: boolean) => {
    const d = { ...du, TaoBoi: uid, TenNguoiTao: tenToi, Luc: serverTimestamp() }
    const nhan = bst === 'ViTriKhach' ? 'Vị trí' : 'Ảnh nhà'
    ;(daCo && duocSua
      ? suaKemNhatKy(bst, khachId, 'set', d, { hanhDong: 'sua', moTa: `Sửa ${nhan.toLowerCase()} khách`, ten, thayDoi: [{ Truong: nhan, Cu: cu, Moi: moi }] })
      : setDoc(doc(db, bst, khachId), d)
    ).catch(hong)
  }
  const chuVT = (v: typeof viTri) => (coToaDo(v) ? `${v.Lat}, ${v.Lng}` : 'chưa có')
  function luuVT(v: { Lat: number | null; Lng: number | null; SaiSo: number | null; Nguon: 'gps' | 'tay' }) {
    ghi('ViTriKhach', { ...v, DiaChi: diaChi }, chuVT(viTri), v.Lat == null ? 'đã bỏ' : `${v.Lat}, ${v.Lng}`, !!viTri)
    setTin(v.Lat == null ? 'Đã bỏ vị trí.' : `Đã lưu vị trí ${ten}.`)
  }

  async function bamGPS() {
    setLoi(null); setTin(null); setBan('gps')
    try {
      const v = await layGPS()
      if (v.SaiSo > SAI_SO_TOI_DA) return setLoi(`Định vị chưa chuẩn (sai số ${v.SaiSo} m). Ra chỗ thoáng rồi bấm lại.`)
      if (!confirm(`Đang đứng ngay nhà ${ten}?\n\nLưu vị trí này (sai số khoảng ${v.SaiSo} m).${coVT ? '\nVị trí cũ sẽ bị thay.' : ''}`)) return
      luuVT({ ...v, Nguon: 'gps' })
    } catch (e) {
      setLoi((e as Error).message)
    } finally {
      setBan(null)
    }
  }
  async function chonAnh(tep: File | undefined) {
    if (!tep) return
    setLoi(null); setTin(null); setBan('anh')
    try {
      ghi('AnhNhaKhach', { Anh: await nenAnh(tep) }, coAnh ? 'ảnh cũ' : 'chưa có', 'ảnh mới', !!anh)
      setTin('Đã lưu ảnh nhà khách.')
    } catch (e) {
      setLoi((e as Error).message)
    } finally {
      setBan(null)
    }
  }
  function luuDan() {
    const v = docToaDo(dan ?? '')
    if (typeof v === 'string') return setLoi(v)
    setLoi(null); setDan(null)
    luuVT({ ...v, SaiSo: null, Nguon: 'tay' })
  }

  if (viTri === undefined || anh === undefined) return null
  // Thẻ gọn: chỉ hiện nút khi còn thiếu. Hồ sơ khách: có quyền thì đổi được.
  const hienVT = !coVT || (!gon && duocSua), hienAnh = !coAnh || (!gon && duocSua)
  return (
    <div className={'nha-khach' + (gon ? ' gon' : '')}>
      {coAnh && <button type="button" className="nk-anh" onClick={() => setXem(true)} aria-label={`Xem ảnh nhà ${ten}`}><img src={anh!.Anh!} alt={`Nhà ${ten}`} /></button>}
      <div className="nk-than">
        {!gon && (coVT
          ? <p>📍 <a href={linkXemToaDo(viTri)} target="_blank" rel="noreferrer">{viTri.Lat}, {viTri.Lng}</a> · <a href={linkDuongToaDo(viTri)} target="_blank" rel="noreferrer">Chỉ đường</a>
              <small>{viTri.Nguon === 'gps' ? `GPS, sai số ${viTri.SaiSo} m` : 'Dán tay'} · {viTri.TenNguoiTao} lưu</small></p>
          : <p className="ghi-chu">Chưa có vị trí trên bản đồ.</p>)}
        {coVT && doiDiaChi(viTri, diaChi) && <p className="canh-bao">⚠ Địa chỉ khách đã đổi sau khi lưu vị trí ({viTri.DiaChi || 'trống'}). {duocSua && !gon ? 'Kiểm tra rồi lưu lại vị trí.' : 'Hỏi lại khách trước khi đi.'}</p>}
        {(hienVT || hienAnh) && (
          <div className="nk-nut">
            {hienVT && <button type="button" className="nut-vien" disabled={!!ban} onClick={bamGPS}>{ban === 'gps' ? 'Đang định vị…' : coVT ? '📍 Lưu lại tại chỗ' : '📍 Lưu vị trí khách'}</button>}
            {hienAnh && <button type="button" className="nut-vien" disabled={!!ban} onClick={() => chup.current?.click()}>{ban === 'anh' ? 'Đang lưu ảnh…' : coAnh ? '📷 Đổi ảnh' : '📷 Ảnh nhà khách'}</button>}
            {!gon && duocSua && dan === null && <button type="button" className="nut-vien" onClick={() => { setLoi(null); setTin(null); setDan(coVT ? `${viTri.Lat}, ${viTri.Lng}` : '') }}>Dán tọa độ</button>}
            {!gon && duocSua && coVT && <button type="button" className="nut-vien nut-nguy-vien" onClick={() => confirm(`Bỏ vị trí đã lưu của ${ten}?`) && luuVT({ Lat: null, Lng: null, SaiSo: null, Nguon: 'tay' })}>Bỏ vị trí</button>}
            {!gon && duocSua && coAnh && <button type="button" className="nut-vien nut-nguy-vien" onClick={() => { if (confirm(`Xoá ảnh nhà ${ten}?`)) { ghi('AnhNhaKhach', { Anh: null }, 'ảnh cũ', 'đã xoá', true); setTin('Đã xoá ảnh.') } }}>Xoá ảnh</button>}
          </div>
        )}
        {/* Tài xế: mở thẳng máy ảnh. Hồ sơ khách: chọn được ảnh khách gửi qua Zalo. */}
        <input ref={chup} type="file" accept="image/*" {...(gon ? { capture: 'environment' as const } : {})} hidden onChange={(e) => { void chonAnh(e.target.files?.[0]); e.target.value = '' }} />
        {dan !== null && (
          <div className="nk-dan">
            <label>Tọa độ hoặc link Google Maps
              <input value={dan} autoFocus placeholder="10.9412, 107.2431" onChange={(e) => { setDan(e.target.value); setLoi(null) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); luuDan() } }} />
            </label>
            <small className="ghi-chu">Khách gửi vị trí qua Zalo: mở bằng Google Maps, giữ tay vào điểm ghim, chép dãy số rồi dán vào đây.</small>
            <div className="nk-nut"><button type="button" onClick={luuDan}>Lưu tọa độ</button><button type="button" className="nut-vien" onClick={() => { setDan(null); setLoi(null) }}>Thôi</button></div>
          </div>
        )}
        {loi && <p className="loi" role="alert">{loi}</p>}
        {tin && <p className="tin-tot" role="status">{tin}</p>}
      </div>
      {xem && coAnh && (
        <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && setXem(false)}>
          <div className="hop hop-ct" role="dialog" aria-modal="true" aria-label={`Ảnh nhà ${ten}`}>
            <div className="hop-dau"><h2>{ten}</h2><button type="button" className="hop-dong" aria-label="Đóng" onClick={() => setXem(false)}>✕</button></div>
            <img className="nk-to" src={anh!.Anh!} alt={`Nhà ${ten}`} />
            <p className="ghi-chu">📍 {diaChi} · {anh!.TenNguoiTao} chụp</p>
          </div>
        </div>
      )}
    </div>
  )
}

/** Nút "Đường" trên thẻ đơn: có tọa độ thì dẫn đúng điểm, chưa có thì theo địa chỉ chữ. */
export function NutDuong({ viTri, duPhong, ten }: { viTri: ViTriKhach | null | undefined; duPhong: string | null; ten: string }) {
  const link = coToaDo(viTri) ? linkDuongToaDo(viTri) : duPhong
  return link ? <a className="nut-lienket" href={link} target="_blank" rel="noreferrer" aria-label={`Chỉ đường tới ${ten}`}>{coToaDo(viTri) ? '📍' : '🗺'} Đường</a> : null
}

/** Một điểm giao hộ của đại lý: người nhận, hàng, vị trí + ảnh nhà riêng của điểm đó. */
function MotDiem({ khachId, x, tenToi, gon, duPhong }: { khachId: string; x: DiemGiao; tenToi: string; gon?: boolean; duPhong?: (diaChi: string) => string | null }) {
  const ma = maDiemGiao(khachId, x)
  const viTri = useViTriKhach(ma)
  return (
    <li>
      <b>{x.Ten}</b>{gon && x.Hang && <span> — {x.Hang}</span>}
      <small>📍 {x.DiaChi}{!gon && x.SoDienThoai && ` · 📞 ${x.SoDienThoai}`}</small>
      <NhaKhach gon={gon} khachId={ma} ten={x.Ten} diaChi={x.DiaChi} tenToi={tenToi} viTri={viTri} />
      {gon && (
        <div className="cx-nut">
          {x.SoDienThoai && <a className="nut-lienket" href={`tel:${x.SoDienThoai}`} aria-label={`Gọi ${x.Ten}`}>📞 Gọi</a>}
          <NutDuong viTri={viTri} duPhong={duPhong?.(x.DiaChi) ?? null} ten={x.Ten} />
        </div>
      )}
    </li>
  )
}
export function DsNhaDiemGiao({ ds, ...chung }: { khachId: string; ds: DiemGiao[]; tenToi: string; gon?: boolean; duPhong?: (diaChi: string) => string | null }) {
  return <ol className={'ds-diem-giao nk-diem' + (chung.gon ? ' gon' : '')}>{ds.map((x, i) => <MotDiem key={i + maDiemGiao(chung.khachId, x)} x={x} {...chung} />)}</ol>
}
