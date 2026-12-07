// Công nợ nhà cung cấp (07/12/2026, theo Mia): nợ TIỀN (tính từ phiếu nhập +
// phiếu trả, không lưu số dư) + nợ VỎ (NoVoNCC). Admin ghi trả NCC, khai nợ
// đầu kỳ; Kế toán xem. Logic: src/lib/congNoNCC.ts.
import { useState } from 'react'
import { addDoc, collection, serverTimestamp, type Timestamp } from 'firebase/firestore'
import { suaKemNhatKy, xoaKemNhatKy } from '../lib/ghiNhatKy'
import { useQuyen } from '../lib/quyen'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { taiXlsx } from '../lib/xuatExcel'
import { daTraLucNhap, kiemTraTraNCC, tinhCongNoNCC, type DongNoNCC, type PhieuNhapTien, type PhieuTraNCC } from '../lib/congNoNCC'

type Tra = CoId<PhieuTraNCC & { GhiChu: string | null; TenNguoiTao?: string; TaoLuc?: Timestamp }>
const tien = (n: number) => dinhDangSo(n) + 'đ'

export default function CongNoNCC({ uid, tenToi }: { uid: string; tenToi: string }) {
  const laAdmin = useQuyen().co('trancc') // ghi trả, nợ đầu kỳ NCC
  const ncc = useNghe<{ Ten: string; TrangThai?: string }>(() => collection(db, 'NhaCungCap'), [])
  const nhap = useNghe<PhieuNhapTien>(() => collection(db, 'PhieuNhap'), [])
  const tra = useNghe<Tra>(() => collection(db, 'TraNCC'), [])
  const dk = useNghe<{ NoDauKy: number }>(() => collection(db, 'CongNoNCC'), [])
  const noVo = useNghe<{ NCCId: string; SoVo: number }>(() => collection(db, 'NoVoNCC'), [])
  const [mo, setMo] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)

  const loi = ncc.loi ?? nhap.loi ?? tra.loi ?? dk.loi ?? noVo.loi
  const du = ncc.ds && nhap.ds && tra.ds && dk.ds && noVo.ds
  const vo: Record<string, number> = {}
  for (const v of noVo.ds ?? []) vo[v.NCCId] = (vo[v.NCCId] ?? 0) + (v.SoVo ?? 0)
  const ds = du ? tinhCongNoNCC((ncc.ds ?? []).map((n) => ({ id: n.id, Ten: n.Ten })), nhap.ds!, tra.ds!,
    Object.fromEntries((dk.ds ?? []).map((d) => [d.id, d.NoDauKy]))) : []
  // Ẩn NCC đã ngưng mà không còn nợ gì.
  const ngung = new Set((ncc.ds ?? []).filter((n) => n.TrangThai === 'Inactive').map((n) => n.id))
  const hien = ds.filter((d) => !ngung.has(d.NCCId) || d.ConNo !== 0 || (vo[d.NCCId] ?? 0) !== 0)
  const tongNo = hien.reduce((s, d) => s + Math.max(0, d.ConNo), 0)
  const thieuGia = hien.reduce((s, d) => s + d.ThieuGia, 0)

  function xuat() {
    taiXlsx(`Cong no NCC ${ngayVN()}`, 'Công nợ NCC', ['Nhà cung cấp', 'Nợ đầu kỳ', 'Tiền hàng nhập', 'Đã trả', 'Còn nợ', 'Nợ vỏ', 'Phiếu thiếu giá'],
      hien.map((d) => [d.Ten, d.DauKy, d.TienHang, d.DaTra, d.ConNo, vo[d.NCCId] ?? 0, d.ThieuGia]))
  }

  return (
    <div className="man man-rong">
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loi && <p className="loi">{loi}</p>}
      <section className="the the-rong">
        <h2>Công nợ nhà cung cấp</h2>
        <div className="tk-o">
          <div className="o-so-mot"><span>Đang nợ NCC</span><strong>{du ? tien(tongNo) : '—'}</strong></div>
          <div className="o-so-mot"><span>Nợ vỏ NCC</span><strong>{du ? dinhDangSo(Object.values(vo).reduce((a, b) => a + b, 0)) + ' vỏ' : '—'}</strong></div>
        </div>
        <p className="ghi-chu">Còn nợ = nợ đầu kỳ + tiền hàng các phiếu nhập − đã trả (lúc nhập + trả sau). Âm = mình trả dư.{laAdmin && ' Bấm một nhà cung cấp để ghi trả tiền hoặc khai nợ đầu kỳ.'}</p>
        {thieuGia > 0 && <p className="canh-bao">⚠ {thieuGia} phiếu nhập chưa có giá — tiền hàng của các phiếu đó chưa tính vào nợ (nợ đang thấp hơn thật). Sửa phiếu, điền giá nhập.</p>}
        <div className="tk-dem"><span /><button className="nut-vien" disabled={hien.length === 0} onClick={xuat}>⤓ Xuất Excel</button></div>
        {!du ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th style={{ textAlign: 'left' }}>Nhà cung cấp</th><th>Còn nợ</th><th>Nợ vỏ</th></tr></thead>
            <tbody>
              {hien.length === 0 && <tr><td colSpan={3} className="ghi-chu">Chưa có nhà cung cấp.</td></tr>}
              {hien.map((d) => [
                <tr key={d.NCCId} className={'bam-duoc' + (mo === d.NCCId ? ' dang-mo' : '')} onClick={() => setMo(mo === d.NCCId ? null : d.NCCId)}>
                  <td style={{ textAlign: 'left' }}><strong>{d.Ten}</strong>
                    <small className="ghi-chu">{[d.DauKy > 0 && `đầu kỳ ${dinhDangSo(d.DauKy)}`, `nhập ${dinhDangSo(d.TienHang)}`, `đã trả ${dinhDangSo(d.DaTra)}`, d.ThieuGia > 0 && `${d.ThieuGia} phiếu thiếu giá`].filter(Boolean).join(' · ')}</small></td>
                  <td><strong className={d.ConNo < 0 ? 'sq-thu' : ''}>{dinhDangSo(d.ConNo)}</strong></td>
                  <td>{dinhDangSo(vo[d.NCCId] ?? 0)}</td>
                </tr>,
                mo === d.NCCId && (
                  <tr key={d.NCCId + '-mo'} className="dong-mo-rong"><td colSpan={3}>
                    <ChiTiet d={d} laAdmin={laAdmin} uid={uid} tenToi={tenToi} nhap={(nhap.ds ?? []).filter((p) => p.NCCId === d.NCCId)}
                      tra={(tra.ds ?? []).filter((t) => t.NCCId === d.NCCId)} xong={(t) => setTin(t)} />
                  </td></tr>
                ),
              ])}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function ChiTiet({ d, laAdmin, uid, tenToi, nhap, tra, xong }: {
  d: DongNoNCC; laAdmin: boolean; uid: string; tenToi: string; nhap: PhieuNhapTien[]; tra: Tra[]; xong: (t: string) => void
}) {
  const [ngay, setNgay] = useState(ngayVN())
  const [tm, setTm] = useState('')
  const [ck, setCk] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [suaDk, setSuaDk] = useState(false)
  const [dkMoi, setDkMoi] = useState(d.DauKy ? dinhDangSo(d.DauKy) : '')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const so = (s: string) => { const n = docSo(s); return n !== null && Number.isFinite(n) ? n : 0 }
  const o = (v: string, dat: (s: string) => void, nhan: string) => (
    <label>{nhan}<input inputMode="numeric" value={v} placeholder="0" aria-label={nhan} onChange={(e) => { const n = docSo(e.target.value); dat(n ? dinhDangSo(n) : '') }} /></label>
  )
  async function chay(f: () => Promise<unknown>, t: string) {
    setBan(true); setLoi(null)
    try { await f(); xong(t); setTm(''); setCk(''); setGhiChu(''); setSuaDk(false) } catch (e) { setLoi((e as Error).message) } finally { setBan(false) }
  }
  function traTien() {
    const t = { Ngay: ngay, NCCId: d.NCCId, TienMat: so(tm), ChuyenKhoan: so(ck) }
    const l = kiemTraTraNCC(t, ngayVN())
    if (l) return setLoi(l)
    const tong = t.TienMat + t.ChuyenKhoan
    if (tong > d.ConNo && !confirm(`Trả ${tien(tong)} nhiều hơn số đang nợ ${tien(Math.max(0, d.ConNo))}. Vẫn ghi (trả trước / ứng)?`)) return
    chay(() => addDoc(collection(db, 'TraNCC'), { ...t, TenNCC: d.Ten, GhiChu: ghiChu.trim() || null, TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp() }),
      `Đã ghi trả ${d.Ten} ${tien(tong)} — sổ quỹ đã trừ.`)
  }
  // Lịch sử: phiếu nhập + phiếu trả, mới → cũ, 15 dòng.
  const ls = [
    ...nhap.map((p) => ({ k: 'n' as const, Ngay: p.Ngay, mo: `Nhập hàng ${dinhDangSo(p.TongTien)}đ${daTraLucNhap(p) ? ` · trả ngay ${dinhDangSo(daTraLucNhap(p))}đ` : ''}${p.Dong.some((x) => x.DonGia == null) ? ' · thiếu giá' : ''}`, t: null as Tra | null })),
    ...tra.map((t) => ({ k: 't' as const, Ngay: t.Ngay, mo: `Trả ${[t.TienMat && `${dinhDangSo(t.TienMat)}đ TM`, t.ChuyenKhoan && `${dinhDangSo(t.ChuyenKhoan)}đ CK`].filter(Boolean).join(' + ')}${t.GhiChu ? ` — ${t.GhiChu}` : ''}`, t })),
  ].sort((a, b) => (a.Ngay < b.Ngay ? 1 : a.Ngay > b.Ngay ? -1 : 0)).slice(0, 15)

  return (
    <div className="form-dm" onClick={(e) => e.stopPropagation()}>
      {laAdmin && (
        <>
          <h3>Trả tiền {d.Ten}</h3>
          <label>Ngày trả<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
          {o(tm, setTm, 'Tiền mặt (két)')}
          {o(ck, setCk, 'Chuyển khoản')}
          {d.ConNo > 0 && <button type="button" className="nut-lien" onClick={() => { setTm(dinhDangSo(d.ConNo)); setCk('') }}>Trả hết {tien(d.ConNo)} tiền mặt</button>}
          <label>Ghi chú<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: trả nợ tháng 11" /></label>
          {loi && <p className="loi" role="alert">{loi}</p>}
          <div className="hang-nut">
            <button disabled={ban} onClick={traTien}>{ban ? 'Đang ghi…' : 'Ghi trả tiền'}</button>
            <button className="nut-vien" disabled={ban} onClick={() => setSuaDk(!suaDk)}>Nợ đầu kỳ: {tien(d.DauKy)}</button>
          </div>
          {suaDk && (
            <>
              <p className="ghi-chu">Số còn nợ NCC <b>trước khi dùng app</b> (chưa có phiếu nhập trên app).</p>
              {o(dkMoi, setDkMoi, 'Nợ đầu kỳ (đ)')}
              <div className="hang-nut"><button disabled={ban} onClick={() => chay(() => suaKemNhatKy('CongNoNCC', d.NCCId, 'set', { NoDauKy: so(dkMoi), TenNCC: d.Ten, SuaBoi: uid, SuaLuc: serverTimestamp() },
                { hanhDong: 'sua', moTa: 'Sửa nợ đầu kỳ NCC', ten: d.Ten, truoc: { NoDauKy: d.DauKy, TenNCC: d.Ten } }), `Đã lưu nợ đầu kỳ ${d.Ten}.`)}>Lưu nợ đầu kỳ</button></div>
            </>
          )}
        </>
      )}
      <h3>Lịch sử gần đây</h3>
      {ls.length === 0 ? <p className="ghi-chu">Chưa có phiếu nào.</p> : (
        <ul className="cn-ls">
          {ls.map((x, i) => (
            <li key={i}><span>{hienNgay(x.Ngay)}</span> {x.mo}
              {x.t && laAdmin && <button className="nut-lien" disabled={ban} onClick={() => confirm(`Xoá phiếu trả ${x.mo}? Sổ quỹ sẽ cộng lại số tiền này.`) && chay(() => xoaKemNhatKy('TraNCC', x.t!.id, x.t!, { moTa: 'Xoá phiếu trả NCC', ten: `${d.Ten} · ${x.mo}` }), 'Đã xoá phiếu trả.')}> xoá</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
