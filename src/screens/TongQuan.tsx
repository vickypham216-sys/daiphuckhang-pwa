// Trang chủ — Tổng quan hôm nay, theo vai trò. Mỗi việc cần xử lý bấm là tới
// đúng màn (như "chỉ đường bấm được" bên MIA). Chỉ đọc dữ liệu của hôm nay /
// việc đang treo — không nạp lịch sử.
import { useMemo, useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { conThieu, dsThieu } from '../../functions/src/nopBuLogic'
import { useQuyen } from '../lib/quyen'
import { laQuayKho } from '../../functions/src/banKhoLogic'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import type { BanSua } from '../lib/hoaDonSua'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN, type DonHang } from '../lib/donHang'
import { TEN_TRANG_THAI_CHUYEN, type Chuyen } from '../lib/dieuPhoi'
import { kyBaoCao, phanTram, theoMoc, tienGon, tongHop, type Dong3, type PhieuBC } from '../lib/baoCao'
import { chuyenChuaChot, cungGioHomQua, cungKyThangTruoc, gioPhieu, theoGio, theoThu, tienDo, truocGio } from '../lib/tongQuan'
import BieuDoCot from '../components/BieuDoCot'
import TopNoKhach from '../components/TopNoKhach'

export type DiToi = (man: string, muc?: string) => void

interface PG extends PhieuBC { id: string; ChuyenId: string; CoGiamGia?: boolean; CoTangGia?: boolean; CK?: { TrangThai: string } | null; GioMay?: number; TaoLuc?: { toMillis(): number } }

type KyBD = '7ngay' | 'thangnay' | 'thangtruoc'
const TEN_KY_BD: Record<KyBD, string> = { '7ngay': '7 ngày qua', thangnay: 'Tháng này', thangtruoc: 'Tháng trước' }
type KieuBD = 'ngay' | 'gio' | 'thu'

/** % so sánh: mũi tên + màu; null (kỳ trước = 0) → gạch. */
function PhanTram({ pt }: { pt: number | null }) {
  if (pt == null) return <strong className="pt-trung">—</strong>
  return <strong className={pt > 0 ? 'pt-tang' : pt < 0 ? 'pt-giam' : 'pt-trung'}>{pt > 0 ? '↑' : pt < 0 ? '↓' : ''}{Math.abs(pt)}%</strong>
}

/** Top 10 dạng thanh ngang (tên trái, thanh tỉ lệ, số phải). */
function TopMuoi({ ds, giaTri, donVi }: { ds: Dong3[]; giaTri: (d: Dong3) => number; donVi: string }) {
  const top = [...ds].sort((a, b) => giaTri(b) - giaTri(a)).slice(0, 10).filter((d) => giaTri(d) > 0)
  const max = Math.max(1, ...top.map(giaTri))
  if (!top.length) return <p className="ghi-chu">Chưa có số liệu trong kỳ.</p>
  return (
    <ol className="top-muoi">
      {top.map((d) => (
        <li key={d.khoa}>
          <span className="top-ten" title={d.ten}>{d.ten}</span>
          <span className="top-thanh"><span style={{ width: `${(giaTri(d) / max) * 100}%` }} /></span>
          <span className="top-so">{donVi === 'đ' ? tienGon(giaTri(d)) : dinhDangSo(giaTri(d))}</span>
        </li>
      ))}
    </ol>
  )
}

function luc(ms: number | null, bayGio: number): string {
  if (ms == null) return ''
  const phut = Math.floor((bayGio - ms) / 60_000)
  if (phut < 1) return 'vừa xong'
  if (phut < 60) return `${phut} phút trước`
  if (phut < 24 * 60) return `${Math.floor(phut / 60)} giờ trước`
  return `${Math.floor(phut / 1440)} ngày trước`
}

/** Một việc cần xử lý: số + nhãn + bấm tới đâu. Không có gì thì ẩn hẳn (đỡ nhiễu). */
function Viec({ so, nhan, phu, di, gap, chan }: { so: number; nhan: string; phu?: string; di: () => void; gap?: boolean; chan?: boolean }) {
  if (!so) return null
  return (
    <li>
      <button className={'viec' + (chan ? ' viec-chan' : gap ? ' viec-gap' : '')} onClick={di}>
        <strong>{dinhDangSo(so)}</strong>
        <span>{nhan}{phu && <small>{phu}</small>}</span>
        <span aria-hidden="true">›</span>
      </button>
    </li>
  )
}

