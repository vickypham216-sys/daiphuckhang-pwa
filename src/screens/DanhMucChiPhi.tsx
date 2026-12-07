// Danh mục chi phí (07/12/2026, như Mia). Admin thêm / đổi tên / ngưng nhóm;
// nhóm đã dùng chỉ NGƯNG, không xoá. Logic: src/lib/chiPhi.ts.
import { useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { TEN_GAN_VOI, kiemTraNhomMoi, maTuTen, thongKeNhom, xepNhom, type ChiPhi, type GanVoi, type NhomCP } from '../lib/chiPhi'
import { ghiNhom, napNhomCoSan, useDanhMucChiPhi } from '../lib/dungChiPhi'
import { useQuyen } from '../lib/quyen'

export default function DanhMucChiPhi({ uid }: { uid: string }) {
  const { co } = useQuyen()
  const laAdmin = co('dmcp') // thêm / đổi tên / ngưng nhóm
  const napDuoc = co('dmcp') || co('chiphi')
  const { ds, loi: loiTai } = useDanhMucChiPhi()
  const homNay = ngayVN()
  const dauNam = homNay.slice(0, 4) + '-01-01', dauThang = homNay.slice(0, 7) + '-01'
  const { ds: phieu } = useNghe<ChiPhi>(() => query(collection(db, 'ChiPhi'), where('Ngay', '>=', dauNam)), [dauNam])
  const [moThem, setMoThem] = useState(false)
  const [mo, setMo] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)

  const tk = thongKeNhom(phieu ?? [], dauThang, dauNam)
  const dsXep = xepNhom(ds ?? [], tk)
  const chay = async (f: () => Promise<void>, xong: string) => {
    setBan(true); setLoi(null); setTin(null)
    try { await f(); setTin(xong); setMo(null); setMoThem(false) } catch (e) { setLoi((e as Error).message) } finally { setBan(false) }
  }

  return (
    <div className="man man-rong">
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}
      {loiTai && <p className="loi">{loiTai}</p>}
      {ds && ds.length === 0 && (
        <section className="the the-rong">
          <p>Chưa có nhóm chi phí nào — màn <b>Chi phí</b> sẽ không ghi được.{napDuoc && ' Bấm nút dưới để nạp 4 nhóm có sẵn (Xăng, Sửa xe, Lương, Khác), rồi thêm bớt tuỳ ý.'}</p>
          {napDuoc && <button disabled={ban} onClick={() => chay(() => napNhomCoSan(new Set(), uid), 'Đã nạp 4 nhóm có sẵn.')}>{ban ? 'Đang nạp…' : 'Nạp 4 nhóm có sẵn'}</button>}
        </section>
      )}
      {laAdmin && !moThem && ds && ds.length > 0 && <button onClick={() => { setMoThem(true); setTin(null) }}>+ Thêm nhóm chi phí</button>}
      {moThem && <FormThem ds={ds ?? []} ban={ban} huy={() => setMoThem(false)}
        luu={(n) => chay(() => ghiNhom(n, uid, true), `Đã thêm nhóm "${n.Ten}".`)} />}

      <section className="the the-rong">
        <h2>Các nhóm hiện có · {ds?.length ?? '…'}</h2>
        <p className="ghi-chu">{laAdmin ? 'Bấm một nhóm để đổi tên hoặc ngưng. ' : ''}Nhóm đã dùng thì <b>ngưng</b> chứ không xoá — xoá đi thì phiếu cũ mất tên nhóm.</p>
        {!ds ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th style={{ textAlign: 'left' }}>Nhóm</th><th>Tháng này</th><th>Từ đầu năm</th></tr></thead>
            <tbody>
              {dsXep.map((n) => {
                const t = tk[n.MaNhom]
                return [
                  <tr key={n.MaNhom} className={(laAdmin ? 'bam-duoc' : '') + (mo === n.MaNhom ? ' dang-mo' : '')} onClick={() => laAdmin && setMo(mo === n.MaNhom ? null : n.MaNhom)}>
                    <td style={{ textAlign: 'left' }}><strong>{n.Ten}</strong>{n.TrangThai !== 'Active' && <span className="nhan-ngung"> · Đã ngưng</span>}
                      <small className="ghi-chu">{[TEN_GAN_VOI[n.GanVoi], n.BatBuocGhiChu && 'bắt buộc ghi chú', t?.cuoi && `dùng lần cuối ${hienNgay(t.cuoi)}`].filter(Boolean).join(' · ')}</small></td>
                    <td>{t?.thang ? <strong>{dinhDangSo(t.thang)}</strong> : <span className="ghi-chu">—</span>}</td>
                    <td>{t ? <>{dinhDangSo(t.nam)}<small className="ghi-chu">{t.soPhieu} khoản</small></> : <span className="ghi-chu">chưa dùng</span>}</td>
                  </tr>,
                  mo === n.MaNhom && laAdmin && (
                    <tr key={n.MaNhom + '-sua'} className="dong-mo-rong"><td colSpan={3}>
                      <FormSua n={n} ban={ban} dong={() => setMo(null)}
                        luu={(ten) => chay(() => ghiNhom({ ...n, Ten: ten }, uid, false, n), `Đã đổi tên thành "${ten}".`)}
                        doiTT={() => chay(() => ghiNhom({ ...n, TrangThai: n.TrangThai === 'Active' ? 'Inactive' : 'Active' }, uid, false, n),
                          n.TrangThai === 'Active' ? `Đã ngưng nhóm "${n.Ten}".` : `Đã dùng lại nhóm "${n.Ten}".`)} />
                    </td></tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function FormThem({ ds, ban, luu, huy }: { ds: NhomCP[]; ban: boolean; luu: (n: NhomCP) => void; huy: () => void }) {
  const [ten, setTen] = useState('')
  const [gan, setGan] = useState<GanVoi>('khong')
  const [ghiChu, setGhiChu] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  function them() {
    const l = kiemTraNhomMoi(ten, ds)
    if (l) return setLoi(l)
    luu({ MaNhom: maTuTen(ten), Ten: ten.trim(), TrangThai: 'Active', GanVoi: gan, BatBuocGhiChu: ghiChu })
  }
  return (
    <section className="the the-rong form-dm">
      <h2>Thêm nhóm chi phí</h2>
      <p className="ghi-chu">Ở màn Chi phí người dùng <b>chọn</b> từ danh sách này chứ không gõ tay — để "Xăng", "xăng", "xang" không nằm rải rác, không gom tổng được.</p>
      <label>Tên nhóm *<input autoFocus value={ten} maxLength={40} onChange={(e) => { setTen(e.target.value); setLoi(null) }} placeholder="VD: Phí ngân hàng"
        onKeyDown={(e) => e.key === 'Enter' && them()} /></label>
      {ten.trim() && maTuTen(ten) && <p className="ghi-chu">Mã sẽ là <code>{maTuTen(ten)}</code> — không đổi được về sau (đổi tên thì được).</p>}
      <label>Gắn với<select value={gan} onChange={(e) => setGan(e.target.value as GanVoi)}>
        <option value="khong">Không gắn</option>
        <option value="xe">Xe (như xăng, sửa xe — xem chi phí theo từng xe)</option>
        <option value="nhanvien">Nhân viên (như lương)</option>
      </select></label>
      <label className="o-tick"><input type="checkbox" checked={ghiChu} onChange={(e) => setGhiChu(e.target.checked)} />Bắt buộc ghi chú (nhóm chung chung như "Khác")</label>
      <p className="ghi-chu">"Gắn với" và "bắt buộc ghi chú" <b>khoá sau khi tạo</b> — đổi về sau thì phiếu cũ thành sai luật.</p>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={them} disabled={ban || !ten.trim()}>{ban ? 'Đang lưu…' : 'Thêm nhóm'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
      </div>
    </section>
  )
}

function FormSua({ n, ban, luu, doiTT, dong }: { n: NhomCP; ban: boolean; luu: (ten: string) => void; doiTT: () => void; dong: () => void }) {
  const [ten, setTen] = useState(n.Ten)
  const t = ten.trim()
  return (
    <div className="form-dm" onClick={(e) => e.stopPropagation()}>
      <label>Tên nhóm<input value={ten} maxLength={40} onChange={(e) => setTen(e.target.value)} /></label>
      <p className="ghi-chu">Mã <code>{n.MaNhom}</code> giữ nguyên — phiếu cũ vẫn thuộc nhóm này. {TEN_GAN_VOI[n.GanVoi]}{n.BatBuocGhiChu ? ', bắt buộc ghi chú' : ''} (khoá).</p>
      <div className="hang-nut">
        <button disabled={ban || !t || t === n.Ten} onClick={() => luu(t)}>Lưu tên</button>
        <button className={n.TrangThai === 'Active' ? 'nut-nguy' : 'nut-vien'} disabled={ban} onClick={doiTT}>{n.TrangThai === 'Active' ? 'Ngưng dùng' : 'Dùng lại'}</button>
        <button className="nut-vien" onClick={dong}>Đóng</button>
      </div>
    </div>
  )
}
