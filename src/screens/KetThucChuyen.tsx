// Kết thúc chuyến (thủ kho) — xe về, ĐẾM MÙ hàng đầy + vỏ rỗng trên xe (không
// cho thấy số phải có, để đếm thật chứ không chép số). Máy chủ (ketThucChuyen)
// tính chênh lệch, trả kho / để lại trên xe, cộng công nợ khách.
import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNgheMot, type CoId } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo } from '../lib/so'
import type { Chuyen } from '../lib/dieuPhoi'
import type { DoiSoatChuyen, PhieuXuat } from '../lib/xuatKho'
import { batBuocDem } from '../../functions/src/ketThucLogic'
import { VO, voMap } from '../../functions/src/vo'
import type { BanGhi } from './DanhMuc'

/** Người nhận tiền tài xế phải đếm trước khi thấy số phải nộp (23/12/2026) — Quản trị vẫn thấy. */
function useGiauTienNop() { const q = useQuyen(); return q.co('nhantien') && !q.laAdmin }

const toXe = (c: Chuyen) => c.ToXeUids ?? [c.TaiXe.uid, ...c.PhuXe.map((p) => p.uid)]

/** Chuyến đã chuyển hàng sang chuyến sau (17/12/2026): không đếm; chốt tiền + công nợ.
 *  Tuỳ chọn ghi hàng / vỏ ĐÃ DỠ xuống kho từ xe (trừ khỏi hàng trên xe của chuyến đang chạy). */
function FormChotDaChuyen({ c, phieu, sanPham, xong }: { c: CoId<Chuyen>; phieu: PhieuXuat; sanPham: CoId<BanGhi>[]; xong: (t: string) => void }) {
  const ten = (id: string) => String(sanPham.find((s) => s.id === id)?.Ten ?? phieu.Dong.find((d) => d.SanPhamId === id)?.Ten ?? id)
  const ids = [...new Set([...phieu.Dong.map((d) => d.SanPhamId), ...Object.keys(phieu.DauChuyen?.Hang ?? {})])]
  const [moDo, setMoDo] = useState(false)
  const [day, setDay] = useState<Record<string, string>>({})
  const [vo, setVo] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const giau = useGiauTienNop()
  async function gui() {
    setLoi(null); setBan(true)
    try {
      const doDay = moDo ? Object.fromEntries(ids.filter((id) => Number(day[id] || 0) > 0).map((id) => [id, Number(day[id])])) : null
      const kq = await goi<{ TienMatPhaiNop: number }>('ketThucChuyen', {
        ChuyenId: c.id, DeLai: true, GhiChu: ghiChu, DemDay: doDay, DemVoRong: moDo && Number(vo || 0) > 0 ? voMap(Number(vo)) : null,
      })
      const soDo = Object.values(doDay ?? {}).reduce((s, n) => s + n, 0)
      xong(`Đã chốt ${c.BienSo} · C${c.SoChuyen} (tiền & công nợ).${soDo || Number(vo || 0) ? ` Đã ghi dỡ về kho ${soDo} hàng, ${Number(vo || 0)} vỏ.` : ''}${giau ? '' : ` Tiền mặt phải nộp: ${dinhDangSo(kq.TienMatPhaiNop)}đ.`}`)
    } catch (e) {
      setLoi(loiMayChu(e)); setBan(false)
    }
  }
  return (
    <div className="form-dm">
      <p className="canh-bao">Xe đã chạy chuyến {c.SoChuyenSau ?? 'sau'} trước khi chuyến này được chốt — hàng còn lại đã tự chuyển sang chuyến {c.SoChuyenSau ?? 'sau'}. Không cần đếm: lệch hàng (nếu có) sẽ hiện ở lần đếm kế tiếp của xe. Bấm chốt để ghi công nợ khách và tiền mặt phải nộp.</p>
      <label className="o-tick"><input type="checkbox" checked={moDo} onChange={(e) => setMoDo(e.target.checked)} />
        Tài xế đã DỠ hàng / vỏ của chuyến này xuống kho (ghi số đã dỡ)</label>
      {moDo && (
        <div className="bang-dem">
          <div className="bang-dem-dau"><span>Sản phẩm</span><span>Đã dỡ</span><span></span></div>
          {ids.map((id) => (
            <div key={id} className="bang-dem-dong">
              <span>{ten(id)}</span>
              <input inputMode="numeric" aria-label={`Dỡ ${ten(id)}`} placeholder="0" value={day[id] ?? ''} onChange={(e) => setDay({ ...day, [id]: e.target.value.replace(/\D/g, '') })} />
              <span />
            </div>
          ))}
          <div className="bang-dem-dong dong-vo-chung">
            <span><strong>Vỏ rỗng</strong></span>
            <input inputMode="numeric" aria-label="Dỡ vỏ rỗng" placeholder="0" value={vo} onChange={(e) => setVo(e.target.value.replace(/\D/g, ''))} />
            <span />
          </div>
        </div>
      )}
      <label>Ghi chú<textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <button onClick={gui} disabled={ban}>{ban ? 'Đang chốt…' : 'Chốt chuyến (tiền & công nợ)'}</button>
    </div>
  )
}

