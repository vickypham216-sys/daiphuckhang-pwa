// Màn "Chuyến của tôi" — tài xế, phụ xe xem MỌI chuyến chưa xong của mình (kể cả ngày cũ /
// ngày mai) + chuyến đã xong của ngày đang chọn.
// Không còn bước kho xuất / tài xế nhận (10/12/2026): bấm Giao lần đầu → máy chủ
// tự lập phiếu xuất theo đơn (batDauGiao). Kho đếm lại lúc chốt chuyến.
// Giao từng khách + đơn tại chỗ: GiaoHang.tsx (chạy được khi mất sóng).
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { collection, doc, getDocFromServer, onSnapshot, query, serverTimestamp, updateDoc, waitForPendingWrites, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { diemGiaoCua, hienNgay, ngayVN, tongTien, type DonHang } from '../lib/donHang'
import NhaKhach, { DsNhaDiemGiao, NutDuong, useViTriKhach } from '../components/NhaKhach'
import { CHUYEN_CHUA_XONG, TEN_TRANG_THAI_CHUYEN, chuyenCuaToi, type Chuyen } from '../lib/dieuPhoi'
import { gioPhut, type PhieuXuat } from '../lib/xuatKho'
import { TEN_PTTT } from '../lib/dsDon'
import { cuonToi } from '../lib/cuonToi'
import { dinhDangSo } from '../lib/so'
import type { TaiKhoanNhan } from '../lib/vietQR'
import type { BanGhi } from './DanhMuc'
import FormGiao from './GiaoHang'
import AnhPhieu from '../components/AnhPhieu'
import FormThuNo from './ThuNo'
import { conThieu } from '../../functions/src/nopBuLogic'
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

/** Link chỉ đường Google Maps theo địa chỉ giao (chỉ gửi địa chỉ, không gửi tên / số điện thoại). */
function linkDuong(d: { DiaChi?: string }, kh?: BanGhi) {
  const dc = (d.DiaChi ?? '').trim()
  if (!dc || /chưa cập nhật/i.test(dc)) return null
  const them = [kh?.PhuongXa, kh?.KhuVuc].map((x) => String(x ?? '').trim()).filter((x) => x && !dc.toLowerCase().includes(x.toLowerCase()))
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([dc, ...them].join(', '))}`
}

/** Vị trí + ảnh nhà của khách trong một đơn. Đơn giao hộ (nhiều điểm): không dùng nhà đại lý. */
function NhaCuaDon({ d, kh, tenToi, duPhong, con }: { d: CoId<DonHang>; kh?: BanGhi; tenToi: string; duPhong: string | null; con: (o: { nha: ReactNode; duong: ReactNode }) => ReactNode }) {
  const giaoHo = diemGiaoCua(d).length > 0
  const viTri = useViTriKhach(giaoHo ? null : d.KhachHangId)
  return con({
    nha: giaoHo ? null : <NhaKhach gon khachId={d.KhachHangId} ten={d.TenKhach} diaChi={String(kh?.DiaChi ?? d.DiaChi ?? '')} tenToi={tenToi} viTri={viTri} />,
    // Giao hộ: mỗi điểm có nút Đường riêng, không dẫn về nhà đại lý.
    duong: giaoHo ? null : <NutDuong viTri={viTri} duPhong={duPhong} ten={d.TenKhach} />,
  })
}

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
  const [moXong, setMoXong] = useState(false)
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
  const khungDs = useRef<HTMLHeadingElement>(null)
  // Lưu xong: đóng form và đưa màn hình về đúng khách kế tiếp.
  const xongGiao = (t: string) => { setTin(t); setMoGiao(null); setTimeout(() => cuonToi(khungDs.current), 60) }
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
      const som = c.Ngay > ngayVN()
      if (som && !confirm(`Chuyến này lên lịch ${hienNgay(c.Ngay)}. Giao luôn hôm nay?\n\nChuyến, đơn và hoá đơn sẽ ghi ngày hôm nay (${hienNgay(ngayVN())}).`)) return
      setBan(true)
      try {
        // Phiếu còn trên máy phải lên trước: máy chủ có thể tự kết thúc chuyến cũ của xe.
        if (navigator.onLine) await Promise.race([waitForPendingWrites(db), new Promise((r) => setTimeout(r, 8000))])
        const kq = await goi<{ canhBao?: string[] }>('batDauGiao', { ChuyenId: c.id })
        // Máy phải có ngày mới của chuyến trước khi ghi hoá đơn (luật kiểm ngày hoá đơn = ngày chuyến).
        if (som) await getDocFromServer(doc(db, 'Chuyen', c.id))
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
  const conGiao = dsDon.filter((d) => !giaoTheoDon.has(d.id))
  const daGiao = dsDon.filter((d) => giaoTheoDon.has(d.id))
  const soHuy = c.DonIds.filter((id) => don.get(id)?.TrangThai === 'Huy' && !giaoTheoDon.has(id)).length
  // Chuyến chưa bắt đầu mà mọi đơn đã huỷ: không còn gì để giao → ẩn hẳn.
  if (chuaBatDau && donDs && dsDon.length === 0) return null
  return (
    <section className="the the-rong chuyen">
      <div className="chuyen-dau">
        <h2>{c.BienSo} · Chuyến {c.SoChuyen} {c.Ngay !== ngayVN() && <small className={c.Ngay < ngayVN() && (CHUYEN_CHUA_XONG as string[]).includes(c.TrangThai) ? 'chu-loi' : 'ghi-chu'}>{hienNgay(c.Ngay)}</small>}</h2>
        <span className="nhan-tt tt-DaGan">{chuaBatDau ? 'Chưa bắt đầu' : TEN_TRANG_THAI_CHUYEN[c.TrangThai]}</span>
      </div>
      <p className="ghi-chu">Tài xế: {c.TaiXe.HoTen}{c.PhuXe.length > 0 && ` · Phụ xe: ${c.PhuXe.map((p) => p.HoTen).join(', ')}`}</p>
      {dsDon.length > 0 && (
        <div className="cx-tien">
          <div className="thanh-tien-do" role="progressbar" aria-valuenow={daGiao.length} aria-valuemin={0} aria-valuemax={dsDon.length} aria-label={`Đã ghi ${daGiao.length}/${dsDon.length} khách`}>
            <span style={{ width: `${(daGiao.length / dsDon.length) * 100}%` }} />
          </div>
          <b>{daGiao.length}/{dsDon.length} khách</b>
        </div>
      )}
      {c.GhiChu && <p className="ghi-chu">📝 {c.GhiChu}</p>}

      {chuaBatDau && <p className="ghi-chu">Bấm <b>Giao</b> ở khách đầu tiên để bắt đầu chuyến (cần có mạng lúc bấm). Hàng lên xe tự tính theo đơn.</p>}
      {loi && <p className="loi" role="alert">{loi}</p>}

      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {soChuaGui > 0 && <p className="canh-bao">⏳ {soChuaGui} phiếu (giao / thu nợ) đang lưu trên máy, sẽ tự gửi khi có sóng. Đừng xoá app / dữ liệu trình duyệt.</p>}
      {(phieuGiao.length > 0 || phieuThu.length > 0) && (
        <dl className="cx-thu">
          <div className="chinh"><dt>Tiền mặt đang giữ</dt><dd>{dinhDangSo(tong.tm)}đ</dd></div>
          <div><dt>Chuyển khoản</dt><dd>{dinhDangSo(tong.ck)}đ</dd></div>
          <div><dt>Khách nợ</dt><dd>{dinhDangSo(tong.no)}đ</dd></div>
        </dl>
      )}

      <h3 ref={khungDs} className="cx-moc">{conGiao.length > 0 || daGiao.length === 0 ? `Còn phải giao (${conGiao.length})` : 'Đã ghi đủ mọi khách'}{soHuy > 0 && <small className="ghi-chu"> · {soHuy} đơn đã huỷ, không giao</small>}</h3>
      {donDs && dsDon.length === 0 && <p className="ghi-chu">Chuyến không còn đơn nào cần giao.{dangGiao ? ' Bấm "Xong giao, về kho" để chốt chuyến.' : ''}</p>}
      <ol className="ds-don-chuyen cx-ds">
        {conGiao.map((d, i) => {
          const dangMo = moGiao === d.id
          const kh = chung.khach.find((k) => k.id === d.KhachHangId)
          const duong = linkDuong(d, kh)
          return (
            // Số thứ tự giữ theo thứ tự chuyến đã xếp, không đánh lại khi khách trước đã giao.
            <li key={d.id} className={dangMo ? 'dang-mo' : i === 0 && !moGiao ? 'ke-tiep' : ''} style={{ counterReset: `thu-tu ${dsDon.indexOf(d)}` }}>
              <NhaCuaDon d={d} kh={kh} tenToi={chung.tenToi} duPhong={duong} con={({ nha, duong }) => (<>
              {!dangMo && (
                <div className="cx-than">
                  <div className="cx-ten"><strong>{d.TenKhach}</strong><b>{dinhDangSo(tongTien(d.Dong))}đ</b></div>
                  <small>📍 {d.DiaChi}</small>
                  {diemGiaoCua(d).length > 0 && <small className="giao-ho">🚚 Giao hộ {diemGiaoCua(d).length} điểm — tiền, vỏ ghi chung cho đại lý; khách nợ ghi phiếu tay:</small>}
                  {diemGiaoCua(d).length > 0 && <DsNhaDiemGiao gon khachId={d.KhachHangId} ds={diemGiaoCua(d)} tenToi={chung.tenToi} duPhong={(dc) => linkDuong({ DiaChi: dc })} />}
                  <ul className="cx-hang">{d.Dong.map((x) => <li key={x.SanPhamId}><b>{x.SoLuong}</b><span>{x.Ten}</span></li>)}</ul>
                  {d.ThanhToanDuKien && <small>💳 Khách hẹn trả: <b>{TEN_PTTT[d.ThanhToanDuKien]}</b></small>}
                  {(d.GhiChuKhach || d.GhiChu) && <small className="ghi-chu-don">📝 {[d.GhiChuKhach, d.GhiChu].filter(Boolean).join(' · ')}</small>}
                  {nha}
                  <div className="cx-nut">
                    {d.SoDienThoai && <a className="nut-lienket" href={`tel:${d.SoDienThoai}`} aria-label={`Gọi ${d.TenKhach}`}>📞 Gọi</a>}
                    {duong}
                    {moDuoc && <button className="nut-giao" disabled={ban || !!moGiao} onClick={() => mo(d.id)}>{ban ? '…' : 'Giao'}</button>}
                  </div>
                </div>
              )}
              {dangMo && <FormGiao c={c} don={d} conTrenXe={conTrenXe} tuDo={!phieu || !!phieu.TuDong} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />}
              </>)} />
            </li>
          )
        })}
      </ol>

      {/* Khách đã ghi: gọn một dòng, xếp xuống dưới; bấm vào để xem / gửi hoá đơn. */}
      {daGiao.length > 0 && (
        <details className="cx-xong" open={conGiao.length === 0} onToggle={(e) => setMoXong(e.currentTarget.open)}>
          <summary>Đã ghi {daGiao.length} khách</summary>
          <ul>
            {daGiao.map((d) => {
              const pg = giaoTheoDon.get(d.id)!
              return (
                <li key={d.id}>
                  <div className="cx-ten"><strong>{dsDon.indexOf(d) + 1}. {d.TenKhach}</strong>{!pg.KhongGiao && <b>{dinhDangSo(pg.PhaiThu)}đ</b>}</div>
                  <small className={pg.KhongGiao ? 'chu-loi' : 'chu-tot'}>
                    {pg.KhongGiao ? '✖ Không giao được'
                      : `✔ ${[pg.TT.TienMat !== 0 && `tiền mặt ${dinhDangSo(pg.TT.TienMat)}đ`, pg.TT.ChuyenKhoan > 0 && `CK ${dinhDangSo(pg.TT.ChuyenKhoan)}đ`, pg.TT.GhiNo !== 0 && `nợ ${dinhDangSo(pg.TT.GhiNo)}đ`].filter(Boolean).join(' · ') || 'Đã giao'}`}
                    {pg.chuaGui && ' · ⏳ chưa gửi'}
                  </small>
                  {pg.GhiChuGiao && <small className="ghi-chu-don">🚚 {pg.GhiChuGiao}</small>}
                  {!pg.KhongGiao && <span className="hang-nut nho"><NutAnhHoaDon id={pg.id} h={pg as unknown as HoaDon} ma={maHoaDon(d.id, d.MaDon)} nho /></span>}
                  {!pg.KhongGiao && moXong && <AnhPhieu phieuId={pg.id} ten={`${d.TenKhach} · ${c.Ngay}`} tenToi={chung.tenToi} duocThem />}
                </li>
              )
            })}
          </ul>
        </details>
      )}

      {/* Tài xế không bán tại chỗ (Vicky 15/12/2026): bỏ nút; phiếu tại chỗ cũ (nếu có) vẫn hiện. */}
      {taiCho.length > 0 && <h3>Đơn tại chỗ ({taiCho.length})</h3>}
      {taiCho.map((p) => (
        <p key={p.id} className="ghi-chu">
          ✔ {p.TenKhach}: {p.Dong.map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ')} · {dinhDangSo(p.PhaiThu)}đ{p.chuaGui && ' · ⏳ chưa gửi'}
        </p>
      ))}
      {phieu && phieu.TrangThai === 'DaNhan' && (
        <details className="cx-xong">
          <summary>📦 Hàng trên xe</summary>
          {dangGiao && (
            <p>Còn lại chưa giao: <b>{Object.entries(conTrenXe).filter(([, n]) => n !== 0)
              .map(([id, n]) => `${String(chung.sanPham.find((x) => x.id === id)?.Ten ?? phieu.Dong.find((d) => d.SanPhamId === id)?.Ten ?? id)}: ${n}`).join(' · ') || 'hết'}</b></p>
          )}
          <p className="ghi-chu">Lúc lên xe{phieu.TuDong ? ' (tự tính theo đơn)' : ` · ${phieu.TenNguoiNhan} nhận lúc ${gioPhut(phieu.NhanLuc)}`}:</p>
          <table className="bang-chi-tiet bang-to">
            <tbody>
              {phieu.Dong.map((d) => (
                <tr key={d.SanPhamId}><td>{d.Ten}</td><td><strong>{d.SoLuong}</strong> {d.DonVi.toLowerCase()}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {phieuThu.length > 0 && <h3>Đã thu nợ ({phieuThu.length})</h3>}
      {phieuThu.map((t) => (
        <p key={t.id} className="ghi-chu">
          ✔ {t.TenKhach}: {[t.TienMat + t.ChuyenKhoan > 0 && `${dinhDangSo(t.TienMat + t.ChuyenKhoan)}đ`,
            Object.values(t.TraVo).reduce((a, b) => a + b, 0) > 0 && `${Object.values(t.TraVo).reduce((a, b) => a + b, 0)} vỏ`,
            t.TienHoanCoc > 0 && `hoàn cọc ${dinhDangSo(t.TienHoanCoc)}đ`].filter(Boolean).join(', ')}{t.chuaGui && ' · ⏳ chưa gửi'}
        </p>
      ))}
      {moDuoc && !moGiao && (
        <div className="hang-nut">
          <button className="nut-vien" disabled={ban} onClick={() => mo('thuno')}>+ Thu nợ cũ của khách</button>
        </div>
      )}
      {moGiao === 'thuno' && <FormThuNo c={c} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />}
      {moGiao === 'taicho' && <FormGiao c={c} conTrenXe={conTrenXe} tuDo={!phieu || !!phieu.TuDong} xong={xongGiao} huy={() => setMoGiao(null)} {...chung} />}

      {dangGiao && !moGiao && (
        conDonChuaGiao > 0
          ? <p className="ghi-chu">Khách không nhận hàng: vẫn bấm "Giao", tick "Không giao được" và ghi lý do. Ghi đủ mọi khách mới hiện nút về kho.</p>
          : <button className="nut-to" onClick={veKho}>🏁 Xong giao, về kho</button>
      )}
      {c.TrangThai === 'VeKho' && (chot === 'loi'
        ? <p className="canh-bao">Chưa tự chốt được chuyến: {loiChot} <button type="button" onClick={() => setLanThu((x) => x + 1)}>Thử lại</button></p>
        : <p className="tin-tot">Đã về kho — đang chốt chuyến{navigator.onLine ? '…' : ' (chờ có mạng)'}. Nộp {dinhDangSo(tong.tm)}đ tiền mặt cho kế toán.</p>)}
      {c.TrangThai === 'HoanThanh' && c.NopTien && (
        <p className={c.NopTien.TrangThai === 'ChoNop' || conThieu(c.NopTien) ? 'canh-bao' : 'tin-tot'}>
          {c.NopTien.TrangThai === 'ChoNop' ? `Chuyến đã chốt. Chờ nộp ${dinhDangSo(c.NopTien.PhaiNop)}đ cho kế toán.`
            : c.NopTien.TrangThai === 'DaNop' ? `Kế toán đã nhận ${dinhDangSo((c.NopTien.SoNhan ?? 0) + (c.NopTien.DaBu ?? 0))}đ.${conThieu(c.NopTien) ? ` Còn thiếu ${dinhDangSo(conThieu(c.NopTien))}đ.` : ''}` : 'Chuyến đã chốt.'}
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
      {(cu.length > 0 || loi || loi2 || !chuaXong || !chuyen || cuaToi.length === 0) && (
        <section className="the the-rong">
          {cu.length > 0 && (
            <p className="canh-bao">⚠ {cu.length} chuyến ngày cũ chưa xong ({cu.map((c) => `${hienNgay(c.Ngay)} · ${c.BienSo} C${c.SoChuyen}`).join(', ')}). Giao nốt hoặc báo điều phối / kho xử lý.</p>
          )}
          {(loi || loi2) && <p className="loi">{loi ?? loi2}</p>}
          {!(loi || loi2) && !(chuaXong && chuyen) && <p className="ghi-chu">Đang tải chuyến…</p>}
          {chuaXong && chuyen && cuaToi.length === 0 && <p className="ghi-chu">Không có chuyến nào chưa xong, và không có chuyến nào ngày {hienNgay(ngay)}.</p>}
        </section>
      )}
      {cuaToi.map((c) => (
        <TheChuyen key={c.id} c={c} uid={uid} tenToi={tenToi} tk={tk}
          sanPham={(sanPham ?? []).filter((x) => x.TrangThai !== 'Inactive')}
          khach={(khach ?? []).filter((x) => x.TrangThai !== 'Inactive')} />
      ))}
      {/* Việc phụ nên nằm cuối: chuyến chưa xong luôn hiện ở trên, bất kể ngày. */}
      <section className="the the-rong">
        <label className="cx-ngay">Xem lại chuyến đã xong ngày
          <input type="date" value={ngay} onChange={(e) => e.target.value && setNgay(e.target.value)} aria-label="Xem chuyến đã xong theo ngày" />
        </label>
      </section>
    </div>
  )
}
