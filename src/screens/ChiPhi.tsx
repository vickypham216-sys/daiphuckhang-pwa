// Chi phí (07/12/2026): Xăng · Sửa xe · Lương. CHỈ Admin nhập / sửa / xoá
// (firestore.rules chiPhiHopLe); Kế toán xem. Logic: src/lib/chiPhi.ts.
import { useState } from 'react'
import { addDoc, collection, deleteDoc, doc, query, serverTimestamp, updateDoc, where, type Timestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { TEN_KY, kyBaoCao, type MaKy } from '../lib/baoCao'
import { taiXlsx } from '../lib/xuatExcel'
import { NHOM_CHI_PHI, kiemTraChiPhi, tenNhom, theoXe, tongChiPhi, type ChiPhi as CP, type NhomChiPhi } from '../lib/chiPhi'

type Ban = CoId<CP & { TenNguoiTao?: string; TaoLuc?: Timestamp }>
const KY: MaKy[] = ['thangnay', 'thangtruoc', '7ngay', 'homnay']

export default function ChiPhi({ laAdmin, uid, tenToi }: { laAdmin: boolean; uid: string; tenToi: string }) {
  const [ma, setMa] = useState<MaKy>('thangnay')
  const ky = kyBaoCao(ma)
  const [nhom, setNhom] = useState<string>('tatca')
  const [form, setForm] = useState<Ban | 'moi' | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const { ds: raw, loi } = useNghe<Ban>(() => query(collection(db, 'ChiPhi'), where('Ngay', '>=', ky.tu)), [ky.tu])
  const trongKy = (raw ?? []).filter((c) => c.Ngay <= ky.den)
  const ds = trongKy.filter((c) => nhom === 'tatca' || c.Nhom === nhom)
    .sort((a, b) => (a.Ngay === b.Ngay ? (b.TaoLuc?.toMillis() ?? 0) - (a.TaoLuc?.toMillis() ?? 0) : a.Ngay < b.Ngay ? 1 : -1))
  const t = tongChiPhi(trongKy)

  function xuat() {
    taiXlsx(`Chi phi ${ky.tu} ${ky.den}`, 'Chi phí', ['Ngày', 'Nhóm', 'Số tiền', 'Xe', 'Nhân viên', 'Ghi chú', 'Người nhập'],
      ds.map((c) => [c.Ngay, tenNhom(c.Nhom), c.SoTien, c.BienSo, c.TenNhanVien, c.GhiChu, c.TenNguoiTao ?? '']))
  }

  return (
    <div className="man man-rong">
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {laAdmin && !form && <button onClick={() => { setForm('moi'); setTin(null) }}>+ Ghi chi phí</button>}
      {form && <FormChiPhi cu={form === 'moi' ? null : form} uid={uid} tenToi={tenToi}
        xong={(m) => { setForm(null); setTin(m) }} huy={() => setForm(null)} />}

      <section className="the the-rong">
        <h2>Chi phí {TEN_KY[ma].toLowerCase()}</h2>
        <div className="dai-chip" role="tablist">
          {KY.map((k) => <button key={k} role="tab" aria-selected={ma === k} className={ma === k ? 'chip dang-chon' : 'chip'} onClick={() => setMa(k)}>{TEN_KY[k]}</button>)}
        </div>
        <div className="tk-o cp-o">
          <div className="o-so-mot"><span>Tổng chi</span><strong>{raw ? dinhDangSo(t.tong) + 'đ' : '—'}</strong></div>
          {NHOM_CHI_PHI.map((n) => (
            <button key={n.ma} className={'o-so-mot' + (nhom === n.ma ? ' cp-chon' : '')} aria-pressed={nhom === n.ma} onClick={() => setNhom(nhom === n.ma ? 'tatca' : n.ma)}>
              <span>{n.ten}</span><strong>{raw ? dinhDangSo(t.nhom[n.ma] ?? 0) + 'đ' : '—'}</strong>
            </button>
          ))}
        </div>
        {Object.keys(t.xe).length > 0 && (
          <p className="ghi-chu">Xăng + sửa xe theo xe: {Object.entries(t.xe).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${dinhDangSo(n)}đ`).join(' · ')}</p>
        )}
        <div className="tk-dem">
          <span className="ghi-chu"><b>{ds.length}</b> khoản{nhom !== 'tatca' && ` · ${tenNhom(nhom)}`}{nhom !== 'tatca' && <> · <button className="nut-lien" onClick={() => setNhom('tatca')}>bỏ lọc</button></>}</span>
          <button className="nut-vien" disabled={ds.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
        </div>
      </section>

      <section className="the the-rong">
        {loi && <p className="loi">{loi}</p>}
        {!raw ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th>Ngày</th><th style={{ textAlign: 'left' }}>Khoản chi</th><th>Số tiền</th></tr></thead>
            <tbody>
              {ds.length === 0 && <tr><td colSpan={3} className="ghi-chu">Chưa có chi phí trong kỳ này.</td></tr>}
              {ds.map((c) => (
                <tr key={c.id} className={laAdmin ? 'bam-duoc' : ''} onClick={() => laAdmin && (setForm(c), setTin(null), window.scrollTo(0, 0))}>
                  <td style={{ textAlign: 'left' }}>{hienNgay(c.Ngay)}</td>
                  <td style={{ textAlign: 'left' }}><strong>{tenNhom(c.Nhom)}</strong>
                    <small className="ghi-chu">{[c.BienSo, c.TenNhanVien, c.GhiChu].filter(Boolean).join(' · ') || '—'}</small></td>
                  <td><strong>{dinhDangSo(c.SoTien)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {laAdmin && ds.length > 0 && <p className="ghi-chu">Bấm một dòng để sửa hoặc xoá.</p>}
      </section>
    </div>
  )
}

function FormChiPhi({ cu, uid, tenToi, xong, huy }: { cu: Ban | null; uid: string; tenToi: string; xong: (t: string) => void; huy: () => void }) {
  const { ds: xe } = useNghe<{ BienSo: string; TrangThai?: string }>(() => collection(db, 'Xe'), [])
  const { ds: nv } = useNghe<{ HoTen: string; TrangThai?: string }>(() => collection(db, 'NguoiDung'), [])
  const [ngay, setNgay] = useState(cu?.Ngay ?? ngayVN())
  const [nhom, setNhom] = useState<NhomChiPhi | ''>(cu?.Nhom ?? '')
  const [tien, setTien] = useState(cu ? dinhDangSo(cu.SoTien) : '')
  const [xeId, setXeId] = useState(cu?.XeId ?? '')
  const [nvId, setNvId] = useState(cu?.NhanVienId ?? '')
  const [ghiChu, setGhiChu] = useState(cu?.GhiChu ?? '')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const coXe = nhom !== '' && theoXe(nhom)

  async function luu() {
    setLoi(null)
    if (!nhom) return setLoi('Chọn nhóm chi phí.')
    const x = (xe ?? []).find((v) => v.id === xeId)
    const n = (nv ?? []).find((v) => v.id === nvId)
    const c: CP = {
      Ngay: ngay, Nhom: nhom, SoTien: docSo(tien) ?? 0,
      XeId: coXe && x ? x.id : null, BienSo: coXe && x ? x.BienSo : null,
      NhanVienId: !coXe && n ? n.id : null, TenNhanVien: !coXe && n ? n.HoTen : null,
      GhiChu: ghiChu.trim() || null,
    }
    const l = kiemTraChiPhi(c, ngayVN())
    if (l) return setLoi(l)
    setBan(true)
    try {
      if (cu) await updateDoc(doc(db, 'ChiPhi', cu.id), { ...c, SuaBoi: uid, TenNguoiSua: tenToi, SuaLuc: serverTimestamp() })
      else await addDoc(collection(db, 'ChiPhi'), { ...c, TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp() })
      xong(`${cu ? 'Đã sửa' : 'Đã ghi'} ${tenNhom(nhom)} ${dinhDangSo(c.SoTien)}đ.`)
    } catch (e) {
      setLoi((e as Error).message); setBan(false)
    }
  }
  async function xoa() {
    if (!cu || !confirm(`Xoá khoản ${tenNhom(cu.Nhom)} ${dinhDangSo(cu.SoTien)}đ ngày ${hienNgay(cu.Ngay)}?`)) return
    setBan(true)
    try { await deleteDoc(doc(db, 'ChiPhi', cu.id)); xong('Đã xoá khoản chi.') } catch (e) { setLoi((e as Error).message); setBan(false) }
  }

  return (
    <section className="the the-rong form-dm">
      <h2>{cu ? 'Sửa chi phí' : 'Ghi chi phí'}</h2>
      <div className="hang-nut nho">
        {NHOM_CHI_PHI.map((n) => <button key={n.ma} type="button" className={nhom === n.ma ? '' : 'nut-vien'} onClick={() => setNhom(n.ma)}>{n.ten}</button>)}
      </div>
      <label>Ngày<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      <label>Số tiền (đ) *<input inputMode="numeric" value={tien} placeholder="0" aria-label="Số tiền"
        onChange={(e) => { const n = docSo(e.target.value); setTien(n ? dinhDangSo(n) : '') }} /></label>
      {nhom && coXe && (
        <label>Xe<select value={xeId} onChange={(e) => setXeId(e.target.value)}>
          <option value="">— Chung / không rõ xe —</option>
          {(xe ?? []).filter((x) => x.TrangThai !== 'Inactive' || x.id === xeId).map((x) => <option key={x.id} value={x.id}>{x.BienSo}</option>)}
        </select></label>
      )}
      {nhom === 'Luong' && (
        <label>Nhân viên<select value={nvId} onChange={(e) => setNvId(e.target.value)}>
          <option value="">— Nhiều người / chung —</option>
          {(nv ?? []).filter((x) => x.TrangThai !== 'Inactive' || x.id === nvId).sort((a, b) => a.HoTen.localeCompare(b.HoTen, 'vi')).map((x) => <option key={x.id} value={x.id}>{x.HoTen}</option>)}
        </select></label>
      )}
      <label>Ghi chú{nhom === 'Khac' && ' *'}<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder={nhom === 'Luong' ? 'VD: lương tháng 11' : nhom === 'SuaXe' ? 'VD: thay lốp' : nhom === 'Khac' ? 'VD: tiền điện tháng 11, thuê kho…' : 'VD: đổ đầy bình'} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : cu ? 'Lưu thay đổi' : 'Ghi chi phí'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
        {cu && <button className="nut-nguy" onClick={xoa} disabled={ban}>Xoá</button>}
      </div>
    </section>
  )
}
