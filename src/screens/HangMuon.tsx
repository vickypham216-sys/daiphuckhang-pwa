// Sổ hàng đang mượn NCC + trả bình đầy (26/12/2026, Vicky). Quy tắc: functions/src/muonLogic.ts.
// Mượn vào = tick "Hàng mượn" trên phiếu nhập; ở đây chỉ xem số còn phải trả và ghi phiếu trả.
import { useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { cuoiThang, tinhTraMuon, tongHang, type Hang } from '../../functions/src/muonLogic'

interface SP { id: string; Ten: string; DonVi: string }
interface So { TenNCC: string; Hang?: Hang }
interface Phieu { Ngay: string; NCCId: string; TenNCC: string; Dong: { SanPhamId: string; Ten: string; SoLuong: number }[]; GhiChu?: string | null; TenNguoiTao?: string; TaoLuc?: { toMillis(): number }; Huy?: boolean; LyDoHuy?: string }
const n0 = (s?: string) => Number(s || 0)

export default function HangMuon({ sanPham, chonDuoc, ncc, ton }: { sanPham: SP[]; chonDuoc: string[]; ncc: { id: string; Ten: string }[]; ton: Map<string, number> }) {
  const { co, laAdmin } = useQuyen()
  const { ds, loi: loiDoc } = useNghe<So>(() => collection(db, 'HangMuonNCC'), [])
  const { ds: phieu } = useNghe<Phieu>(() => query(collection(db, 'PhieuTraMuon'), where('Ngay', '>=', ngayVN(-30))), [])
  const [mo, setMo] = useState<string | null>(null)
  const [khai, setKhai] = useState(false)
  const [huy, setHuy] = useState<string | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [tin, setTin] = useState('')
  const [loi, setLoi] = useState('')
  const [ban, setBan] = useState(false)
  const sp = (id: string) => sanPham.find((s) => s.id === id) ?? { id, Ten: id, DonVi: '' }
  const con = (ds ?? []).filter((d) => tongHang(d.Hang) > 0).sort((a, b) => tongHang(b.Hang) - tongHang(a.Hang))
  const duocHuy = (p: Phieu) => laAdmin || Date.now() - (p.TaoLuc?.toMillis() ?? Date.now()) <= 7 * 24 * 3600_000

  async function chay(ham: string, du: object, t: string) {
    setBan(true); setLoi('')
    try { await goi(ham, du); setTin(t); setMo(null); setKhai(false); setHuy(null); setLyDo('') } catch (e) { setLoi(loiMayChu(e)) }
    setBan(false)
  }
  return (
    <section className="the the-rong hang-muon">
      <h2>Đang mượn NCC{con.length > 0 && ` · ${dinhDangSo(con.reduce((s, d) => s + tongHang(d.Hang), 0))}`}</h2>
      <p className="ghi-chu">Hàng mượn phải trả lại bình đầy đúng loại, gồm nước và vỏ. Cuối tháng không có hàng trả thì quy ra tiền ở Công nợ NCC. Muốn ghi mượn: bấm Nhập hàng rồi tích "Hàng mượn" ở mặt hàng đó.</p>
      {cuoiThang(ngayVN()) && con.length > 0 && <p className="canh-bao">⚠ Cuối tháng: còn hàng mượn chưa trả. Trả hàng, hoặc quy ra tiền ở Công nợ NCC.</p>}
      {tin && <p className="tin-tot" role="status">{tin}</p>}
      {loiDoc && <p className="loi">{loiDoc}</p>}
      {ds && con.length === 0 && <p className="ghi-chu">Không mượn hàng của nhà cung cấp nào.</p>}
      <ul className="hm-ds">
        {con.map((d) => (
          <li key={d.id}>
            <div className="hm-dau">
              <span><b>{d.TenNCC}</b>{Object.entries(d.Hang ?? {}).map(([id, n]) => <small key={id}>{sp(id).Ten}: <b>{dinhDangSo(n)}</b> {sp(id).DonVi.toLowerCase()}</small>)}</span>
              {co('nhaphang') && mo !== d.id && <button className="nut-vien" onClick={() => { setMo(d.id); setTin(''); setLoi('') }}>Trả hàng</button>}
            </div>
            {mo === d.id && <FormTra hang={d.Hang ?? {}} sp={sp} ton={ton} ban={ban} loi={loi} thoi={() => setMo(null)}
              luu={(ngay, dong, ghiChu) => chay('traHangMuon', { NCCId: d.id, Ngay: ngay, Dong: dong, GhiChu: ghiChu }, `Đã trả ${d.TenNCC}: ${dong.map((x) => `${x.Ten} × ${x.SoLuong}`).join(', ')}.`)} />}
          </li>
        ))}
      </ul>
      {laAdmin && co('nhaphang') && !khai && <button className="nut-lien" onClick={() => { setKhai(true); setTin(''); setLoi('') }}>Khai số đang mượn từ trước</button>}
      {khai && <FormKhai ncc={ncc} sanPham={sanPham.filter((s) => chonDuoc.includes(s.id))} so={ds ?? []} ban={ban} loi={loi} thoi={() => setKhai(false)}
        luu={(du, t) => chay('datHangMuon', du, t)} />}
      {(phieu ?? []).length > 0 && (
        <details className="hd-gon">
          <summary>Phiếu trả hàng mượn 30 ngày gần đây ({phieu!.length})</summary>
          <ul className="hm-ds">
            {[...phieu!].sort((a, b) => (b.TaoLuc?.toMillis() ?? Infinity) - (a.TaoLuc?.toMillis() ?? Infinity)).map((p) => (
              <li key={p.id} className={p.Huy ? 'da-huy' : ''}>
                <div className="hm-dau">
                  <span><b>{hienNgay(p.Ngay)} · {p.TenNCC}</b><small>{p.Dong.map((x) => `${x.Ten} × ${x.SoLuong}`).join(', ')}</small>
                    <small>{[p.TenNguoiTao, p.GhiChu, p.Huy && `đã huỷ: ${p.LyDoHuy}`].filter(Boolean).join(' · ')}</small></span>
                  {co('nhaphang') && !p.Huy && duocHuy(p) && huy !== p.id && <button className="nut-vien nut-nguy-vien" onClick={() => { setHuy(p.id); setLyDo(''); setLoi('') }}>Huỷ phiếu</button>}
                </div>
                {huy === p.id && (
                  <div className="form-dm">
                    <label>Lý do huỷ *<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} placeholder="VD: ghi nhầm số" /></label>
                    {loi && <p className="loi" role="alert">{loi}</p>}
                    <div className="hang-nut">
                      <button className="nut-huy-dac" disabled={ban || !lyDo.trim()} onClick={() => chay('huyTraMuon', { Id: p.id, LyDo: lyDo }, 'Đã huỷ phiếu trả: bình về lại kho, số đang mượn tăng lại.')}>{ban ? 'Đang huỷ…' : 'Xác nhận huỷ phiếu'}</button>
                      <button className="nut-vien" disabled={ban} onClick={() => setHuy(null)}>Không huỷ</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function FormTra({ hang, sp, ton, ban, loi, luu, thoi }: { hang: Hang; sp: (id: string) => SP; ton: Map<string, number>; ban: boolean; loi: string; thoi: () => void
  luu: (ngay: string, dong: { SanPhamId: string; Ten: string; SoLuong: number }[], ghiChu: string) => void }) {
  const [sl, setSl] = useState<Record<string, string>>({})
  const [ngay, setNgay] = useState(ngayVN())
  const [ghiChu, setGhiChu] = useState('')
  const dong = Object.keys(hang).map((id) => ({ SanPhamId: id, Ten: sp(id).Ten, SoLuong: n0(sl[id]) })).filter((d) => d.SoLuong > 0)
  const kq = dong.length ? tinhTraMuon(hang, Object.fromEntries(ton), dong) : null
  return (
    <div className="form-dm">
      {Object.entries(hang).map(([id, n]) => (
        <label key={id}>{sp(id).Ten}
          <input inputMode="numeric" aria-label={`Số trả ${sp(id).Ten}`} placeholder="0" value={sl[id] ? dinhDangSo(n0(sl[id])) : ''} onChange={(e) => setSl({ ...sl, [id]: e.target.value.replace(/\D/g, '') })} />
          <small className="ghi-chu">đang mượn {dinhDangSo(n)} · kho còn {dinhDangSo(ton.get(id) ?? 0) || '0'} đầy</small></label>
      ))}
      <button type="button" className="nut-lien" onClick={() => setSl(Object.fromEntries(Object.entries(hang).map(([id, n]) => [id, String(n)])))}>Trả hết</button>
      <label>Ngày trả<input type="date" value={ngay} max={ngayVN()} onChange={(e) => e.target.value && setNgay(e.target.value)} /></label>
      <label>Ghi chú<input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} /></label>
      {(typeof kq === 'string' || loi) && <p className="loi" role="alert">{typeof kq === 'string' ? kq : loi}</p>}
      <div className="hang-nut">
        <button disabled={ban || !kq || typeof kq === 'string'} onClick={() => luu(ngay, dong, ghiChu)}>{ban ? 'Đang lưu…' : 'Lưu phiếu trả'}</button>
        <button className="nut-vien" disabled={ban} onClick={thoi}>Thôi</button>
      </div>
    </div>
  )
}

function FormKhai({ ncc, sanPham, so, ban, loi, luu, thoi }: { ncc: { id: string; Ten: string }[]; sanPham: SP[]; so: (So & { id: string })[]; ban: boolean; loi: string; thoi: () => void; luu: (du: object, t: string) => void }) {
  const [nccId, setNccId] = useState('')
  const [spId, setSpId] = useState('')
  const [n, setN] = useState('')
  const [lyDo, setLyDo] = useState('Đang mượn từ trước khi có tính năng')
  const cu = so.find((d) => d.id === nccId)?.Hang?.[spId] ?? 0
  return (
    <div className="form-dm">
      <h3>Khai số đang mượn</h3>
      <p className="ghi-chu">Ghi đè số đang mượn của một mặt hàng. Không đổi tồn kho, tiền và nợ vỏ.</p>
      <label>Nhà cung cấp<select value={nccId} onChange={(e) => setNccId(e.target.value)}><option value="">— Chọn —</option>{ncc.map((x) => <option key={x.id} value={x.id}>{x.Ten}</option>)}</select></label>
      <label>Mặt hàng<select value={spId} onChange={(e) => setSpId(e.target.value)}><option value="">— Chọn —</option>{sanPham.map((x) => <option key={x.id} value={x.id}>{x.Ten}</option>)}</select></label>
      <label>Số đang mượn<input inputMode="numeric" placeholder="0" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ''))} />{nccId && spId && <small className="ghi-chu">app đang ghi {dinhDangSo(cu) || '0'}</small>}</label>
      <label>Lý do<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button disabled={ban || !nccId || !spId || n === '' || !lyDo.trim()} onClick={() => luu({ NCCId: nccId, SanPhamId: spId, SoLuong: Number(n), LyDo: lyDo }, 'Đã khai số đang mượn.')}>{ban ? 'Đang lưu…' : 'Lưu'}</button>
        <button className="nut-vien" disabled={ban} onClick={thoi}>Thôi</button>
      </div>
    </div>
  )
}
