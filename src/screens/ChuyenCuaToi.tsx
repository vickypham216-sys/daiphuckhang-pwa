// Màn "Chuyến của tôi" — tài xế, phụ xe xem MỌI chuyến chưa xong của mình (kể cả ngày cũ /
// ngày mai) + chuyến đã xong của ngày đang chọn.
// Không còn bước kho xuất / tài xế nhận (10/12/2026): bấm Giao lần đầu → máy chủ
// tự lập phiếu xuất theo đơn (batDauGiao). Kho đếm lại lúc chốt chuyến.
// Giao từng khách + đơn tại chỗ: GiaoHang.tsx (chạy được khi mất sóng).
import { useEffect, useRef, useState } from 'react'
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, waitForPendingWrites, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { diemGiaoCua, hienNgay, ngayVN, tomTatDong, type DonHang } from '../lib/donHang'
import DsDiemGiao from '../components/DsDiemGiao'
import { CHUYEN_CHUA_XONG, TEN_TRANG_THAI_CHUYEN, chuyenCuaToi, type Chuyen } from '../lib/dieuPhoi'
import { gioPhut, type PhieuXuat } from '../lib/xuatKho'
import { TEN_PTTT } from '../lib/dsDon'
import { dinhDangSo } from '../lib/so'
import type { TaiKhoanNhan } from '../lib/vietQR'
import type { BanGhi } from './DanhMuc'
import FormGiao from './GiaoHang'
import FormThuNo from './ThuNo'
import type { PhieuThuSo } from '../../functions/src/thuNoLogic'
import { gopTheoTon, idTon, lapBangTon } from '../../functions/src/tonTheo'
import type { DongGiao, ThanhToan } from '../../functions/src/giaoLogic'
import NutAnhHoaDon from '../components/NutAnhHoaDon'
import { maHoaDon, type HoaDon } from '../lib/hoaDon'

interface PhieuGiao {
  DonId: string | null
  TaiCho: boolean
  TenKhach: string
  Dong: DongGiao[]
  TT: ThanhToan
  PhaiThu: number
  KhongGiao: boolean
  GhiChuGiao?: string | null
  /** Còn nằm trên máy, chưa gửi lên máy chủ (mất sóng). */
  chuaGui: boolean
}

/** Nghe phiếu giao của chuyến, kèm cờ "chưa gửi" (đang chờ mạng). */
function usePhieuGiao(chuyenId: string, bat: boolean) {
  const [ds, setDs] = useState<CoId<PhieuGiao>[]>([])
  useEffect(() => {
    if (!bat) return setDs([])
    return onSnapshot(query(collection(db, 'PhieuGiao'), where('ChuyenId', '==', chuyenId)), { includeMetadataChanges: true }, (s) =>
      setDs(s.docs.map((x) => ({ ...(x.data() as PhieuGiao), id: x.id, chuaGui: x.metadata.hasPendingWrites }))),
    )
  }, [chuyenId, bat])
  return ds
}

interface PhieuThu extends PhieuThuSo { TenKhach: string; chuaGui: boolean }

function usePhieuThu(chuyenId: string, bat: boolean) {
  const [ds, setDs] = useState<CoId<PhieuThu>[]>([])
  useEffect(() => {
    if (!bat) return setDs([])
    return onSnapshot(query(collection(db, 'PhieuThu'), where('ChuyenId', '==', chuyenId)), { includeMetadataChanges: true }, (s) =>
      setDs(s.docs.map((x) => ({ ...(x.data() as PhieuThu), id: x.id, chuaGui: x.metadata.hasPendingWrites }))),
    )
  }, [chuyenId, bat])
  return ds
}

interface ChungProps { uid: string; tenToi: string; sanPham: CoId<BanGhi>[]; khach: CoId<BanGhi>[]; tk: TaiKhoanNhan | null | undefined }