export function FormKetThuc(p: {
  c: CoId<Chuyen>; phieu: PhieuXuat; chuyenNgay: CoId<Chuyen>[]; sanPham: CoId<BanGhi>[]; xong: (t: string) => void
}) {
  return p.c.HangDaChuyen ? <FormChotDaChuyen {...p} /> : <FormDem {...p} />
}

function FormDem({ c, phieu, chuyenNgay, sanPham, xong }: {
  c: CoId<Chuyen>; phieu: PhieuXuat; chuyenNgay: CoId<Chuyen>[]; sanPham: CoId<BanGhi>[]; xong: (t: string) => void
}) {
  const giau = useGiauTienNop()
  const ten = (id: string) => String(sanPham.find((s) => s.id === id)?.Ten ?? phieu.Dong.find((d) => d.SanPhamId === id)?.Ten ?? id)
  // Vỏ chung (vo.ts): đếm MỘT số vỏ rỗng cho cả xe.
  const nhanCl = (k: string) => (k === VO ? 'vỏ rỗng' : `vỏ ${ten(k)}`)
  const ids = [...new Set([...phieu.Dong.map((d) => d.SanPhamId), ...Object.keys(phieu.DauChuyen?.Hang ?? {})])]
  const [day, setDay] = useState<Record<string, string>>({})
  const [vo, setVo] = useState('')
  const [deLai, setDeLai] = useState(false)
  const [khongDem, setKhongDem] = useState(false)
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const sau = chuyenNgay.filter((x) => x.XeId === c.XeId && x.SoChuyen > c.SoChuyen && x.TrangThai !== 'Huy').sort((a, b) => a.SoChuyen - b.SoChuyen)[0]
  const phaiDem = batBuocDem(deLai, toXe(c), sau ? toXe(sau) : null)
  const dem = phaiDem || !khongDem

  async function gui() {
    setLoi(null)
    if (dem && (ids.some((id) => day[id] === undefined || day[id] === '') || vo === ''))
      return setLoi('Nhập đủ số đếm cho mọi dòng (không có thì ghi 0).')
    setBan(true)
    try {
      const kq = await goi<{ ChenhLech: { Day: Record<string, number>; VoRong: Record<string, number> }; TienMatPhaiNop: number }>('ketThucChuyen', {
        ChuyenId: c.id, DeLai: deLai, GhiChu: ghiChu,
        DemDay: dem ? Object.fromEntries(ids.map((id) => [id, Number(day[id] || 0)])) : null,
        DemVoRong: dem ? voMap(Number(vo || 0)) : null,
      })
      const cl = [...Object.entries(kq.ChenhLech.Day).map(([k, n]) => `${ten(k)}: ${n > 0 ? '+' : ''}${n}`),
        ...Object.entries(kq.ChenhLech.VoRong).map(([k, n]) => `${nhanCl(k)}: ${n > 0 ? '+' : ''}${n}`)]
      xong(`Đã chốt ${c.BienSo} · C${c.SoChuyen}. ${cl.length ? 'CHÊNH LỆCH: ' + cl.join(', ') + '.' : 'Khớp, không chênh lệch.'}${giau ? '' : ` Tiền mặt phải nộp: ${dinhDangSo(kq.TienMatPhaiNop)}đ.`}`)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  return (
    <div className="form-dm">
      <div className="hang-nut nho">
        <button className={deLai ? 'nut-vien' : ''} onClick={() => setDeLai(false)}>Trả hết về kho</button>
        <button className={deLai ? '' : 'nut-vien'} onClick={() => setDeLai(true)}>Để lại trên xe</button>
      </div>
      {deLai && !phaiDem && (
        <label className="o-tick"><input type="checkbox" checked={khongDem} onChange={(e) => setKhongDem(e.target.checked)} />
          Không đếm — chuyến {sau!.SoChuyen} cùng tổ xe chạy tiếp</label>
      )}
      {deLai && phaiDem && <p className="ghi-chu">{sau ? `Chuyến ${sau.SoChuyen} khác tổ xe` : 'Chưa có chuyến sau'} → bắt buộc đếm.</p>}
      {dem && (
        <>
          <p className="ghi-chu">Đếm THẬT trên xe rồi nhập. App không hiện số phải có để tránh chép số.</p>
          <div className="bang-dem">
            <div className="bang-dem-dau"><span>Sản phẩm</span><span>Hàng đầy</span><span></span></div>
            {ids.map((id) => (
              <div key={id} className="bang-dem-dong">
                <span>{ten(id)}</span>
                <input inputMode="numeric" aria-label={`Đếm đầy ${ten(id)}`} placeholder="?" value={day[id] ?? ''} onChange={(e) => setDay({ ...day, [id]: e.target.value.replace(/\D/g, '') })} />
                <span />
              </div>
            ))}
            <div className="bang-dem-dong dong-vo-chung">
              <span><strong>Vỏ rỗng</strong><small className="ghi-chu"> · mọi loại bình</small></span>
              <input inputMode="numeric" aria-label="Đếm vỏ rỗng" placeholder="?" value={vo} onChange={(e) => setVo(e.target.value.replace(/\D/g, ''))} />
              <span />
            </div>
          </div>
        </>
      )}
      <label>Ghi chú<textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <button onClick={gui} disabled={ban}>{ban ? 'Đang chốt…' : 'Chốt chuyến'}</button>
    </div>
  )
}

export function KetQuaDoiSoat({ chuyenId, sanPham }: { chuyenId: string; sanPham: CoId<BanGhi>[] }) {
  const giau = useGiauTienNop()
  const ds = useNgheMot<DoiSoatChuyen>(() => doc(db, 'DoiSoatChuyen', chuyenId), [chuyenId])
  if (!ds) return null
  const ten = (id: string) => String(sanPham.find((s) => s.id === id)?.Ten ?? id)
  const cl = [...Object.entries(ds.ChenhLech.Day).map(([k, n]) => `${ten(k)}: ${n > 0 ? 'dư' : 'thiếu'} ${Math.abs(n)}`),
    ...Object.entries(ds.ChenhLech.VoRong).map(([k, n]) => `${k === VO ? 'vỏ rỗng' : `vỏ ${ten(k)}`}: ${n > 0 ? 'dư' : 'thiếu'} ${Math.abs(n)}`)]
  return (
    <div className={cl.length ? 'canh-bao' : 'tin-tot'}>
      {ds.HangChuyenSang ? `Hàng chuyển sang chuyến ${ds.HangChuyenSang.SoChuyen ?? 'sau'} (không đếm)` : ds.CoDem ? (cl.length ? `⚠ Chênh lệch — ${cl.join(', ')}` : '✔ Đếm khớp') : 'Không đếm (cùng tổ chạy tiếp)'}
      {' · '}{ds.HangChuyenSang ? (Object.keys(ds.DoVeKho?.Day ?? {}).length || Object.keys(ds.DoVeKho?.VoRong ?? {}).length ? 'có dỡ về kho' : 'chốt tiền & công nợ') : ds.DeLai ? 'để lại trên xe' : 'đã trả về kho'}{!giau && <> · tiền mặt phải nộp {dinhDangSo(ds.TienMatPhaiNop)}đ</>} · {ds.TenNguoi}
    </div>
  )
}
