// Sổ quỹ (07/12/2026, theo Mia). Hai quỹ tiền mặt + chuyển khoản, cộng lại từ
// chứng từ mỗi lần mở (không lưu số dư). Admin khai đầu kỳ + kiểm quỹ; Kế toán
// xem. Logic: src/lib/soQuy.ts.
import { useState } from 'react'
import { addDoc, collection, doc, query, serverTimestamp, where, type Timestamp } from 'firebase/firestore'
import { suaKemNhatKy } from '../lib/ghiNhatKy'
import { useQuyen } from '../lib/quyen'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { TEN_KY, kyBaoCao, type MaKy } from '../lib/baoCao'
import { taiXlsx } from '../lib/xuatExcel'
import { useDanhMucChiPhi } from '../lib/dungChiPhi'
import KhungLoc, { NhomLoc, ORadio } from '../components/KhungLoc'
import { ChonKyNgoai, KyTrong, NhomKy, tenKhoang } from '../components/ChonKy'
import { TEN_LOAI, TEN_QUY, dungSoQuy, soDuHienTai, soQuyTheoKy, tinhKiemQuy, type DauKy, type NguonSoQuy, type Quy } from '../lib/soQuy'

type Ky = MaKy | 'tatca'
const KY: Ky[] = ['homnay', 'homqua', '7ngay', 'thangnay', 'thangtruoc', 'tatca']
const tenKy = (k: Ky) => (k === 'tatca' ? 'Từ đầu kỳ' : TEN_KY[k])
const tien = (n: number) => dinhDangSo(n) + 'đ'
const coDau = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))

interface PhieuKiem { Ngay: string; DemTienMat: number; DemChuyenKhoan: number; TheoSoTienMat: number; TheoSoChuyenKhoan: number; ChenhLechTienMat: number; ChenhLechChuyenKhoan: number; GhiChu: string | null; TenNguoiTao: string; Luc?: Timestamp }