function TheChuyen({ c, ...chung }: { c: CoId<Chuyen> } & ChungProps) {
  const { uid } = chung
  // Đơn của chuyến theo ChuyenId (không theo ngày giao — đơn ngày cũ vẫn ra).
  const { ds: donDs } = useNghe<DonHang>(() => query(collection(db, 'DonHang'), where('ChuyenId', '==', c.id)), [c.id])
  const don = new Map((donDs ?? []).map((d) => [d.id, d]))
  const phieu = useNgheMot<PhieuXuat>(() => (c.TrangThai === 'LapKeHoach' ? null : doc(db, 'PhieuXuat', c.id)), [c.id, c.TrangThai])
  const dangGiao = c.TrangThai === 'DangGiao'
  // Chưa bắt đầu: bấm Giao / Đơn tại chỗ / Thu nợ lần đầu sẽ gọi batDauGiao.
  const chuaBatDau = c.TrangThai === 'LapKeHoach' || c.TrangThai === 'DaXuatKho'
  const moDuoc = dangGiao || chuaBatDau
  const phieuGiao = usePhieuGiao(c.id, dangGiao || c.TrangThai === 'VeKho' || c.TrangThai === 'HoanThanh')
  const [ban, setBan] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [moGiao, setMoGiao] = useState<string | 'taicho' | 'thuno' | null>(null)
  const phieuThu = usePhieuThu(c.id, dangGiao || c.TrangThai === 'VeKho' || c.TrangThai === 'HoanThanh')

  // Hàng còn trên xe chưa giao = xuất − đã giao (theo phiếu của chuyến này).
  // Hàng KM tồn chung (tonTheo.ts): tính theo mã gốc — giao KM trừ vào bình gốc trên xe.
  const bangTon = lapBangTon(chung.sanPham.map((s) => ({ id: s.id, TonTheo: s.TonTheo })))
  const conTrenXe: Record<string, number> = gopTheoTon(phieu?.DauChuyen?.Hang, bangTon)
  for (const d of phieu?.Dong ?? []) conTrenXe[idTon(bangTon, d.SanPhamId)] = (conTrenXe[idTon(bangTon, d.SanPhamId)] ?? 0) + d.SoLuong
  for (const p of phieuGiao) for (const d of p.Dong) conTrenXe[idTon(bangTon, d.SanPhamId)] = (conTrenXe[idTon(bangTon, d.SanPhamId)] ?? 0) - d.SoLuong
  const giaoTheoDon = new Map(phieuGiao.filter((p) => p.DonId).map((p) => [p.DonId!, p]))
  const taiCho = phieuGiao.filter((p) => p.TaiCho)
  const tong = phieuGiao.reduce((t, p) => ({ tm: t.tm + p.TT.TienMat, ck: t.ck + p.TT.ChuyenKhoan, no: t.no + p.TT.GhiNo }), { tm: 0, ck: 0, no: 0 })
  // Thu nợ: tiền mặt thu (trừ tiền cọc trả lại khách) cũng phải nộp.
  for (const t of phieuThu) { tong.tm += t.TienMat - t.TienHoanCoc; tong.ck += t.ChuyenKhoan }
  const soChuaGui = phieuGiao.filter((p) => p.chuaGui).length + phieuThu.filter((p) => p.chuaGui).length
  const xongGiao = (t: string) => { setTin(t); setMoGiao(null) }
  const conDonChuaGiao = c.DonIds.filter((id) => !giaoTheoDon.has(id) && don.get(id)?.TrangThai !== 'Huy').length

  function veKho() {
    if (!confirm(`Xong giao, về kho?\n\nTiền mặt phải nộp kế toán: ${dinhDangSo(tong.tm)}đ.\nSau khi bấm sẽ không ghi thêm phiếu giao cho chuyến này được.`)) return
    // Không await: mất sóng vẫn bấm được. Firestore gửi lệnh này SAU mọi phiếu
    // giao ghi trước nó, nên kho sẽ thấy đủ phiếu khi thấy "Về kho".
    updateDoc(doc(db, 'Chuyen', c.id), { TrangThai: 'VeKho', VeKhoLuc: serverTimestamp(), VeKhoBoi: uid }).catch((e) =>
      alert(`Không gửi được "về kho": ${(e as Error).message}`),
    )
    setTin('Đã báo về kho — chuyến tự chốt, không cần thủ kho đếm. Nộp tiền mặt cho kế toán.')
  }

  // 19/12/2026 (Vicky): bỏ bước thủ kho chốt cuối ngày — "Về kho" là tự chốt (không đếm,
  // hàng còn lại để trên xe, công nợ ghi luôn). Chờ mọi phiếu giao lên máy chủ rồi mới gọi,
  // để máy chủ thấy đủ phiếu. Lỗi/mất mạng: thử lại khi có mạng hoặc bấm nút.
  const [chot, setChot] = useState<'cho' | 'dang' | 'loi'>('cho')
  const [loiChot, setLoiChot] = useState('')
  const daGoi = useRef(false)
  const [lanThu, setLanThu] = useState(0)
  useEffect(() => {
    if (c.TrangThai !== 'VeKho' || daGoi.current) return
    const thu = () => {
      if (!navigator.onLine || daGoi.current) return
      daGoi.current = true
      setChot('dang')
      waitForPendingWrites(db)
        .then(() => goi('tuChotChuyen', { ChuyenId: c.id }))
        .then(() => setChot('cho'))
        .catch((e) => { daGoi.current = false; setChot('loi'); setLoiChot(loiMayChu(e)) })
    }
    thu()
    window.addEventListener('online', thu)
    return () => window.removeEventListener('online', thu)
  }, [c.id, c.TrangThai, lanThu])

  /** Mở form; chuyến chưa bắt đầu thì báo máy chủ bắt đầu giao trước (cần mạng lần đầu). */
  async function mo(gi: string) {
    setTin(null)
    setLoi(null)
    if (!dangGiao) {
      setBan(true)
      try {
        const kq = await goi<{ canhBao?: string[] }>('batDauGiao', { ChuyenId: c.id })
        if (kq?.canhBao?.length) setTin(`Đã bắt đầu giao. Lưu ý sổ kho: ${kq.canhBao.join('; ')}`)
      } catch (e) {
        setLoi(loiMayChu(e))
        return
      } finally {
        setBan(false)
      }
    }
    setMoGiao(gi)
  }

  // Đơn đã huỷ (chưa giao) không hiện cho tài xế (Vicky 10/12/2026) — chỉ đếm một dòng nhỏ.
  const dsDon = c.DonIds.map((id) => don.get(id)).filter((d): d is CoId<DonHang> => !!d && (d.TrangThai !== 'Huy' || giaoTheoDon.has(d.id)))
  const soHuy = c.DonIds.filter((id) => don.get(id)?.TrangThai === 'Huy' && !giaoTheoDon.has(id)).length
  // Chuyến chưa bắt đầu mà mọi đơn đã huỷ: không còn gì để giao → ẩn hẳn.
  if (chuaBatDau && donDs && dsDon.length === 0) return null
  return (
    <section className="the the-rong chuyen">
      <div className="chuyen-dau">
        <h2>{c.BienSo} · Chuyến {c.SoChuyen} <small className={c.Ngay < ngayVN() && (CHUYEN_CHUA_XONG as string[]).includes(c.TrangThai) ? 'chu-loi' : 'ghi-chu'}>{hienNgay(c.Ngay)}</small></h2>
        <span className="nhan-tt tt-DaGan">{chuaBatDau ? 'Chưa bắt đầu' : TEN_TRANG_THAI_CHUYEN[c.TrangThai]}</span>
      </div>
      <p className="ghi-chu">Tài xế: {c.TaiXe.HoTen}{c.PhuXe.length > 0 && ` · Phụ xe: ${c.PhuXe.map((p) => p.HoTen).join(', ')}`}</p>
      {c.GhiChu && <p className="ghi-chu">📝 {c.GhiChu}</p>}

      {chuaBatDau && <p className="ghi-chu">Bấm <b>Giao</b> ở khách đầu tiên để bắt đầu chuyến (cần có mạng lúc bấm). Hàng lên xe tự tính theo đơn; kho đếm lại khi chốt chuyến.</p>}
      {phieu && phieu.TrangThai === 'DaNhan' && (
        <details className="ghi-chu">
          <summary>Hàng lên xe{phieu.TuDong ? ' (tự tính theo đơn)' : ` · ${phieu.TenNguoiNhan} nhận lúc ${gioPhut(phieu.NhanLuc)}`}</summary>
          <table className="bang-chi-tiet bang-to">
            <tbody>
              {phieu.Dong.map((d) => (
                <tr key={d.SanPhamId}><td>{d.Ten}</td><td><strong>{d.SoLuong}</strong> {d.DonVi.toLowerCase()}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}

      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {soChuaGui > 0 && <p className="canh-bao">⏳ {soChuaGui} phiếu (giao / thu nợ) đang lưu trên máy, sẽ tự gửi khi có sóng. Đừng xoá app / dữ liệu trình duyệt.</p>}
      {phieuGiao.length > 0 && (
        <p className="ghi-chu">
          Đã thu: tiền mặt <strong>{dinhDangSo(tong.tm)}đ</strong> · CK {dinhDangSo(tong.ck)}đ · ghi nợ {dinhDangSo(tong.no)}đ
        </p>
      )}

      <h3>Thứ tự giao ({dsDon.length} khách){soHuy > 0 && <small className="ghi-chu"> · {soHuy} đơn đã huỷ, không giao</small>}</h3>
      {donDs && dsDon.length === 0 && <p className="ghi-chu">Chuyến không còn đơn nào cần giao.{dangGiao ? ' Bấm "Xong giao, về kho" để chốt chuyến.' : ''}</p>}
      <ol className="ds-don-chuyen">
        {dsDon.map((d) => {
          const pg = giaoTheoDon.get(d.id)
          return (
            <li key={d.id} className={pg ? 'da-giao' : ''}>
              <span>
                <strong>{d.TenKhach}</strong>
                <small>📍 {d.DiaChi}</small>
                {diemGiaoCua(d).length > 0 && <small className="giao-ho">🚚 Giao hộ {diemGiaoCua(d).length} điểm — tiền, vỏ ghi chung cho đại lý; khách nợ ghi phiếu tay:</small>}
                {diemGiaoCua(d).length > 0 && <DsDiemGiao ds={diemGiaoCua(d)} />}
                {d.SoDienThoai && <small>📞 <a className="goi" href={`tel:${d.SoDienThoai}`}>{d.SoDienThoai}</a></small>}
                <small>{tomTatDong(d.Dong)}</small>
                {d.ThanhToanDuKien && <small>💳 Khách hẹn trả: <b>{TEN_PTTT[d.ThanhToanDuKien]}</b></small>}
                {(d.GhiChuKhach || d.GhiChu) && <small>📝 {[d.GhiChuKhach, d.GhiChu].filter(Boolean).join(' · ')}</small>}
                {pg && (
                  <small className={pg.KhongGiao ? 'chu-loi' : 'chu-tot'}>
                    {pg.KhongGiao ? '✖ Không giao được' : `✔ Đã giao · thu ${dinhDangSo(pg.PhaiThu)}đ`}{pg.chuaGui && ' · ⏳ chưa gửi'}
                  </small>
                )}
                {pg?.GhiChuGiao && <small className="ghi-chu-don">🚚 {pg.GhiChuGiao}</small>}
                {pg && !pg.KhongGiao && <span className="hang-nut nho"><NutAnhHoaDon id={pg.id} h={pg as unknown as HoaDon} ma={maHoaDon(d.id, d.MaDon)} nho /></span>}
              </span>
              {moDuoc && !pg && d.TrangThai !== 'Huy' && moGiao !== d.id && (
                <button className="nut-giao" disabled={ban} onClick={() => mo(d.id)}>{ban ? '…' : 'Giao'}</button>
              )}
              {moGiao === d.id && (
                <FormGiao c={c} don={d} conTrenXe={conTrenXe} tuDo={!phieu || !!phieu.TuDong} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />
              )}
            </li>
          )
        })}
      </ol>

      {/* Tài xế không bán tại chỗ (Vicky 15/12/2026): bỏ nút; phiếu tại chỗ cũ (nếu có) vẫn hiện. */}
      {taiCho.length > 0 && <h3>Đơn tại chỗ ({taiCho.length})</h3>}
      {taiCho.map((p) => (
        <p key={p.id} className="ghi-chu">
          ✔ {p.TenKhach}: {p.Dong.map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ')} · {dinhDangSo(p.PhaiThu)}đ{p.chuaGui && ' · ⏳ chưa gửi'}
        </p>
      ))}
      {dangGiao && phieu && (
        <p className="ghi-chu">
          Hàng chưa giao trên xe: {Object.entries(conTrenXe).filter(([, n]) => n !== 0)
            .map(([id, n]) => `${String(chung.sanPham.find((x) => x.id === id)?.Ten ?? phieu.Dong.find((d) => d.SanPhamId === id)?.Ten ?? id)}: ${n}`).join(' · ') || 'hết'}
        </p>
      )}
      {(phieuThu.length > 0 || moDuoc) && <h3>Thu nợ ({phieuThu.length})</h3>}
      {phieuThu.map((t) => (
        <p key={t.id} className="ghi-chu">
          ✔ {t.TenKhach}: {[t.TienMat + t.ChuyenKhoan > 0 && `${dinhDangSo(t.TienMat + t.ChuyenKhoan)}đ`,
            Object.values(t.TraVo).reduce((a, b) => a + b, 0) > 0 && `${Object.values(t.TraVo).reduce((a, b) => a + b, 0)} vỏ`,
            t.TienHoanCoc > 0 && `hoàn cọc ${dinhDangSo(t.TienHoanCoc)}đ`].filter(Boolean).join(', ')}{t.chuaGui && ' · ⏳ chưa gửi'}
        </p>
      ))}
      {moDuoc && !moGiao && (
        <div className="hang-nut">
          <button className="nut-vien" disabled={ban} onClick={() => mo('thuno')}>+ Thu nợ</button>
        </div>
      )}
      {moGiao === 'thuno' && <FormThuNo c={c} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />}
      {moGiao === 'taicho' && <FormGiao c={c} conTrenXe={conTrenXe} tuDo={!phieu || !!phieu.TuDong} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />}

      {dangGiao && !moGiao && (
        conDonChuaGiao > 0
          ? <p className="ghi-chu">Còn {conDonChuaGiao} khách chưa ghi giao. Khách không nhận thì vẫn bấm "Giao", tick "Không giao được" và ghi lý do.</p>
          : <button className="nut-to" onClick={veKho}>🏁 Xong giao, về kho</button>
      )}
      {c.TrangThai === 'VeKho' && (chot === 'loi'
        ? <p className="canh-bao">Chưa tự chốt được chuyến: {loiChot} <button type="button" onClick={() => setLanThu((x) => x + 1)}>Thử lại</button></p>
        : <p className="tin-tot">Đã về kho — đang chốt chuyến{navigator.onLine ? '…' : ' (chờ có mạng)'}. Nộp {dinhDangSo(tong.tm)}đ tiền mặt cho kế toán.</p>)}
      {c.TrangThai === 'HoanThanh' && c.NopTien && (
        <p className={c.NopTien.TrangThai === 'ChoNop' ? 'canh-bao' : 'tin-tot'}>
          {c.NopTien.TrangThai === 'ChoNop' ? `Chuyến đã chốt. Chờ nộp ${dinhDangSo(c.NopTien.PhaiNop)}đ cho kế toán.`
            : c.NopTien.TrangThai === 'DaNop' ? `Kế toán đã nhận ${dinhDangSo(c.NopTien.SoNhan ?? 0)}đ.` : 'Chuyến đã chốt.'}
        </p>
      )}
    </section>
  )
}

export default function ChuyenCuaToi({ uid, tenToi }: { uid: string; tenToi: string }) {
  const { ds: sanPham } = useNghe<BanGhi>(() => collection(db, 'SanPham'), [])
  const { ds: khach } = useNghe<BanGhi>(() => collection(db, 'KhachHang'), [])
  const tk = useNgheMot<TaiKhoanNhan>(() => doc(db, 'CaiDat', 'ThanhToan'), [])
  const homNay = ngayVN()
  const [ngay, setNgay] = useState(homNay)
  const { ds: chuaXong, loi } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('TrangThai', 'in', CHUYEN_CHUA_XONG)), [])
  const { ds: chuyen, loi: loi2 } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('Ngay', '==', ngay)), [ngay])
  const tatCa = chuyenCuaToi(chuaXong ?? [], chuyen ?? [], uid)
  // Chuyến chưa bắt đầu mà mọi đơn đã huỷ: ẩn (không đếm vào "chưa xong").
  const idChuaBD = tatCa.filter((c) => c.TrangThai === 'LapKeHoach' || c.TrangThai === 'DaXuatKho').map((c) => c.id).sort().slice(0, 30)
  const { ds: donChuaBD } = useNghe<DonHang>(
    () => query(collection(db, 'DonHang'), where('ChuyenId', 'in', idChuaBD.length ? idChuaBD : ['-'])), [idChuaBD.join(',')])
  const conDon = new Set((donChuaBD ?? []).filter((d) => d.TrangThai !== 'Huy').map((d) => d.ChuyenId))
  const cuaToi = tatCa.filter((c) => !idChuaBD.includes(c.id) || !donChuaBD || conDon.has(c.id))
  const conLai = cuaToi.filter((c) => (CHUYEN_CHUA_XONG as string[]).includes(c.TrangThai))
  const cu = conLai.filter((c) => c.Ngay < homNay)
  return (
    <div className="man">
      <section className="the the-rong">
        <div className="hang-ngay">
          <h2>Chuyến của tôi</h2>
          <label className="ghi-chu">Xem chuyến đã xong ngày
            <input type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} aria-label="Xem chuyến đã xong theo ngày" />
          </label>
        </div>
        <p className="ghi-chu">Chuyến chưa xong luôn hiện ở đây, bất kể ngày. {conLai.length ? `Đang có ${conLai.length} chuyến chưa xong.` : ''}</p>
        {cu.length > 0 && (
          <p className="canh-bao">⚠ {cu.length} chuyến ngày cũ chưa xong ({cu.map((c) => `${hienNgay(c.Ngay)} · ${c.BienSo} C${c.SoChuyen}`).join(', ')}). Giao nốt hoặc báo điều phối / kho xử lý.</p>
        )}
        {(loi || loi2) && <p className="loi">{loi ?? loi2}</p>}
        {chuaXong && chuyen && cuaToi.length === 0 && <p className="ghi-chu">Không có chuyến nào chưa xong, và không có chuyến nào ngày {hienNgay(ngay)}.</p>}
      </section>
      {cuaToi.map((c) => (
        <TheChuyen key={c.id} c={c} uid={uid} tenToi={tenToi} tk={tk}
          sanPham={(sanPham ?? []).filter((x) => x.TrangThai !== 'Inactive')}
          khach={(khach ?? []).filter((x) => x.TrangThai !== 'Inactive')} />
      ))}
    </div>
  )
}