export default function TongQuan({ di }: { di: DiToi }) {
  const homNay = ngayVN(), homQua = ngayVN(-1), mai = ngayVN(1)
  const { co, laAdmin } = useQuyen()
  const xemTien = co('ketoan')
  const xemDieuPhoi = co('dieuphoi')
  const xemKho = co('nhaphang') || co('xuatkho')
  const xemDon = co('donhang') || co('suadon') || co('huydon')
  const docDoiSoat = co('kho') || co('dieuphoi')

  const { ds: pg } = useNghe<PG>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '==', homNay)), [homNay])
  const { ds: pgQua } = useNghe<PG>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '==', homQua)), [homQua])
  const { ds: don } = useNghe<DonHang>(() => query(collection(db, 'DonHang'), where('NgayGiao', '>=', homNay), where('NgayGiao', '<=', mai)), [homNay])
  const { ds: chuyen } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('Ngay', '==', homNay)), [homNay])
  const { ds: veKho } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('TrangThai', '==', 'VeKho')), [])
  const { ds: choNop } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('NopTien.TrangThai', '==', 'ChoNop')), [])
  const { ds: lechTien } = useNghe<Chuyen>(() => query(collection(db, 'Chuyen'), where('NopTien.ChenhLech', '<', 0)), [])
  const thieuTien = dsThieu(lechTien ?? [])
  const { ds: ckGiao } = useNghe<{ TT: { ChuyenKhoan: number } }>(() => query(collection(db, 'PhieuGiao'), where('CK.TrangThai', '==', 'ChoXacNhan')), [])
  const { ds: ckThu } = useNghe<{ ChuyenKhoan: number }>(() => query(collection(db, 'PhieuThu'), where('CK.TrangThai', '==', 'ChoXacNhan')), [])
  // DoiSoatChuyen: Sales không được đọc — đọc thử sẽ lỗi quyền, nên trỏ vào truy vấn rỗng.
  // Hoá đơn sửa / huỷ sau chốt hôm nay (17/12/2026). Người không đọc được PhieuGiaoSua: truy vấn lỗi quyền, bỏ qua.
  const xemSua = co('baocao') || co('suahd') || co('huyhd')
  // Đếm theo CHƯA SOÁT (mọi ngày) — không về 0 khi qua ngày mà chưa ai soát.
  const { ds: banSua } = useNghe<BanSua>(() => query(collection(db, 'PhieuGiaoSua'), where('ChoSoat', '==', true)), [xemSua])
  const suaSauChot = banSua ?? []
  const { ds: doiSoat } = useNghe<{ ChenhLech: { Day: Record<string, number>; VoRong: Record<string, number> } }>(
    () => query(collection(db, 'DoiSoatChuyen'), where('Ngay', '==', docDoiSoat ? homNay : '0000-00-00')), [homNay, docDoiSoat])

  // Lịch sử cho biểu đồ / top 10 / so cùng kỳ tháng trước: từ đầu tháng trước tới hôm qua.
  // Chỉ người xem được Báo cáo mới nạp (đỡ lượt đọc + đúng phân quyền số liệu).
  const xemBC = co('baocao')
  const dauThangTruoc = kyBaoCao('thangtruoc', homNay).tu
  const { ds: pgCu } = useNghe<PG>(() => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', xemBC ? dauThangTruoc : '9999'), where('Ngay', '<=', xemBC ? homQua : '9999')), [homNay, xemBC])
  const [ky, setKy] = useState<KyBD>('7ngay')
  const [kieu, setKieu] = useState<KieuBD>('ngay')
  const [topHang, setTopHang] = useState<'sl' | 'dt'>('sl')
  const tatCa = useMemo(() => [...(pgCu ?? []), ...(pg ?? [])], [pgCu, pg])
  const kyChon = kyBaoCao(ky, homNay)
  const trongKy = useMemo(() => tatCa.filter((p) => p.Ngay >= kyChon.tu && p.Ngay <= kyChon.den), [tatCa, kyChon.tu, kyChon.den])
  const thKy = useMemo(() => tongHop(trongKy), [trongKy])
  const cot = kieu === 'gio' ? theoGio(trongKy) : kieu === 'thu' ? theoThu(trongKy)
    : theoMoc(trongKy, kyChon.tu, kyChon.den).map((m) => ({ nhan: m.nhan, giaTri: m.doanhThu, luot: m.luot }))
  const ckThang = cungKyThangTruoc(homNay)
  const tThang = useMemo(() => tongHop(truocGio((pgCu ?? []).filter((p) => p.Ngay === ckThang.ngay), Date.now() - ckThang.lui * 86_400_000)), [pgCu, ckThang.ngay, ckThang.lui])
  const bayGio = Date.now()
  const hoatDong = [...(xemBC ? tatCa : pg ?? [])].filter((p) => !p.KhongGiao)
    .map((p) => ({ p, g: gioPhieu(p) })).sort((a, b) => (b.g ?? 0) - (a.g ?? 0)).slice(0, 12)

  const t = useMemo(() => tongHop(pg ?? []), [pg])
  const tq = useMemo(() => tongHop(cungGioHomQua(pgQua ?? [], Date.now())), [pgQua])
  const pt = phanTram(t.doanhThu, tq.doanhThu)

  const donHomNay = (don ?? []).filter((d) => d.NgayGiao === homNay)
  const donMai = (don ?? []).filter((d) => d.NgayGiao === mai && d.TrangThai !== 'Huy')
  const chuaGan = donHomNay.filter((d) => d.TrangThai === 'Moi')
  const dsChuyen = (chuyen ?? []).filter((c) => c.TrangThai !== 'Huy' && !laQuayKho(c)).sort((a, b) => a.BienSo.localeCompare(b.BienSo) || a.SoChuyen - b.SoChuyen)
  const tienChoNop = (choNop ?? []).reduce((s, c) => s + (c.NopTien?.PhaiNop ?? 0), 0)
  const ckCho = (ckGiao ?? []).reduce((s, p) => s + p.TT.ChuyenKhoan, 0) + (ckThu ?? []).reduce((s, p) => s + p.ChuyenKhoan, 0)
  const soCk = (ckGiao ?? []).length + (ckThu ?? []).length
  const giam = (pg ?? []).filter((p) => p.CoGiamGia || p.CoTangGia)
  const lech = (doiSoat ?? []).filter((d) => Object.keys(d.ChenhLech?.Day ?? {}).length || Object.keys(d.ChenhLech?.VoRong ?? {}).length)
  const donCoPhieu = new Set((pg ?? []).map((p) => (p as { DonId?: string | null }).DonId).filter(Boolean) as string[])

  // Chuyến về kho chưa chốt (15/12/2026): ngày trước = trễ. Từ 17/12 xe KHÔNG còn bị chặn chạy chuyến sau
  // (máy chủ chuyển hàng sang chuyến sau), nhưng tiền / công nợ của chuyến chỉ vào sổ khi chốt.
  const chot = chuyenChuaChot(veKho ?? [], chuyen ?? [], homNay)
  const xemChot = xemKho || xemDieuPhoi
  const diChot = () => (xemKho ? di('kho', 'xuat') : di('dieuphoi'))
  const tenC = (c: Chuyen) => `${c.BienSo} C${c.SoChuyen} (${hienNgay(c.Ngay)})`
  const viec = [
    xemChot && <Viec key="tre" so={chot.tre.length} gap nhan="chuyến ngày trước về kho chưa chốt"
      phu={chot.tre.map(tenC).join(', ') + ' — tiền & công nợ chưa vào sổ'} di={diChot} />,
    xemDieuPhoi && <Viec key="gan" so={chuaGan.length} nhan="đơn hôm nay chưa gán xe" di={() => di('dieuphoi')} gap />,
    // Bỏ việc "chuyến chưa xuất kho" (10/12/2026): tài xế bấm Giao là tự xuất theo đơn.
    xemKho && <Viec key="ve" so={chot.homNay.length} nhan="xe đã về hôm nay, chờ đếm & chốt (chốt trong ngày)" phu={chot.homNay.map((c) => `${c.BienSo} C${c.SoChuyen}`).join(', ')} di={() => di('kho', 'xuat')} gap />,
    xemTien && <Viec key="nop" so={(choNop ?? []).length} nhan="chuyến chờ nộp tiền mặt" phu={co('nhantien') && !laAdmin ? 'đếm tiền rồi nhập' : `${dinhDangSo(tienChoNop)}đ`} di={() => di('ketoan', 'tien')} />,
    co('nhantien') && <Viec key="thieu" so={new Set(thieuTien.map((c) => c.TaiXe.uid)).size} gap nhan="tài xế còn thiếu tiền nộp"
      phu={`${dinhDangSo(thieuTien.reduce((t, c) => t + conThieu(c.NopTien), 0))}đ`} di={() => di('ketoan', 'tien')} />,
    xemTien && <Viec key="ck" so={soCk} nhan="khoản chuyển khoản chờ xác nhận" phu={`${dinhDangSo(ckCho)}đ`} di={() => di('ketoan', 'ck')} />,
    xemTien && <Viec key="giam" so={giam.length} nhan="phiếu đổi giá (giảm / tăng) hôm nay cần soát" di={() => di('ketoan', 'soat')} />,
    xemSua && xemTien && <Viec key="suahd" so={suaSauChot.length} gap nhan="hoá đơn sửa / huỷ SAU chốt chưa soát — soát công nợ"
      phu={[...new Set(suaSauChot.map((b) => b.TenNguoi))].join(', ')} di={() => di('ketoan', 'soat')} />,
    co('kho') && <Viec key="lech" so={lech.length} nhan="chuyến chốt bị lệch hàng/vỏ" di={() => di('baocao', 'kho')} />,
  ].filter(Boolean)
  const coViec = [chuaGan.length && xemDieuPhoi, (veKho ?? []).length && xemChot, (choNop ?? []).length && xemTien, thieuTien.length && co('nhantien'), soCk && xemTien, giam.length && xemTien, suaSauChot.length && xemSua && xemTien, lech.length && docDoiSoat].some(Boolean)

  return (
    <div className="man man-rong tq">
      <section className="the the-rong tq-kq">
        <h2>Kết quả bán hàng hôm nay <small className="ghi-chu">· {hienNgay(homNay)}</small></h2>
        <div className="tq-kpi">
          <div>
            <span className="tq-icon tq-icon-xanh" aria-hidden="true">$</span>
            <p><small>{pg ? dinhDangSo(t.luotGiao) : '…'} hóa đơn</small><strong>{pg ? dinhDangSo(t.doanhThu) : '…'}</strong><small>Doanh thu</small></p>
          </div>
          <div>
            <span className="tq-icon tq-icon-cam" aria-hidden="true">⇄</span>
            <p><small>Đã thu (TM + CK)</small><strong>{dinhDangSo(t.tienMat + t.chuyenKhoan)}</strong><small>Ghi nợ {dinhDangSo(t.ghiNo)}</small></p>
          </div>
          <div>
            <span className="tq-icon tq-icon-xanh-la" aria-hidden="true">%</span>
            <p><small>So với hôm qua cùng giờ</small>{pgQua ? <PhanTram pt={pt} /> : <strong>…</strong>}<small>{dinhDangSo(tq.doanhThu)}đ</small></p>
          </div>
          {xemBC && (
            <div>
              <span className="tq-icon tq-icon-tim" aria-hidden="true">%</span>
              <p><small>So với cùng kỳ tháng trước</small>{pgCu ? <PhanTram pt={phanTram(t.doanhThu, tThang.doanhThu)} /> : <strong>…</strong>}<small>{hienNgay(ckThang.ngay)} · {dinhDangSo(tThang.doanhThu)}đ</small></p>
            </div>
          )}
        </div>
      </section>

      <aside className="tq-phai">
      <section className="the the-rong">
        <h2>Cần xử lý</h2>
        {coViec ? <ul className="ds-viec">{viec}</ul> : <p className="tin-tot">✔ Không có việc nào đang chờ.</p>}
      </section>

      <section className="the the-rong">
        <div className="tq-dau">
          <h2>Chuyến hôm nay ({dsChuyen.length})</h2>
          {xemDon && <button className="nut-chu" onClick={() => di('donhang')}>Ngày mai: {dinhDangSo(donMai.length)} đơn ›</button>}
        </div>
        {chuyen && dsChuyen.length === 0 && <p className="ghi-chu">Chưa có chuyến nào.</p>}
        <ul className="ds-chuyen-tq">
          {dsChuyen.map((c) => {
            const td = tienDo(c.DonIds, donCoPhieu)
            return (
              <li key={c.id}>
                <div>
                  <strong>{c.BienSo} · C{c.SoChuyen}</strong>
                  <small>{c.TaiXe.HoTen}{c.PhuXe.length ? ` + ${c.PhuXe.length} phụ xe` : ''}</small>
                </div>
                <div className="tien-do">
                  <span className={'nhan-tt ' + (c.TrangThai === 'HoanThanh' ? 'tt-DaGiao' : c.TrangThai === 'DangGiao' ? 'tt-DaGan' : 'tt-Moi')}>{TEN_TRANG_THAI_CHUYEN[c.TrangThai]}</span>
                  {td.tong > 0 && (
                    <>
                      <div className="thanh-tien-do" role="progressbar" aria-valuenow={td.xong} aria-valuemin={0} aria-valuemax={td.tong} aria-label={`${td.xong}/${td.tong} khách`}>
                        <span style={{ width: `${(td.xong / td.tong) * 100}%` }} />
                      </div>
                      <small>{td.xong}/{td.tong} khách</small>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {xemBC && (
        <section className="the the-rong">
          <h2>Hoạt động gần đây</h2>
          {hoatDong.length === 0 && <p className="ghi-chu">Chưa có phiếu giao nào.</p>}
          <ul className="tq-hd">
            {hoatDong.map(({ p, g }) => (
              <li key={p.id}>
                <span className="tq-hd-cham" aria-hidden="true" />
                <p><b>{p.TenNguoiTao ?? 'Tài xế'}</b> vừa {p.TaiKho ? 'bán tại kho' : p.TaiCho ? 'bán tại chỗ' : 'giao'} cho <b>{p.TenKhach ?? 'khách lẻ'}</b> với giá trị <b>{dinhDangSo(p.Dong.reduce((x, d) => x + d.SoLuong * d.DonGia, 0))}</b>
                  <small>{[luc(g, bayGio) || (p.Ngay === homNay ? 'hôm nay' : hienNgay(p.Ngay)), p.BienSo].filter(Boolean).join(' · ')}</small></p>
              </li>
            ))}
          </ul>
        </section>
      )}
      </aside>

      {xemBC && (
        <div className="tq-trai">
          <section className="the the-rong">
            <div className="tq-dau">
              <h2>Doanh thu thuần <span className="tq-tong">{pgCu ? dinhDangSo(thKy.doanhThu) + 'đ' : '…'}</span></h2>
              <select value={ky} onChange={(e) => setKy(e.target.value as KyBD)} aria-label="Kỳ">
                {(Object.keys(TEN_KY_BD) as KyBD[]).map((k) => <option key={k} value={k}>{TEN_KY_BD[k]}</option>)}
              </select>
            </div>
            <div className="tq-tab" role="tablist">
              {([['ngay', 'Theo ngày'], ['gio', 'Theo giờ'], ['thu', 'Theo thứ']] as [KieuBD, string][]).map(([k, ten]) => (
                <button key={k} role="tab" aria-selected={kieu === k} className={'chip' + (kieu === k ? ' dang-chon' : '')} onClick={() => setKieu(k)}>{ten}</button>
              ))}
            </div>
            {pgCu ? <BieuDoCot ds={cot.map((c) => ({ nhan: c.nhan, giaTri: c.giaTri, phu: `${c.luot} phiếu` }))} tieuDeBang={[kieu === 'gio' ? 'Giờ' : kieu === 'thu' ? 'Thứ' : 'Ngày', 'Doanh thu']} />
              : <p className="ghi-chu">Đang tải…</p>}
          </section>
          <div className="luoi-2">
            <section className="the the-rong">
              <div className="tq-dau">
                <h2>Top 10 hàng bán chạy</h2>
                <select value={topHang} onChange={(e) => setTopHang(e.target.value as 'sl' | 'dt')} aria-label="Xếp theo">
                  <option value="sl">Theo số lượng</option>
                  <option value="dt">Theo doanh thu</option>
                </select>
              </div>
              <p className="ghi-chu">{TEN_KY_BD[ky]}</p>
              <TopMuoi ds={thKy.theoSanPham} giaTri={(d) => (topHang === 'sl' ? d.soLuong : d.doanhThu)} donVi={topHang === 'sl' ? '' : 'đ'} />
            </section>
            <section className="the the-rong">
              <h2>Top 10 khách mua nhiều nhất</h2>
              <p className="ghi-chu">{TEN_KY_BD[ky]} · theo doanh thu</p>
              <TopMuoi ds={thKy.theoKhach} giaTri={(d) => d.doanhThu} donVi="đ" />
            </section>
            <TopNoKhach xemHet={co('ketoan') || co('thuno') || co('dauky') ? () => di('ketoan', 'no') : () => di('baocao', 'khach')} />
          </div>
        </div>
      )}
    </div>
  )
}
