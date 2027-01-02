// Chi phí (07/12/2026). CHỈ Admin nhập / sửa / xoá (firestore.rules
// chiPhiHopLe); Kế toán xem. Nhóm lấy từ Danh mục chi phí (DanhMucChiPhi.tsx).
// Logic: src/lib/chiPhi.ts.
import { useState } from 'react'
import { addDoc, collection, query, serverTimestamp, where, type Timestamp } from 'firebase/firestore'
import { suaKemNhatKy, xoaKemNhatKy } from '../lib/ghiNhatKy'
import { useQuyen } from '../lib/quyen'
import { db } from '../lib/firebase'
import { useNghe, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { TEN_KY, kyBaoCao, type MaKy } from '../lib/baoCao'
import { taiXlsx } from '../lib/xuatExcel'
import { kiemTraChiPhi, tongChiPhi, type ChiPhi as CP, type NhomCP } from '../lib/chiPhi'
import KhungLoc, { NhomLoc, ORadio } from '../components/KhungLoc'
import { ChonKyNgoai, KyTrong, NhomKy, tenKhoang } from '../components/ChonKy'
import { napNhomCoSan, useDanhMucChiPhi } from '../lib/dungChiPhi'

type Ban = CoId<CP & { TenNguoiTao?: string; TaoLuc?: Timestamp }>
const KY: MaKy[] = ['homnay', 'homqua', '7ngay', 'thangnay', 'thangtruoc']

export default function ChiPhi({ uid, tenToi }: { uid: string; tenToi: string }) {
  const laAdmin = useQuyen().co('chiphi') // ghi / sửa / xoá chi phí
  const [ma, setMa] = useState<MaKy | 'tuy'>('thangnay')
  const [tuyChon, setTuyChon] = useState(() => kyBaoCao('7ngay'))
  const ky = ma === 'tuy' ? tuyChon : kyBaoCao(ma)
  const chonKy = { ds: KY, ten: (k: MaKy) => TEN_KY[k], dang: ma, dat: setMa, khoang: tuyChon, datKhoang: setTuyChon }
  const [nhom, setNhom] = useState<string>('tatca')
  const [form, setForm] = useState<Ban | 'moi' | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const dm = useDanhMucChiPhi()
  const tenNhom = dm.ten
  const { ds: raw, loi } = useNghe<Ban>(() => query(collection(db, 'ChiPhi'), where('Ngay', '>=', ky.tu)), [ky.tu])
  const trongKy = (raw ?? []).filter((c) => c.Ngay <= ky.den)
  const ds = trongKy.filter((c) => nhom === 'tatca' || c.Nhom === nhom)
    .sort((a, b) => (a.Ngay === b.Ngay ? (b.TaoLuc?.toMillis() ?? 0) - (a.TaoLuc?.toMillis() ?? 0) : a.Ngay < b.Ngay ? 1 : -1))
  // Ô: nhóm đang dùng + nhóm đã ngưng mà kỳ này còn tiền.
  const t = tongChiPhi(trongKy, new Set((dm.ds ?? []).filter((n) => n.GanVoi === 'xe').map((n) => n.MaNhom)))
  const oNhom = (dm.ds ?? []).filter((n) => n.TrangThai === 'Active' || t.nhom[n.MaNhom])
    .sort((a, b) => (t.nhom[b.MaNhom] ?? 0) - (t.nhom[a.MaNhom] ?? 0) || a.Ten.localeCompare(b.Ten, 'vi'))

  function xuat() {
    taiXlsx(`Chi phi ${ky.tu} ${ky.den}`, 'Chi phí', ['Ngày', 'Nhóm', 'Số tiền', 'Chi bằng', 'Xe', 'Nhân viên', 'Ghi chú', 'Người nhập'],
      ds.map((c) => [c.Ngay, tenNhom(c.Nhom), c.SoTien, c.HinhThuc === 'ChuyenKhoan' ? 'Chuyển khoản' : 'Tiền mặt', c.BienSo, c.TenNhanVien, c.GhiChu, c.TenNguoiTao ?? '']))
  }

  return (
    <KhungLoc nhan="Bộ lọc chi phí" xemNhan={`Xem ${ds.length} khoản`}
      loc={<>
        <NhomKy nhom="cp-ky" {...chonKy} />
        <NhomLoc ten="Nhóm chi phí">
          <ORadio nhom="cp-nhom" gt="tatca" dang={nhom} dat={setNhom}>Tất cả</ORadio>
          {oNhom.map((n) => <ORadio key={n.MaNhom} nhom="cp-nhom" gt={n.MaNhom} dang={nhom} dat={setNhom}>{n.Ten}{n.TrangThai !== 'Active' && ' (ngưng)'}</ORadio>)}
        </NhomLoc>
      </>}
      dau={(nutLoc) => (
        <div className="dh2-hang">
          <h2 className="dh2-tieu">Chi phí {ma === 'tuy' ? tenKhoang(ky) : TEN_KY[ma].toLowerCase()}</h2>
          <ChonKyNgoai {...chonKy} />
          <div className="dh2-nut">
            {nutLoc}
            {laAdmin && !form && dm.ds && dm.ds.length > 0 && <button className="dh-nho" onClick={() => { setForm('moi'); setTin(null) }}>+ Ghi chi phí</button>}
            <button className="nut-vien dh-nho" disabled={ds.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
          </div>
        </div>
      )}>
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {dm.ds && dm.ds.length === 0 && (
        <section className="the the-rong">
          <p>Chưa có nhóm chi phí nào.{laAdmin ? ' Nạp 4 nhóm có sẵn (Xăng, Sửa xe, Lương, Khác) để bắt đầu — thêm nhóm khác ở Quản trị → Danh mục chi phí.' : ' Nhờ Admin khai Danh mục chi phí.'}</p>
          {laAdmin && <button onClick={() => napNhomCoSan(new Set(), uid).then(() => setTin('Đã nạp 4 nhóm có sẵn.'), (e) => setTin((e as Error).message))}>Nạp 4 nhóm có sẵn</button>}
        </section>
      )}
      {form && <FormChiPhi cu={form === 'moi' ? null : form} uid={uid} tenToi={tenToi} dm={dm.ds ?? []}
        xong={(m) => { setForm(null); setTin(m) }} huy={() => setForm(null)} />}

      <section className="the the-rong">
        <div className="tk-o cp-o">
          <div className="o-so-mot"><span>Tổng chi</span><strong>{raw ? dinhDangSo(t.tong) + 'đ' : '—'}</strong></div>
          {oNhom.map((n) => (
            <button key={n.MaNhom} className={'o-so-mot' + (nhom === n.MaNhom ? ' cp-chon' : '')} aria-pressed={nhom === n.MaNhom} onClick={() => setNhom(nhom === n.MaNhom ? 'tatca' : n.MaNhom)}>
              <span>{n.Ten}</span><strong>{raw ? dinhDangSo(t.nhom[n.MaNhom] ?? 0) + 'đ' : '—'}</strong>
            </button>
          ))}
        </div>
        {Object.keys(t.xe).length > 0 && (
          <p className="ghi-chu">Chi phí xe theo từng xe: {Object.entries(t.xe).sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} ${dinhDangSo(n)}đ`).join(' · ')}</p>
        )}
      </section>

      <section className="the the-rong dh2-bang">
        <div className="dh2-tom"><span><b>{ds.length}</b> khoản · {dinhDangSo(ds.reduce((s, c) => s + c.SoTien, 0))}đ{nhom !== 'tatca' && ` · ${tenNhom(nhom)}`}{nhom !== 'tatca' && <> · <button className="nut-lien" onClick={() => setNhom('tatca')}>bỏ lọc</button></>}</span></div>
        {loi && <p className="loi">{loi}</p>}
        {!raw ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang">
            <thead><tr><th>Ngày</th><th style={{ textAlign: 'left' }}>Khoản chi</th><th>Số tiền</th></tr></thead>
            <tbody>
              {ds.length === 0 && <tr><td colSpan={3}>{trongKy.length === 0
                ? <KyTrong gi="chi phí" khoang={ky} dang={ma} dat={setMa} />
                : <span className="ghi-chu">Không có khoản nào thuộc nhóm {tenNhom(nhom)}. <button type="button" className="nut-lien" onClick={() => setNhom('tatca')}>Bỏ lọc</button></span>}</td></tr>}
              {ds.map((c) => (
                <tr key={c.id} className={laAdmin ? 'bam-duoc' : ''} onClick={() => laAdmin && (setForm(c), setTin(null), window.scrollTo(0, 0))}>
                  <td style={{ textAlign: 'left' }}>{hienNgay(c.Ngay)}</td>
                  <td style={{ textAlign: 'left' }}><strong>{tenNhom(c.Nhom)}</strong>
                    <small className="ghi-chu">{[c.HinhThuc === 'ChuyenKhoan' && 'CK', c.BienSo, c.TenNhanVien, c.GhiChu].filter(Boolean).join(' · ') || '—'}</small></td>
                  <td><strong>{dinhDangSo(c.SoTien)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {laAdmin && ds.length > 0 && <p className="ghi-chu">Bấm một dòng để sửa hoặc xoá.</p>}
      </section>
    </KhungLoc>
  )
}

function FormChiPhi({ cu, uid, tenToi, dm, xong, huy }: { cu: Ban | null; uid: string; tenToi: string; dm: NhomCP[]; xong: (t: string) => void; huy: () => void }) {
  const { ds: xe } = useNghe<{ BienSo: string; TrangThai?: string }>(() => collection(db, 'Xe'), [])
  const { ds: nv } = useNghe<{ HoTen: string; TrangThai?: string }>(() => collection(db, 'NguoiDung'), [])
  const [ngay, setNgay] = useState(cu?.Ngay ?? ngayVN())
  const [nhom, setNhom] = useState<string>(cu?.Nhom ?? '')
  const [tien, setTien] = useState(cu ? dinhDangSo(cu.SoTien) : '')
  const [xeId, setXeId] = useState(cu?.XeId ?? '')
  const [nvId, setNvId] = useState(cu?.NhanVienId ?? '')
  const [ghiChu, setGhiChu] = useState(cu?.GhiChu ?? '')
  const [hinhThuc, setHinhThuc] = useState<'TienMat' | 'ChuyenKhoan'>(cu?.HinhThuc ?? 'TienMat')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const nh = dm.find((n) => n.MaNhom === nhom)
  const coXe = nh?.GanVoi === 'xe', coNv = nh?.GanVoi === 'nhanvien'
  // Nút chọn: nhóm đang dùng + (khi sửa) nhóm cũ của phiếu dù đã ngưng.
  const chon = dm.filter((n) => n.TrangThai === 'Active' || n.MaNhom === cu?.Nhom).sort((a, b) => a.Ten.localeCompare(b.Ten, 'vi'))
  const tenNhom = (m: string) => dm.find((n) => n.MaNhom === m)?.Ten ?? m

  async function luu() {
    setLoi(null)
    if (!nhom) return setLoi('Chọn nhóm chi phí.')
    const x = (xe ?? []).find((v) => v.id === xeId)
    const n = (nv ?? []).find((v) => v.id === nvId)
    const c: CP = {
      Ngay: ngay, Nhom: nhom, SoTien: docSo(tien) ?? 0,
      XeId: coXe && x ? x.id : null, BienSo: coXe && x ? x.BienSo : null,
      NhanVienId: coNv && n ? n.id : null, TenNhanVien: coNv && n ? n.HoTen : null,
      GhiChu: ghiChu.trim() || null, HinhThuc: hinhThuc,
    }
    const l = kiemTraChiPhi(c, ngayVN(), nh, !cu || cu.Nhom !== nhom)
    if (l) return setLoi(l)
    setBan(true)
    try {
      if (cu) await suaKemNhatKy('ChiPhi', cu.id, 'update', { ...c, SuaBoi: uid, TenNguoiSua: tenToi, SuaLuc: serverTimestamp() },
        { hanhDong: 'sua', moTa: 'Sửa khoản chi', ten: `${tenNhom(nhom)} ${hienNgay(c.Ngay)}`, truoc: cu })
      else await addDoc(collection(db, 'ChiPhi'), { ...c, TaoBoi: uid, TenNguoiTao: tenToi, TaoLuc: serverTimestamp() })
      xong(`${cu ? 'Đã sửa' : 'Đã ghi'} ${tenNhom(nhom)} ${dinhDangSo(c.SoTien)}đ.`)
    } catch (e) {
      setLoi((e as Error).message); setBan(false)
    }
  }
  async function xoa() {
    if (!cu || !confirm(`Xoá khoản ${tenNhom(cu.Nhom)} ${dinhDangSo(cu.SoTien)}đ ngày ${hienNgay(cu.Ngay)}?`)) return
    setBan(true)
    try { await xoaKemNhatKy('ChiPhi', cu.id, cu, { moTa: 'Xoá khoản chi', ten: `${tenNhom(cu.Nhom)} ${dinhDangSo(cu.SoTien)}đ ${hienNgay(cu.Ngay)}` }); xong('Đã xoá khoản chi.') } catch (e) { setLoi((e as Error).message); setBan(false) }
  }

  return (
    <section className="the the-rong form-dm">
      <h2>{cu ? 'Sửa chi phí' : 'Ghi chi phí'}</h2>
      <div className="hang-nut nho">
        {chon.map((n) => <button key={n.MaNhom} type="button" className={nhom === n.MaNhom ? '' : 'nut-vien'} onClick={() => setNhom(n.MaNhom)}>{n.Ten}</button>)}
      </div>
      <label>Ngày<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      <div className="hang-nut nho" role="radiogroup" aria-label="Chi bằng">
        <button type="button" role="radio" aria-checked={hinhThuc === 'TienMat'} className={hinhThuc === 'TienMat' ? '' : 'nut-vien'} onClick={() => setHinhThuc('TienMat')}>Tiền mặt (két)</button>
        <button type="button" role="radio" aria-checked={hinhThuc === 'ChuyenKhoan'} className={hinhThuc === 'ChuyenKhoan' ? '' : 'nut-vien'} onClick={() => setHinhThuc('ChuyenKhoan')}>Chuyển khoản</button>
      </div>
      <label>Số tiền (đ) *<input inputMode="numeric" value={tien} placeholder="0" aria-label="Số tiền"
        onChange={(e) => { const n = docSo(e.target.value); setTien(n ? dinhDangSo(n) : '') }} /></label>
      {coXe && (
        <label>Xe<select value={xeId} onChange={(e) => setXeId(e.target.value)}>
          <option value="">— Chung / không rõ xe —</option>
          {(xe ?? []).filter((x) => x.TrangThai !== 'Inactive' || x.id === xeId).map((x) => <option key={x.id} value={x.id}>{x.BienSo}</option>)}
        </select></label>
      )}
      {coNv && (
        <label>Nhân viên<select value={nvId} onChange={(e) => setNvId(e.target.value)}>
          <option value="">— Nhiều người / chung —</option>
          {(nv ?? []).filter((x) => x.TrangThai !== 'Inactive' || x.id === nvId).sort((a, b) => a.HoTen.localeCompare(b.HoTen, 'vi')).map((x) => <option key={x.id} value={x.id}>{x.HoTen}</option>)}
        </select></label>
      )}
      <label>Ghi chú{nh?.BatBuocGhiChu && ' *'}<input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder={coNv ? 'VD: lương tháng 11' : coXe ? 'VD: đổ đầy bình, thay lốp…' : 'VD: tiền điện tháng 11…'} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : cu ? 'Lưu thay đổi' : 'Ghi chi phí'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
        {cu && <button className="nut-nguy" onClick={xoa} disabled={ban}>Xoá</button>}
      </div>
    </section>
  )
}