export default function SoQuy({ uid, tenToi }: { uid: string; tenToi: string }) {
  const { laAdmin, co } = useQuyen() // đầu kỳ: chỉ Admin; kiểm quỹ: quyền kiemquy
  const dkDoc = useNgheMot<DauKy>(() => doc(db, 'SoQuy', 'DauKy'), [])
  const homNay = ngayVN()
  // Chưa khai đầu kỳ: tạm cộng từ đầu năm, kèm cảnh báo to.
  const dk: DauKy = dkDoc ? { TienMat: dkDoc.TienMat, ChuyenKhoan: dkDoc.ChuyenKhoan, TuNgay: dkDoc.TuNgay } : { TienMat: 0, ChuyenKhoan: 0, TuNgay: homNay.slice(0, 4) + '-01-01' }
  const moc = dkDoc === undefined ? null : dk.TuNgay
  const tuMoc = (ten: string) => () => query(collection(db, ten), where('Ngay', '>=', moc ?? '9999'))
  const chuyen = useNghe<NguonSoQuy['chuyen'][number]>(() => query(collection(db, 'Chuyen'), where('NopTien.TrangThai', '==', 'DaNop')), [])
  const giao = useNghe<NguonSoQuy['giao'][number]>(tuMoc('PhieuGiao'), [moc])
  const thu = useNghe<NguonSoQuy['thu'][number]>(tuMoc('PhieuThu'), [moc])
  const chi = useNghe<NguonSoQuy['chiPhi'][number]>(tuMoc('ChiPhi'), [moc])
  const kiem = useNghe<PhieuKiem>(tuMoc('KiemQuy'), [moc])
  const nhap = useNghe<NonNullable<NguonSoQuy['nhap']>[number]>(tuMoc('PhieuNhap'), [moc])
  const traNCC = useNghe<NonNullable<NguonSoQuy['traNCC']>[number]>(tuMoc('TraNCC'), [moc])
  const thuNCC = useNghe<NonNullable<NguonSoQuy['thuNCC']>[number]>(tuMoc('ThuNCC'), [moc])
  const nopBu = useNghe<NonNullable<NguonSoQuy['nopBu']>[number]>(tuMoc('NopBu'), [moc])
  const dm = useDanhMucChiPhi()

  const [ky, setKy] = useState<Ky | 'tuy'>('thangnay')
  const [tuyChon, setTuyChon] = useState(() => kyBaoCao('7ngay'))
  const [quy, setQuy] = useState<Quy | 'tatca'>('tatca')
  const [chieu, setChieu] = useState<'tatca' | 'thu' | 'chi'>('tatca')
  const [tin, setTin] = useState<string | null>(null)
  const [moDauKy, setMoDauKy] = useState(false)
  const [soHien, setSoHien] = useState(200)

  const loi = chuyen.loi ?? giao.loi ?? thu.loi ?? chi.loi ?? kiem.loi ?? nhap.loi ?? traNCC.loi ?? thuNCC.loi ?? nopBu.loi
  const du = chuyen.ds && giao.ds && thu.ds && chi.ds && kiem.ds && nhap.ds && traNCC.ds && thuNCC.ds && nopBu.ds && dkDoc !== undefined
  const tatCa = du ? dungSoQuy({ chuyen: chuyen.ds!, giao: giao.ds!, thu: thu.ds!, chiPhi: chi.ds!, kiem: kiem.ds!, nhap: nhap.ds!, traNCC: traNCC.ds!, thuNCC: thuNCC.ds!, nopBu: nopBu.ds!, tenNhom: dm.ten }) : []
  const k = ky === 'tatca' ? { tu: dk.TuNgay, den: homNay } : ky === 'tuy' ? tuyChon : kyBaoCao(ky)
  const chonKy = { ds: KY, ten: tenKy, dang: ky, dat: setKy, khoang: tuyChon, datKhoang: setTuyChon }
  const sk = soQuyTheoKy(tatCa, dk, quy, k.tu, k.den)
  const hienCo = soDuHienTai(tatCa, dk)
  const dong = sk.dong.filter((d) => chieu === 'tatca' || (chieu === 'thu' ? d.SoTien > 0 : d.SoTien < 0))

  function xuat() {
    taiXlsx(`So quy ${k.tu} ${k.den}`, 'Sổ quỹ', ['Ngày', 'Loại', 'Diễn giải', 'Quỹ', 'Thu', 'Chi', 'Tồn quỹ'],
      dong.map((d) => [d.Ngay, TEN_LOAI[d.Loai], d.DienGiai, TEN_QUY[d.Quy], d.SoTien > 0 ? d.SoTien : '', d.SoTien < 0 ? -d.SoTien : '', d.TonSau]))
  }
  const r = <T extends string>(nhom: string, gt: T, dang: T, dat: (v: T) => void, nhan: string) => (
    <ORadio key={gt} nhom={nhom} gt={gt} dang={dang} dat={dat}>{nhan}</ORadio>
  )

  return (
    <KhungLoc nhan="Bộ lọc sổ quỹ" xemNhan={`Xem ${dong.length} dòng`}
      loc={<>
        <NhomKy nhom="sq-ky" {...chonKy} />
        <NhomLoc ten="Quỹ">{r('sq-quy', 'tatca' as Quy | 'tatca', quy, setQuy, 'Tổng quỹ')}{r('sq-quy', 'TienMat' as Quy | 'tatca', quy, setQuy, 'Tiền mặt')}{r('sq-quy', 'ChuyenKhoan' as Quy | 'tatca', quy, setQuy, 'Chuyển khoản')}</NhomLoc>
        <NhomLoc ten="Loại chứng từ">{r('sq-chieu', 'tatca' as typeof chieu, chieu, setChieu, 'Tất cả')}{r('sq-chieu', 'thu' as typeof chieu, chieu, setChieu, 'Phiếu thu')}{r('sq-chieu', 'chi' as typeof chieu, chieu, setChieu, 'Phiếu chi')}</NhomLoc>
      </>}
      dau={(nutLoc) => (
        <div className="dh2-hang">
          <h2 className="dh2-tieu">Sổ quỹ · {ky === 'tuy' ? tenKhoang(k) : tenKy(ky).toLowerCase()}</h2>
          <ChonKyNgoai {...chonKy} />
          <div className="dh2-nut">
            {nutLoc}
            <button className="nut-vien dh-nho" disabled={dong.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
          </div>
        </div>
      )}>
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loi && <p className="loi">{loi}</p>}
      {dkDoc === null && (
        <p className="canh-bao"><b>Chưa khai số dư đầu kỳ.</b> Con số dưới đây mới chỉ là "thu chi từ đầu năm trên app", <b>không phải</b> tiền đang có. {laAdmin ? 'Khai đầu kỳ (cuối trang) rồi mới kiểm quỹ được.' : 'Nhờ Admin khai đầu kỳ.'}</p>
      )}

      <section className="the the-rong">
        <div className="tk-o sq-bon tien-hai">
          <div className="o-so-mot"><span>Quỹ đầu kỳ</span><strong>{du ? tien(sk.dauKy) : '—'}</strong></div>
          <div className="o-so-mot"><span>Tổng thu</span><strong className="sq-thu">{du ? '+' + tien(sk.thu) : '—'}</strong></div>
          <div className="o-so-mot"><span>Tổng chi</span><strong className="sq-chi">{du ? (sk.chi ? '−' : '') + tien(sk.chi) : '—'}</strong></div>
          <div className="o-so-mot sq-ton"><span>Tồn quỹ</span><strong className={sk.cuoiKy < 0 ? 'sq-chi' : ''}>{du ? tien(sk.cuoiKy) : '—'}</strong></div>
        </div>
        <p className="ghi-chu">{hienNgay(k.tu < dk.TuNgay ? dk.TuNgay : k.tu)} → {hienNgay(k.den)} · {quy === 'tatca' ? 'cả hai quỹ' : TEN_QUY[quy].toLowerCase()}.
          {du && <> Hiện có: <b>{tien(hienCo.TienMat)}</b> tiền mặt · <b>{tien(hienCo.ChuyenKhoan)}</b> chuyển khoản.</>}</p>
      </section>

      <section className="the the-rong dh2-bang">
        {!du ? <p>Đang tải…</p> : (
          <table className="bang-ton tk-bang sq-bang">
            <thead><tr><th>Ngày</th><th style={{ textAlign: 'left' }}>Diễn giải</th><th>Thu / chi</th><th>Tồn quỹ</th></tr></thead>
            <tbody>
              {dong.length === 0 && <tr><td colSpan={4}>{quy !== 'tatca' || chieu !== 'tatca'
                ? <span className="ghi-chu">Không có phát sinh nào khớp bộ lọc. <button type="button" className="nut-lien" onClick={() => { setQuy('tatca'); setChieu('tatca') }}>Bỏ lọc</button></span>
                : <KyTrong gi="phát sinh" khoang={k} dang={ky} dat={setKy} />}</td></tr>}
              {dong.slice(0, soHien).map((d) => (
                <tr key={`${d.Ma}-${d.Quy}-${d.Loai}-${d.SoTien}`}>
                  <td style={{ textAlign: 'left' }}>{hienNgay(d.Ngay)}</td>
                  <td style={{ textAlign: 'left' }}><strong>{TEN_LOAI[d.Loai]}</strong>{quy === 'tatca' && <span className="ghi-chu"> · {d.Quy === 'TienMat' ? 'TM' : 'CK'}</span>}
                    <small className="ghi-chu"><span className="sq-ngay-hep">{hienNgay(d.Ngay)} · </span>{d.DienGiai || '—'}</small></td>
                  <td><strong className={d.SoTien > 0 ? 'sq-thu' : 'sq-chi'}>{coDau(d.SoTien)}</strong></td>
                  <td>{dinhDangSo(d.TonSau)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {dong.length > soHien && <button className="nut-vien" onClick={() => setSoHien(soHien + 200)}>Xem thêm {Math.min(200, dong.length - soHien)} dòng</button>}
      </section>

      {/* Kiểm quỹ dùng CHÍNH số vừa cộng (từ đầu kỳ, không theo kỳ đang lọc) — đếm két là đếm tất cả. */}
      {du && <KiemQuy laAdmin={co('kiemquy')} uid={uid} tenToi={tenToi} theoSo={hienCo} daKhai={!!dkDoc} ds={kiem.ds ?? []} xong={setTin} />}

      {laAdmin && (
        <section className="the the-rong">
          <button className="nut-gap" onClick={() => setMoDauKy(!moDauKy)} aria-expanded={moDauKy}>
            <span>Số dư đầu kỳ</span>
            <span className="ghi-chu">{dkDoc ? `${tien(dkDoc.TienMat + dkDoc.ChuyenKhoan)} từ ${hienNgay(dkDoc.TuNgay)}` : 'chưa khai'} {moDauKy ? '▲' : '▼'}</span>
          </button>
          {moDauKy && dkDoc !== undefined && <FormDauKy cu={dkDoc} uid={uid} xong={(t) => { setTin(t); setMoDauKy(false) }} />}
        </section>
      )}
    </KhungLoc>
  )
}

function FormDauKy({ cu, uid, xong }: { cu: DauKy | null; uid: string; xong: (t: string) => void }) {
  const [tm, setTm] = useState(cu ? dinhDangSo(cu.TienMat) : '')
  const [ck, setCk] = useState(cu ? dinhDangSo(cu.ChuyenKhoan) : '')
  const [tu, setTu] = useState(cu?.TuNgay ?? ngayVN())
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function luu() {
    if (cu && !confirm('Đổi số dư đầu kỳ làm đổi TOÀN BỘ số tồn quỹ và mọi lần kiểm quỹ sau mốc này. Chắc chắn?')) return
    setBan(true); setLoi(null)
    try {
      await suaKemNhatKy('SoQuy', 'DauKy', 'set', { TienMat: docSo(tm) ?? 0, ChuyenKhoan: docSo(ck) ?? 0, TuNgay: tu, SuaBoi: uid, SuaLuc: serverTimestamp() },
        { hanhDong: 'sua', moTa: cu ? 'Sửa số dư đầu kỳ sổ quỹ' : 'Khai số dư đầu kỳ sổ quỹ', ten: 'Sổ quỹ', truoc: cu })
      xong('Đã lưu số dư đầu kỳ.')
    } catch (e) { setLoi((e as Error).message); setBan(false) }
  }
  const o = (v: string, dat: (s: string) => void, nhan: string) => (
    <label>{nhan}<input inputMode="numeric" value={v} placeholder="0" aria-label={nhan} onChange={(e) => { const n = docSo(e.target.value); dat(n ? dinhDangSo(n) : '') }} /></label>
  )
  return (
    <div className="form-dm">
      <p className="ghi-chu">Tiền thật trong két và trong tài khoản <b>vào đầu ngày bắt đầu ghi sổ</b>. Chứng từ trước ngày này không được cộng.</p>
      {o(tm, setTm, 'Tiền mặt đầu kỳ (đ)')}
      {o(ck, setCk, 'Chuyển khoản đầu kỳ (đ)')}
      <label>Bắt đầu từ ngày<input type="date" value={tu} max={ngayVN()} onChange={(e) => e.target.value && setTu(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut"><button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : 'Lưu số dư đầu kỳ'}</button></div>
    </div>
  )
}

function KiemQuy({ laAdmin, uid, tenToi, theoSo, daKhai, ds, xong }: {
  laAdmin: boolean; uid: string; tenToi: string; theoSo: Record<Quy, number>; daKhai: boolean; ds: PhieuKiem[]; xong: (t: string) => void
}) {
  const [mo, setMo] = useState(false)
  const [tm, setTm] = useState('')
  const [ck, setCk] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const dem = { TienMat: tm.trim() ? docSo(tm) ?? 0 : null, ChuyenKhoan: ck.trim() ? docSo(ck) ?? 0 : null }
  const kq = tinhKiemQuy(dem, theoSo)
  const coLech = kq.ChenhLechTienMat !== 0 || kq.ChenhLechChuyenKhoan !== 0
  const lich = ds.slice().sort((a, b) => (b.Luc?.toMillis() ?? 0) - (a.Luc?.toMillis() ?? 0)).slice(0, 10)

  async function luu() {
    setLoi(null)
    if (dem.TienMat === null && dem.ChuyenKhoan === null) return setLoi('Nhập số tiền đếm được (ít nhất một quỹ).')
    if (coLech && !ghiChu.trim()) return setLoi('Có chênh lệch — ghi chú lý do (hoặc "chưa rõ").')
    if (!confirm(coLech ? `Ghi phiếu kiểm quỹ: ${[kq.ChenhLechTienMat && `tiền mặt ${coDau(kq.ChenhLechTienMat)}đ`, kq.ChenhLechChuyenKhoan && `CK ${coDau(kq.ChenhLechChuyenKhoan)}đ`].filter(Boolean).join(', ')} vào sổ? Phiếu không sửa / xoá được.` : 'Quỹ khớp sổ. Ghi phiếu kiểm quỹ?')) return
    setBan(true)
    try {
      await addDoc(collection(db, 'KiemQuy'), { ...kq, Ngay: ngayVN(), GhiChu: ghiChu.trim() || null, TaoBoi: uid, TenNguoiTao: tenToi, Luc: serverTimestamp() })
      setMo(false); setTm(''); setCk(''); setGhiChu(''); setBan(false)
      xong(coLech ? 'Đã ghi kiểm quỹ — chênh lệch đã vào sổ thành dòng thu / chi.' : 'Đã ghi kiểm quỹ — khớp sổ.')
    } catch (e) { setLoi((e as Error).message); setBan(false) }
  }
  const o = (v: string, dat: (s: string) => void, nhan: string, so: number, lech: number, go: boolean) => (
    <label>{nhan} <small className="ghi-chu">(sổ: {tien(so)})</small>
      <input inputMode="numeric" value={v} placeholder="bỏ trống = không kiểm" aria-label={nhan} onChange={(e) => { const n = docSo(e.target.value); dat(n !== null && Number.isFinite(n) ? dinhDangSo(n) : '') }} />
      {go && <small className={lech === 0 ? 'sq-thu' : lech < 0 ? 'sq-chi' : 'canh-bao-chu'}>{lech === 0 ? '✓ Khớp sổ' : lech < 0 ? `THIẾU ${tien(-lech)}` : `THỪA ${tien(lech)}`}</small>}
    </label>
  )

  return (
    <section className="the the-rong">
      <h2>Kiểm quỹ</h2>
      <details className="hd-gon"><summary>ⓘ Cách kiểm quỹ</summary><p className="ghi-chu">Đếm tiền thật trong két, xem số dư tài khoản trên app ngân hàng, rồi nhập vào đây. Chênh lệch tự thành một dòng thu (thừa) / chi (thiếu) trong sổ — không gán đè số dư.</p></details>
      {laAdmin && !mo && <button disabled={!daKhai} onClick={() => setMo(true)}>{daKhai ? '+ Kiểm quỹ' : 'Khai số dư đầu kỳ trước khi kiểm quỹ'}</button>}
      {mo && (
        <div className="form-dm">
          {o(tm, setTm, 'Tiền mặt đếm được (đ)', theoSo.TienMat, kq.ChenhLechTienMat, dem.TienMat !== null)}
          {o(ck, setCk, 'Số dư tài khoản (đ)', theoSo.ChuyenKhoan, kq.ChenhLechChuyenKhoan, dem.ChuyenKhoan !== null)}
          <label>Ghi chú{coLech && ' *'}<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: thiếu do chưa ghi chi phí đổ xăng…" /></label>
          {loi && <p className="loi" role="alert">{loi}</p>}
          <div className="hang-nut">
            <button onClick={luu} disabled={ban}>{ban ? 'Đang ghi…' : 'Ghi phiếu kiểm quỹ'}</button>
            <button className="nut-vien" onClick={() => setMo(false)} disabled={ban}>Huỷ</button>
          </div>
        </div>
      )}
      {lich.length > 0 && (
        <ul className="ds-nv">
          {lich.map((p, i) => (
            <li key={i} className="dong-nv"><div className="dong-nv-than">
              <p><strong>{hienNgay(p.Ngay)}</strong> · {p.TenNguoiTao}{p.GhiChu && <span className="ghi-chu"> — {p.GhiChu}</span>}</p>
              <p className="ghi-chu">Tiền mặt: đếm {tien(p.DemTienMat)} / sổ {tien(p.TheoSoTienMat)}{p.ChenhLechTienMat ? <b className={p.ChenhLechTienMat < 0 ? 'sq-chi' : ''}> ({coDau(p.ChenhLechTienMat)})</b> : ' ✓'}
                {' · '}CK: {tien(p.DemChuyenKhoan)} / {tien(p.TheoSoChuyenKhoan)}{p.ChenhLechChuyenKhoan ? <b className={p.ChenhLechChuyenKhoan < 0 ? 'sq-chi' : ''}> ({coDau(p.ChenhLechChuyenKhoan)})</b> : ' ✓'}</p>
            </div></li>
          ))}
        </ul>
      )}
    </section>
  )
}
