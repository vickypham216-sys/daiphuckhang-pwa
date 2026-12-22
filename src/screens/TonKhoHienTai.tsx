// Tồn kho hiện tại — chỉ xem (đặt tồn qua `moRong` ở tab Kho). Mẫu: màn Tồn
// kho của Mia Water. Số tính ở src/lib/tonKho.ts.
import { useMemo, useState, type ReactNode } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import { taiXlsx } from '../lib/xuatExcel'
import { dongTon, hangDonCho, hangTheoXe, hangTrenXe, khopTinhTrang, tomTheoDonVi, type TheoSp, type TinhTrang } from '../lib/tonKho'
import { VO } from '../../functions/src/vo'
import { lapBangTon } from '../../functions/src/tonTheo'
import NguonTrenXe, { type XeCo } from '../components/NguonTrenXe'
import TheKho from '../components/TheKho'
import { useQuyen } from '../lib/quyen'
import { goi, loiMayChu } from '../lib/goiMayChu'

interface SP { TonTheo?: string | null; Ten: string; DonVi?: string; CoVo?: boolean; TrangThai?: string }
type Dong = { sp: SP & { id: string } } & ReturnType<typeof dongTon>

const TT: [TinhTrang, string][] = [['tatca', 'Tất cả'], ['con', 'Còn hàng'], ['het', 'Hết hàng'], ['am', 'Tồn âm'], ['vuot', 'Đơn chờ vượt tồn']]
const so = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))

/**
 * `bam(id)` khi bấm một dòng (id = VO cho dòng vỏ); `moRong(id)` vẽ thêm dưới
 * dòng đó (vd. form đặt tồn của Admin).
 */
export default function TonKhoHienTai({ bam, moRong, goiY }: { bam?: (id: string) => void; moRong?: (id: string) => ReactNode; goiY?: string }) {
  const [tt, setTt] = useState<TinhTrang>('tatca')
  const [chiDangBan, setChiDangBan] = useState(true)
  const [tim, setTim] = useState('')
  const { co } = useQuyen()
  const [gopTin, setGopTin] = useState<string | null>(null)

  const { ds: spRaw } = useNghe<SP>(() => collection(db, 'SanPham'), [])
  const { ds: ton, loi } = useNghe<{ Day?: number; VoRong?: number }>(() => collection(db, 'TonKho'), [])
  const { ds: trenXe } = useNghe<{ BienSo?: string; Hang?: TheoSp }>(() => collection(db, 'TrenXe'), [])
  const { ds: noVo } = useNghe<{ NCCId: string; TenNCC: string; SoVo: number }>(() => collection(db, 'NoVoNCC'), [])
  const { ds: chuyen } = useNghe<{ XeId: string; TrangThai: string; HangDaChuyen?: boolean; Ngay: string; SoChuyen: number; TaiXe?: { HoTen: string } }>(
    () => query(collection(db, 'Chuyen'), where('TrangThai', 'in', ['LapKeHoach', 'DaXuatKho', 'DangGiao', 'VeKho'])), [])
  const { ds: don } = useNghe<{ TrangThai: string; ChuyenId?: string | null; Dong: { SanPhamId: string; SoLuong: number }[] }>(
    () => query(collection(db, 'DonHang'), where('TrangThai', 'in', ['Moi', 'DaGan'])), [])
  // Phiếu giao theo CHUYẾN đang chạy, không theo ngày: chuyến mở quá 7 ngày trước đây không
  // được trừ hàng đã giao nên treo "trên xe" (22/12/2026).
  const dangChay = (chuyen ?? []).filter((c) => c.TrangThai !== 'LapKeHoach' && !c.HangDaChuyen)
  const idChay = dangChay.map((c) => c.id).sort().slice(0, 30)
  const { ds: giao } = useNghe<{ ChuyenId: string; Dong: { SanPhamId: string; SoLuong: number }[] }>(
    () => query(collection(db, 'PhieuGiao'), where('ChuyenId', 'in', idChay.length ? idChay : ['-'])), [idChay.join(',')])
  const [moXe, setMoXe] = useState<string | null>(null)
  const [xemThe, setXemThe] = useState<string | null>(null)

  // Hàng KM tồn chung (tonTheo.ts): không có dòng riêng, số nằm ở dòng sản phẩm gốc.
  const bang = useMemo(() => lapBangTon(spRaw ?? []), [spRaw])
  const xe = useMemo(() => hangTrenXe(trenXe ?? [], chuyen ?? [], giao ?? [], bang), [trenXe, chuyen, giao, bang])
  const theoXe = useMemo(() => hangTheoXe(trenXe ?? [], chuyen ?? [], giao ?? [], bang), [trenXe, chuyen, giao, bang])
  const xeCo = (id: string): XeCo[] => Object.entries(theoXe).filter(([, h]) => h[id]).map(([xid, h]) => ({
    id: xid, con: h[id], bienSo: trenXe?.find((t) => t.id === xid)?.BienSo ?? xid, chay: dangChay.find((c) => c.XeId === xid) ?? null }))
  const coXe = (id: string) => Object.values(theoXe).some((h) => h[id])
  const nutXe = (id: string, chu: string) => (
    <button type="button" className="nut-tren-xe" aria-expanded={moXe === id} onClick={(e) => { e.stopPropagation(); setMoXe(moXe === id ? null : id) }}>{chu} <span aria-hidden="true">{moXe === id ? '▴' : '▾'}</span></button>
  )
  const cho = useMemo(() => hangDonCho(don ?? [], chuyen ?? [], bang), [don, chuyen, bang])
  const daTai = !!spRaw && !!ton
  const xeDaTai = !!trenXe && !!chuyen && !!giao
  const tonMap = new Map((ton ?? []).map((t) => [t.id, t]))
  // Hàng KM tồn chung còn số tồn RIÊNG từ trước (nhập / đặt tồn riêng) → gộp về gốc.
  const tenSp = (id: string) => (spRaw ?? []).find((s) => s.id === id)?.Ten ?? id
  const kmCu = (spRaw ?? []).filter((s) => bang[s.id] && (tonMap.get(s.id)?.Day ?? 0) !== 0)
  const kmCua = (id: string) => (spRaw ?? []).filter((s) => bang[s.id] === id).map((s) => s.Ten)
  async function gop(id: string) {
    setGopTin(null)
    try {
      const kq = await goi<{ gop: number }>('gopTonChung', { SanPhamId: id })
      setGopTin(`Đã gộp ${so(kq.gop)} ${tenSp(id)} vào ${tenSp(bang[id])}.`)
    } catch (e) { setGopTin(loiMayChu(e)) }
  }

  const coSo: Dong[] = (spRaw ?? [])
    .filter((s) => !bang[s.id] && (!chiDangBan || s.TrangThai !== 'Inactive'))
    .sort((a, b) => a.Ten.localeCompare(b.Ten, 'vi'))
    .map((s) => ({ sp: s, ...dongTon(s.id, tonMap.get(s.id)?.Day ?? 0, xe, cho) }))
  const dem = Object.fromEntries(TT.map(([m]) => [m, coSo.filter((d) => khopTinhTrang(d, m)).length])) as Record<TinhTrang, number>
  const q = tim.trim().toLowerCase()
  const ds = coSo.filter((d) => khopTinhTrang(d, tt) && (!q || `${d.sp.Ten} ${d.sp.DonVi ?? ''}`.toLowerCase().includes(q)))
  const dvt = (d: Dong) => String(d.sp.DonVi ?? '').toLowerCase()
  const tongKho = tomTheoDonVi(coSo.map((d) => ({ so: d.ton, dvt: dvt(d) })))
  const tongXe = tomTheoDonVi(coSo.map((d) => ({ so: d.xe, dvt: dvt(d) })))
  const caXe = tomTheoDonVi(coSo.map((d) => ({ so: d.ton + d.xe, dvt: dvt(d) })))
  const voKho = (ton ?? []).reduce((n, t) => n + (t.VoRong ?? 0), 0)
  const noNcc = new Map<string, { ten: string; so: number }>()
  for (const n of noVo ?? []) {
    const c = noNcc.get(n.NCCId) ?? { ten: n.TenNCC, so: 0 }
    c.so += n.SoVo
    noNcc.set(n.NCCId, c)
  }
  const tongNoNcc = [...noNcc.values()].reduce((s, n) => s + n.so, 0)

  function xuat() {
    taiXlsx(`Ton kho ${ngayVN()}`, 'Tồn kho', ['Tên hàng', 'Trong kho', 'Trên xe', 'Đơn chờ xuất', 'Có thể bán', 'ĐVT'],
      [...ds.map((d) => [d.sp.Ten, d.ton, d.xe, d.cho, d.coTheBan, d.sp.DonVi ?? '']), ['Vỏ rỗng (chung)', voKho, null, null, null, 'vỏ']])
  }

  const the = coSo.find((d) => d.id === xemThe)
  return (
    <div className="tk-luoi">
      {the && xeDaTai && <TheKho sp={the.id} ten={the.sp.Ten} dvt={dvt(the)} kho={the.ton} xe={the.xe} bang={bang} dong={() => setXemThe(null)} />}
      <aside className="tk-loc">
        <section className="the">
          <h3>Tình trạng</h3>
          <div className="tk-chon">
            {TT.map(([m, ten]) => (
              <button key={m} className={tt === m ? 'dang-chon' : ''} aria-pressed={tt === m} onClick={() => setTt(m)}>
                <span>{ten}</span>{daTai && <b className={(m === 'am' || m === 'vuot') && dem[m] > 0 ? 'chu-loi' : ''}>{dem[m]}</b>}
              </button>
            ))}
          </div>
        </section>
        <section className="the">
          <h3>Mặt hàng</h3>
          <div className="tk-chon">
            <button className={chiDangBan ? 'dang-chon' : ''} aria-pressed={chiDangBan} onClick={() => setChiDangBan(true)}><span>Đang bán</span></button>
            <button className={!chiDangBan ? 'dang-chon' : ''} aria-pressed={!chiDangBan} onClick={() => setChiDangBan(false)}><span>Cả hàng ngưng bán</span></button>
          </div>
        </section>
      </aside>

      <div className="tk-chinh">
        <input type="search" className="tk-tim tk-tim-rong" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="🔍 Tìm tên hàng…" aria-label="Tìm mặt hàng" />
        {/* Điện thoại / máy tính bảng (Vicky 12/12/2026): 2 bộ lọc thành ô chọn thả xuống, gộp cùng ô tìm vào một thẻ. */}
        <section className="the the-rong tk-loc-gon">
          <input type="search" className="tk-tim" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="🔍 Tìm tên hàng…" aria-label="Tìm mặt hàng" />
          <div className="tk-loc-chon">
            <label>Tình trạng
              <select value={tt} onChange={(e) => setTt(e.target.value as TinhTrang)}>
                {TT.map(([m, ten]) => <option key={m} value={m}>{ten}{daTai ? ` (${dem[m]})` : ''}</option>)}
              </select>
            </label>
            <label>Mặt hàng
              <select value={chiDangBan ? 'dangban' : 'tatca'} onChange={(e) => setChiDangBan(e.target.value === 'dangban')}>
                <option value="dangban">Đang bán</option>
                <option value="tatca">Cả hàng ngưng bán</option>
              </select>
            </label>
          </div>
          {daTai && (dem.am > 0 || dem.vuot > 0) && <p className="chu-loi tk-canh">⚠ {[dem.am > 0 && `${dem.am} hàng tồn âm`, dem.vuot > 0 && `${dem.vuot} hàng đơn chờ vượt tồn`].filter(Boolean).join(' · ')}</p>}
        </section>

        <section className="the the-rong">
          <div className="tk-o">
            <div className="o-so-mot tk-an-hep"><span>Còn hàng</span><strong>{daTai ? dem.con : '—'}</strong></div>
            <div className="o-so-mot tk-an-hep"><span>Hết hàng</span><strong className={dem.het ? 'chu-loi' : ''}>{daTai ? dem.het : '—'}</strong></div>
            <div className="o-so-mot tk-an-hep"><span>Tồn âm / đơn chờ vượt</span><strong className={dem.am + dem.vuot ? 'chu-loi' : ''}>{daTai ? `${dem.am} / ${dem.vuot}` : '—'}</strong></div>
            <div className="o-so-mot"><span>Trong kho</span><strong>{daTai ? tongKho : '—'}</strong></div>
            <div className="o-so-mot"><span>Đang trên xe</span><strong>{daTai && xeDaTai ? tongXe : '—'}</strong>
              {daTai && xeDaTai && coSo.some((d) => d.xe) && <small>cộng cả xe: {caXe}</small>}</div>
            <div className={"o-so-mot" + (bam ? " bam-duoc" : "")} onClick={() => bam?.(VO)}><span>Vỏ rỗng trong kho</span><strong>{daTai ? `${dinhDangSo(voKho)} vỏ` : '—'}</strong>
              {tongNoNcc !== 0 && <small>đang nợ NCC {dinhDangSo(tongNoNcc)} vỏ</small>}</div>
          </div>
          <div className="tk-dem">
            <span className="ghi-chu">Đang hiện <b>{ds.length}</b> mặt hàng{goiY ? ` · ${goiY}` : ''}</span>
            <button className="nut-vien tk-nut-excel" disabled={!daTai || ds.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
          </div>
        </section>

        <section className="the the-rong">
          <h2>Hàng trong kho</h2>
          <p className="ghi-chu">Có thể bán = trong kho trừ hàng của đơn đang chờ xuất kho. Bấm số <b>Trên xe</b> để xem xe nào, ngày nào, đơn nào. Bấm <b>Lịch sử nhập xuất</b> để dò từng lần số tăng giảm.</p>
          {loi && <p className="loi">{loi}</p>}
          {!daTai ? <p>Đang tải…</p> : (
            <table className="bang-ton tk-bang">
              <thead><tr>
                <th>Tên hàng</th><th>Trong kho</th><th className="tk-an-hep">Trên xe</th><th className="tk-an-hep">Đơn chờ</th><th>Có thể bán</th><th className="tk-an-hep">ĐVT</th>
              </tr></thead>
              <tbody>
                {ds.length === 0 && <tr><td colSpan={6} className="ghi-chu">Không có mặt hàng nào khớp.</td></tr>}
                {ds.map((d) => [
                  <tr key={d.id} className={bam ? 'bam-duoc' : ''} onClick={() => bam?.(d.id)}>
                    <td>
                      <strong>{d.sp.Ten}</strong>
                      <small className="ghi-chu tk-phu">{[d.sp.DonVi, d.sp.CoVo && 'có vỏ', d.sp.TrangThai === 'Inactive' && 'ngưng bán', kmCua(d.id).length > 0 && `tồn chung: ${kmCua(d.id).join(', ')}`].filter(Boolean).join(' · ')}</small>
                      {co('kho') && <button type="button" className="nut-the-kho" onClick={(e) => { e.stopPropagation(); setXemThe(d.id) }}>Lịch sử nhập xuất</button>}
                      {(coXe(d.id) || d.cho !== 0) && (
                        <small className="ghi-chu tk-chi-hep">{xeDaTai && coXe(d.id) && nutXe(d.id, `trên xe ${so(d.xe)}`)}{d.cho !== 0 && <span className="tk-cho-dong">đơn chờ {so(d.cho)}</span>}</small>
                      )}
                    </td>
                    <td><strong className={d.ton < 0 ? 'chu-loi' : d.ton === 0 ? 'ghi-chu' : ''}>{so(d.ton)}</strong></td>
                    <td className="tk-an-hep">{!xeDaTai ? '…' : coXe(d.id) ? <>{nutXe(d.id, so(d.xe))}<small className="ghi-chu tk-phu">cả xe {so(d.ton + d.xe)}</small></> : <span className="ghi-chu">—</span>}</td>
                    <td className="tk-an-hep">{d.cho ? so(d.cho) : <span className="ghi-chu">—</span>}</td>
                    <td className={d.coTheBan < 0 ? 'chu-loi' : ''}>{so(d.coTheBan)}</td>
                    <td className="tk-an-hep tk-dvt">{dvt(d)}</td>
                  </tr>,
                  moXe === d.id && coXe(d.id) && <tr key={d.id + '-xe'}><td colSpan={6}><NguonTrenXe sp={d.id} ten={d.sp.Ten} dvt={dvt(d)} xe={xeCo(d.id)} bang={bang} /></td></tr>,
                  moRong?.(d.id) && <tr key={d.id + '-mo'}><td colSpan={6}>{moRong(d.id)}</td></tr>,
                ])}
              </tbody>
            </table>
          )}
          {daTai && moRong?.(VO) && <div className="tk-mo-vo">{moRong(VO)}</div>}
        </section>

        {daTai && (kmCu.length > 0 || gopTin) && (
          <section className="the the-rong">
            <h2>Tồn riêng cũ của hàng tồn chung</h2>
            <p className="ghi-chu">Các mã này giờ dùng tồn của sản phẩm gốc. Số tồn riêng còn lại từ trước cần gộp về gốc để kho khớp.</p>
            {kmCu.map((s) => (
              <p key={s.id}>{s.Ten}: <strong>{so(tonMap.get(s.id)?.Day ?? 0)}</strong> → {tenSp(bang[s.id])}{' '}
                {co('datton') ? <button className="nut-vien" onClick={() => gop(s.id)}>Gộp vào {tenSp(bang[s.id])}</button> : <small className="ghi-chu">(nhờ người có quyền Đặt tồn gộp)</small>}
              </p>
            ))}
            {gopTin && <p className="ghi-chu" role="status">{gopTin}</p>}
          </section>
        )}

        {noNcc.size > 0 && tongNoNcc !== 0 && (
          <section className="the the-rong">
            <h2>Vỏ đang nợ nhà cung cấp</h2>
            {[...noNcc].filter(([, n]) => n.so !== 0).map(([id, n]) => (
              <p key={id}>{n.ten}: <strong>{n.so > 0 ? `nợ ${dinhDangSo(n.so)} vỏ` : `NCC nợ lại ${dinhDangSo(-n.so)} vỏ`}</strong></p>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
