import {TuDienTH} from './TuDienTHForm'
// Màn Kho — tồn kho (đầy + vỏ rỗng), nợ vỏ nhà cung cấp, nhập hàng, tồn đầu kỳ.
// Vỏ CHUNG (07/12/2026): một số vỏ rỗng cho cả kho, nợ vỏ một số mỗi NCC.
// Mọi con số do MÁY CHỦ ghi (functions/src/index.ts: nhapHang, datTonKho);
// màn này chỉ đọc và gửi yêu cầu. Cần mạng.
import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, query, where, type Query, type CollectionReference } from 'firebase/firestore'
import { useQuyen } from '../lib/quyen'
import { db } from '../lib/firebase'
import { goi, loiMayChu } from '../lib/goiMayChu'
import { dinhDangSo, docSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import type { BanGhi } from './DanhMuc'
import XuatKho from './XuatKho'
import TonKhoHienTai from './TonKhoHienTai'
import { lapBangTon } from '../../functions/src/tonTheo'
import HangMuon from './HangMuon'
import XuatHuy from './XuatHuy'
import { FormKiemKho, LichSuTon } from './KiemKho'
import { tomTatNhap } from '../lib/nhapKho'
import { TEN_VO, VO } from '../../functions/src/vo'
import { thuongHieuTheoSp, dsThuongHieu } from '../lib/thuongHieu'

type CoId<T> = T & { id: string }
interface TonKho { Ten: string; CoVo: boolean; Day: number; VoRong: number }
interface DongNhap { SanPhamId: string; Ten: string; DonVi: string; CoVo: boolean; SoLuong: number; DonGia: number | null; VoTra: number; Muon?: boolean }

const hienGia=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:12})
interface PhieuNhap {
  GiaNhapGoc?:{SanPhamId:string;Mua:number;Tang:number;GiaNhap:number}[]
  XacNhanVo?:{TonTruoc:number;Tra:number;TonSau:number;Vuot:boolean}
  Ngay: string; NCCId: string; TenNCC: string; Dong: DongNhap[]; TongTien: number; GhiChu: string | null; TenNguoiTao: string
  TraTienMat?: number; TraChuyenKhoan?: number
  TaoLuc?: { toMillis(): number }; SoLanSua?: number; TenNguoiSua?: string; LyDoSua?: string
}
/** Thủ kho sửa/huỷ phiếu trong 7 ngày (khớp máy chủ: suaPhieuNhap). */
const SUA_TRONG_MS = 7 * 24 * 3600 * 1000
const chuoiSo = (n: number | null | undefined) => (n ? String(n) : '')

function useNghe<T>(tao: () => Query | CollectionReference, deps: unknown[]) {
  const [ds, setDs] = useState<CoId<T>[] | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  useEffect(
    () => onSnapshot(tao(), (s) => setDs(s.docs.map((x) => ({ ...(x.data() as T), id: x.id }))), (e) => setLoi(e.message)),
    deps, // eslint-disable-line react-hooks/exhaustive-deps
  )
  return { ds, loi }
}

const soVao = (s: string) => {
  const n = docSo(s)
  return n === null || Number.isNaN(n) ? 0 : n
}

// ── Nhập hàng ───────────────────────────────────────────────────────────
function FormNhap({ sanPham: spDangDung, ncc, ton, voKho, xong, huy, phieu, phieuGan, laAdmin }: {
  /** Admin: ghi được tiền đã trả NCC lúc nhập (07/12/2026). Thủ kho = ghi nợ hết. */
  laAdmin: boolean
  sanPham: CoId<BanGhi>[]; ncc: CoId<BanGhi>[]; ton: Map<string, TonKho>; voKho: number; xong: (t: string) => void; huy: () => void
  /** Phiếu 30 ngày gần đây — để cảnh báo số / giá bất thường. */
  phieuGan: CoId<PhieuNhap>[]
  /** Có = đang SỬA phiếu này. */
  phieu?: CoId<PhieuNhap>
}) {
  // Sản phẩm đã ngưng nhưng có trong phiếu cũ vẫn phải hiện để sửa được.
  const sanPham = phieu
    ? [...spDangDung, ...phieu.Dong.filter((d) => !spDangDung.some((s) => s.id === d.SanPhamId))
        .map((d) => ({ id: d.SanPhamId, Ten: d.Ten, DonVi: d.DonVi, CoVo: d.CoVo } as CoId<BanGhi>))]
    : spDangDung
  const theoSp = (f: (d: DongNhap) => string) => Object.fromEntries((phieu?.Dong ?? []).map((d) => [d.SanPhamId, f(d)]))
  const [nccId, setNccId] = useState(phieu?.NCCId ?? (ncc.length === 1 ? ncc[0].id : ''))
  const [ngay, setNgay] = useState(phieu?.Ngay ?? ngayVN())
  const [sl, setSl] = useState<Record<string, string>>(() => theoSp((d) => String(d.SoLuong)))
  // Chọn mặt hàng (17/12/2026, Vicky): bảng chỉ có mặt hàng đã chọn, không liệt kê hết.
  // Thêm bằng ô tìm / lọc thương hiệu / gợi ý "hay nhập từ NCC này".
  const [chon, setChon] = useState<string[]>(() => (phieu?.Dong ?? []).map((d) => d.SanPhamId))
  const [tim, setTim] = useState('')
  const [thChon, setThChon] = useState('')
  const thSp = useMemo(() => thuongHieuTheoSp(sanPham), [sanPham])
  const dsTh = useMemo(() => dsThuongHieu(thSp), [thSp])
  const [gia, setGia] = useState<Record<string, string>>(() => theoSp((d) => chuoiSo(d.DonGia)))
  // Vỏ trả NCC: mặc định = số nhập (đổi 1-1). Đã gõ tay thì giữ số gõ.
  const [vo, setVo] = useState<Record<string, string>>(() => theoSp((d) => String(d.VoTra)))
  // Hàng mượn (26/12/2026): tick từng dòng; mặc định theo NCC ("Thường là hàng mượn").
  const [muon, setMuon] = useState<Record<string, boolean>>(() => Object.fromEntries((phieu?.Dong ?? []).map((d) => [d.SanPhamId, d.Muon === true])))
  const laMuon = (id: string) => muon[id] ?? ncc.find((n) => n.id === nccId)?.HayMuon === true
  const [ghiChu, setGhiChu] = useState(phieu?.GhiChu ?? '')
  const [lyDo, setLyDo] = useState('')
  const [traTM, setTraTM] = useState(chuoiSo(phieu?.TraTienMat))
  const [traCK, setTraCK] = useState(chuoiSo(phieu?.TraChuyenKhoan))
  const chiMuon = chon.length > 0 && chon.every(laMuon)
  const tra = laAdmin ? chiMuon ? { TraTienMat: 0, TraChuyenKhoan: 0 } : { TraTienMat: soVao(traTM), TraChuyenKhoan: soVao(traCK) } : {}
  const daTra = (tra.TraTienMat ?? 0) + (tra.TraChuyenKhoan ?? 0)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  // Bước xác nhận: xem tóm tắt trước khi ghi vào kho.
  const [xem, setXem] = useState(false)

  const dong = chon
    .map((id) => sanPham.find((s) => s.id === id))
    .filter((s): s is CoId<BanGhi> => !!s)
    .map((s) => {
      const SoLuong = soVao(sl[s.id] ?? '')
      const coVo = s.CoVo === true, m = laMuon(s.id)
      return {
        SanPhamId: s.id, Ten: String(s.Ten), DonVi: String(s.DonVi ?? ''), CoVo: coVo, SoLuong,
        DonGia: !m && gia[s.id] ? Number(gia[s.id]) : null,
        ...(m ? { Muon: true } : {}),
        VoTra: coVo && !m ? (vo[s.id] !== undefined ? soVao(vo[s.id]) : SoLuong) : 0,
      }
    })
    .filter((d) => d.SoLuong > 0)

  const [autoTH,setAutoTH]=useState(false)
  type TH = {id:string,meta:string[],image:string,lines:string[][]}
  const [listTH,listSet]=useState<TH[]>([])
  const [th,pick]=useState<TH|null>(null)
  const [notice,msg]=useState('')
  const [code,keySet]=useState('')
  const [so,numberSet]=useState('')
  const [review,check]=useState(false)
  const [loadingTH,setLoadingTH]=useState(false)
  async function loadTH(id=''){
    if(loadingTH)return
    try{
      if(id && (chon.length || ghiChu || traTM || traCK)) return msg('Mở phiếu nhập trống trước khi chọn nháp.')
      setLoadingTH(true);msg('Đang tải…')
      if(id){
        const d=await goi<TH>('dsNhapTanHoa',{id})
        pick(d); numberSet(d.meta[2]);check(false)
        const [day,month,year]=d.meta[1].split('/')
        if(/^\d{2}\/\d{2}\/\d{4}$/.test(d.meta[1])) setNgay(year+'-'+month+'-'+day)
        setNccId(ncc.find(x=>x.Ten===d.meta[0])?.id??'')
        msg('')
      }else{
        const l=await goi<TH[]>('dsNhapTanHoa',{})
        listSet(l);msg(l.length?'':'Không có phiếu chờ.')
      }
    }catch(e){msg(loiMayChu(e))}finally{setLoadingTH(false)}
  }
  async function removeTH(d:TH){
    if(ban||loadingTH||!confirm('Xóa nháp Zalo '+(d.meta[2]||d.id.slice(0,6))+' · '+d.meta[0]+' · '+d.meta[1]+'?\nẢnh và dữ liệu nháp trên app sẽ bị xóa, không thể hoàn tác. Bản lưu trên máy Bot vẫn còn. Gửi lại cùng ảnh sẽ bị chặn trùng. Không thay đổi tồn kho hay công nợ.'))return
    setLoadingTH(true);setBan(true)
    const text='Đã xóa nháp '+(d.meta[2]||d.id.slice(0,6))+'.'
    try{
      await goi('dsNhapTanHoa',{id:d.id,reject:true})
      if(th){xong(text);return}
      listSet(prev=>prev.filter(x=>x.id!==d.id));msg(text)
    }catch(e){msg(loiMayChu(e));if(autoTH)alert(loiMayChu(e))}
    finally{setLoadingTH(false);setBan(false)}
  }
  async function manageTH(action:string){
    if(!confirm('Mã cũ sẽ ngừng hoạt động ngay. Tiếp tục?'))return
    try{
      keySet('')
      const r=await goi<{key:string}>('quanLyBotTanHoa',{action})
      keySet(r.key);msg(r.key?'Sao chép mã một lần vào Nối app trên máy kho.':'Đã ngắt máy kho.')
    }catch(e){msg(loiMayChu(e))}
  }
  async function gui() {
    if(th && (!review || !so.trim())) return setLoi('Kiểm tra ảnh và số phiếu NCC trước khi nhập.')
    setLoi(null)
    if (!nccId) return setLoi('Chưa chọn nhà cung cấp.')
    if (dong.length === 0) return setLoi('Chưa nhập số lượng sản phẩm nào.')
    if (phieu && !lyDo.trim()) return setLoi('Cần ghi lý do sửa phiếu.')
    // Sửa phiếu: vỏ đã trả theo phiếu cũ được hoàn lại trước khi trừ số mới.
    const coVoRong = voKho + (phieu?.Dong ?? []).reduce((n, x) => n + x.VoTra, 0)
    const tra = dong.reduce((n, d) => n + d.VoTra, 0)
    if (tra > coVoRong) return setLoi(`Kho chỉ có ${coVoRong} vỏ rỗng, không trả NCC ${tra} vỏ được.`)
    setXem(true)
    window.scrollTo(0, 0)
  }

  async function luu() {
    setLoi(null)
    setBan(true)
    try {
      if (phieu) {
        await goi('suaPhieuNhap', { PhieuId: phieu.id, NCCId: nccId, Ngay: ngay, Dong: dong, GhiChu: ghiChu, LyDo: lyDo, ...tra })
        return xong('Đã sửa phiếu nhập — tồn kho và nợ vỏ NCC đã tính lại.')
      }
      await goi('nhapHang', { ...(th?{NylId:th.id,SoPhieuNyl:so.trim()}:{}), NCCId: nccId, Ngay: ngay, Dong: dong, GhiChu: ghiChu, ...tra })
      xong(`Đã nhập ${dong.map((d) => `${d.Ten} × ${d.SoLuong}`).join(', ')}.`)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  const tong = dong.reduce((s, d) => s + d.SoLuong * (d.DonGia ?? 0), 0)

  const conLai = useMemo(() => [...sanPham].filter((s) => !chon.includes(s.id))
    .sort((a, b) => dsTh.indexOf(thSp.get(a.id)?.ten ?? '') - dsTh.indexOf(thSp.get(b.id)?.ten ?? '') || String(a.Ten).localeCompare(String(b.Ten), 'vi')),
  [sanPham, chon, dsTh, thSp])
  const boDau = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
  const khopTim = (s: CoId<BanGhi>) => !tim.trim() || boDau(String(s.Ten) + ' ' + (thSp.get(s.id)?.ten ?? '')).includes(boDau(tim.trim()))
  // Gợi ý: mặt hàng hay nhập từ NCC đang chọn (theo phiếu 30 ngày gần đây), nhiều lần trước.
  const hayNhap = useMemo(() => {
    const dem = new Map<string, number>()
    for (const p of phieuGan) if (p.NCCId === nccId) for (const d of p.Dong) dem.set(d.SanPhamId, (dem.get(d.SanPhamId) ?? 0) + 1)
    return conLai.filter((s) => dem.has(s.id)).sort((a, b) => (dem.get(b.id) ?? 0) - (dem.get(a.id) ?? 0)).slice(0, 8)
  }, [phieuGan, nccId, conLai])
  function them(id: string) { setChon((c) => c.includes(id) ? c : [...c, id]); setTim('') }
  function bo(id: string) {
    setChon((c) => c.filter((x) => x !== id))
    const xoa = (o: Record<string, string>) => { const n = { ...o }; delete n[id]; return n }
    setSl(xoa); setGia(xoa); setVo(xoa)
    setMuon((o) => { const n = { ...o }; delete n[id]; return n })
  }

  if (xem) {
    const { dong: tt, vo } = tomTatNhap(dong, new Map([...ton].map(([k, t]) => [k, t.Day ?? 0])), voKho, phieuGan, phieu)
    const soCanhBao = tt.reduce((n, x) => n + x.canhBao.length, 0) + vo.canhBao.length
    const tenNcc = String(ncc.find((n) => n.id === nccId)?.Ten ?? phieu?.TenNCC ?? '')
    return (
      <section className="the the-rong xac-nhan-nhap">
        <h2>{phieu ? 'Kiểm lại phiếu đã sửa' : 'Kiểm lại trước khi lưu'}</h2>
        <p className="xn-dau"><strong>{tenNcc}</strong><span>Ngày nhập {hienNgay(ngay)}</span></p>
        {ngay !== ngayVN() && <p className="xn-canh">⚠ Ngày nhập không phải hôm nay.</p>}
        <ul className="xn-ds">
          {tt.map(({ d, thanhTien, daySau, canhBao }) => (
            <li key={d.SanPhamId} className={canhBao.length ? 'co-canh' : ''}>
              <div className="xn-dong">
                <strong>{d.Ten}{d.Muon && <span className="nhan-muon">Mượn</span>}</strong>
                <span className="xn-so">{dinhDangSo(d.SoLuong)} {d.DonVi.toLowerCase()}</span>
              </div>
              {d.Muon && <p className="ghi-chu">Hàng mượn: sau này trả lại {dinhDangSo(d.SoLuong)} {d.DonVi.toLowerCase()} đầy, cả nước lẫn vỏ. Không tính tiền, không ghi nợ vỏ.</p>}
              {d.DonGia != null && <p className="ghi-chu">{dinhDangSo(d.SoLuong)} × {hienGia(d.DonGia)}đ = {dinhDangSo(thanhTien)}đ</p>}
              <p className="ghi-chu">Kho sau khi lưu: {dinhDangSo(daySau)} {d.DonVi.toLowerCase()}</p>
              {canhBao.map((c) => <p key={c} className="xn-canh">⚠ {c}</p>)}
            </li>
          ))}
          {(vo.coVo > 0 || vo.tra > 0) && (
            <li className={vo.canhBao.length ? 'co-canh' : ''}>
              <div className="xn-dong">
                <strong>Vỏ trả NCC</strong>
                <span className="xn-so">{dinhDangSo(vo.tra)} vỏ</span>
              </div>
              <p className="ghi-chu">
                Nhận {dinhDangSo(vo.coVo)} bình có vỏ → {vo.noThem > 0 ? `nợ NCC thêm ${dinhDangSo(vo.noThem)} vỏ` : vo.noThem < 0 ? `bớt nợ NCC ${dinhDangSo(-vo.noThem)} vỏ` : 'nợ vỏ không đổi'}
              </p>
              <p className="ghi-chu">Vỏ rỗng trong kho sau khi lưu: {dinhDangSo(vo.khoSau)}</p>
              {vo.canhBao.map((c) => <p key={c} className="xn-canh">⚠ {c}</p>)}
            </li>
          )}
        </ul>
        {tong > 0 && <p className="xn-tong">Tổng tiền hàng <strong>{dinhDangSo(tong)}đ</strong></p>}
        {laAdmin && !chiMuon && <p className="ghi-chu">{daTra > 0
          ? <>Trả NCC ngay: <strong>{[tra.TraTienMat ? `${dinhDangSo(tra.TraTienMat)}đ tiền mặt` : '', tra.TraChuyenKhoan ? `${dinhDangSo(tra.TraChuyenKhoan)}đ chuyển khoản` : ''].filter(Boolean).join(' + ')}</strong> (trừ sổ quỹ){tong > daTra && ` · ghi nợ ${dinhDangSo(tong - daTra)}đ`}</>
          : 'Chưa trả tiền — ghi nợ NCC.'}</p>}
        {laAdmin && tong > 0 && daTra > tong && <p className="xn-canh">⚠ Trả nhiều hơn tiền hàng {dinhDangSo(daTra - tong)}đ (trả cả nợ cũ?).</p>}
        {ghiChu.trim() && <p className="ghi-chu">Ghi chú: {ghiChu}</p>}
        {phieu && <p className="ghi-chu">Lý do sửa: {lyDo}</p>}
        {soCanhBao > 0 && <p className="xn-canh"><strong>Có {soCanhBao} điểm cần xem lại.</strong> Đúng rồi thì vẫn lưu được.</p>}
        {loi && <p className="loi" role="alert">{loi}</p>}
        <div className="hang-nut">
          <button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : '✓ Đúng, lưu phiếu'}</button>
          <button className="nut-vien" onClick={() => { setXem(false); setLoi(null) }} disabled={ban}>‹ Quay lại sửa</button>
        </div>
      </section>
    )
  }

  const goiY = conLai.filter((s) => (!thChon || thSp.get(s.id)?.ten === thChon) && khopTim(s))
  const ma = (s: CoId<BanGhi>) => (s.MaHang ? String(s.MaHang) : '')
  if(autoTH && th) return <TuDienTH d={th} products={sanPham} suppliers={ncc} stock={voKho} removing={loadingTH} remove={()=>removeTH(th)} back={()=>setAutoTH(false)} done={xong}/>
  return (
    <section className="the the-rong nhap-kv">
      <div className="nhap-kv-trai">
      {!phieu && <div style={{background:'#eef7ff',padding:12,overflowWrap:'anywhere'}}>
        <b>Phiếu Zalo · Tân Hòa</b>
        {!th && <><button type="button" disabled={loadingTH} onClick={()=>loadTH()}>Tải phiếu chờ</button>
          {laAdmin && <details><summary>Kết nối máy kho</summary>
          <button type="button" onClick={()=>manageTH('rotate')}>Cấp mã mới</button>
          <button type="button" onClick={()=>manageTH('off')}>Thu hồi mã</button>
          {code && <><input readOnly value={code} onFocus={e=>e.target.select()}/><button type="button" onClick={async()=>{
            try { await navigator.clipboard.writeText(code); msg('Đã sao chép mã. Bấm Dán mã ở cửa sổ Nối app.') }
            catch { msg('Trình duyệt chặn sao chép. Chọn ô mã rồi nhấn Ctrl+C.') }
          }}>Sao chép mã</button><button type="button" onClick={()=>keySet('')}>Ẩn mã</button></>}</details>}
          {listTH.map(d=><div key={d.id}><button type="button" disabled={loadingTH} onClick={()=>loadTH(d.id)}>{d.meta.slice(0,3).join(' · ')} · {d.id.slice(0,6)}</button>
          <button type="button" className="nut-vien" style={{color:"#a11"}} disabled={loadingTH} onClick={()=>removeTH(d)}>Xóa nháp</button></div>)}</>}
        {notice}
        {th && <div>
          <button type="button" disabled={!!(chon.length || ghiChu || traTM || traCK || ban)} onClick={()=>setAutoTH(true)}>Tự động điền phiếu nhập</button>
          <button type="button" className="nut-vien" style={{color:"#a11"}} disabled={ban||loadingTH} onClick={()=>removeTH(th)}>Xóa nháp</button>
          <img style={{width:'100%'}} src={'data:image/jpeg;base64,'+th.image} alt="Phiếu gốc"/>
          <p>{th.meta[0]} · {th.meta[1]} · Vỏ trả {th.meta[3]||'?'} · Tiền hàng {th.meta[4]||'?'} · Thuế {th.meta[5]||'?'} · Tổng {th.meta[6]||'?'}</p>
          {th.lines.map((r,i)=><div key={i} style={{background:'#fff1bc'}}>{r[0]||'?'} · {r[1]} · Mua {r[2]||'?'} · Tặng {r[3]||'?'}<div>{r[2]==='0'?'Hàng tặng · 0 đ':'Nhập giá theo phiếu ở bước Tự động điền phiếu nhập.'}</div></div>)}
          <label>Số phiếu NCC <input value={so} maxLength={80} onChange={e=>numberSet(e.target.value)}/></label>
          <p>Chọn đúng sản phẩm và nhập số thực nhận, giá, vỏ trả ở dưới. Đối chiếu hàng tặng và thuế với tổng tiền.</p>
          <label><input type="checkbox" checked={review} onChange={e=>check(e.target.checked)}/> Đã đối chiếu với ảnh gốc</label>
          <button type="button" onClick={()=>{pick(null);setNccId('');setNgay(ngayVN())}} disabled={!!chon.length}>Bỏ chọn khi biểu mẫu trống</button>
        </div>}
      </div>}
        <div className="nhap-kv-dau">
          {phieu && <h2>{`Sửa phiếu nhập ${hienNgay(phieu.Ngay)} · ${phieu.TenNCC}`}</h2>}
          <div className="nhap-kv-tim">
            <input type="search" placeholder="🔍 Tìm hàng hoá theo mã hoặc tên" aria-label="Tìm mặt hàng để thêm" value={tim}
              onChange={(e) => setTim(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && tim.trim() && goiY.length > 0) { e.preventDefault(); them(goiY[0].id) } }} />
            {(tim.trim() || thChon) && (
              <div className="nhap-kv-ds" role="listbox">
                {goiY.map((s) => (
                  <button key={s.id} type="button" role="option" aria-selected={false} onClick={() => them(s.id)}>
                    <strong>{String(s.Ten)}</strong>
                    <small>{[ma(s), String(s.DonVi ?? '').toLowerCase(), s.CoVo ? 'có vỏ' : '', `tồn ${dinhDangSo(ton.get(s.id)?.Day ?? 0)}`].filter(Boolean).join(' · ')}</small>
                  </button>
                ))}
                {goiY.length === 0 && <p className="ghi-chu">Không còn mặt hàng nào khớp.</p>}
              </div>
            )}
          </div>
        </div>
        {dsTh.length > 1 && (
          <div className="dai-chip nhap-kv-th" role="group" aria-label="Lọc thương hiệu">
            {dsTh.map((t) => (
              <button key={t} type="button" className={'chip' + (thChon === t ? ' dang-chon' : '')} aria-pressed={thChon === t}
                onClick={() => setThChon(thChon === t ? '' : t)}>
                {t} <small>{sanPham.filter((s) => thSp.get(s.id)?.ten === t && !chon.includes(s.id)).length}</small>
              </button>
            ))}
          </div>
        )}
        <div className="nhap-kv-bang">
          <div className="nhap-kv-hang nhap-kv-tieude">
            <span>STT</span><span>Mã hàng</span><span>Tên hàng</span><span>ĐVT</span><span>Số lượng</span><span>Đơn giá</span><span>Vỏ trả NCC</span><span>Thành tiền</span><span />
          </div>
          {chon.map((id) => sanPham.find((s) => s.id === id)).filter((s): s is CoId<BanGhi> => !!s).map((s, i) => {
            const so = soVao(sl[s.id] ?? ''); const m = laMuon(s.id), g = !m && gia[s.id] ? Number(gia[s.id]) : 0
            return (
              <div key={s.id} className="nhap-kv-hang">
                <span className="nk-stt">{i + 1}</span>
                <span className="nk-ma">{ma(s) || '—'}</span>
                <span className="nk-ten">{String(s.Ten)}
                  <label className="nk-muon"><input type="checkbox" aria-label={`Hàng mượn ${String(s.Ten)}`} checked={m} onChange={(e) => setMuon({ ...muon, [s.id]: e.target.checked })} /> Hàng mượn</label></span>
                <span className="nk-dvt">{String(s.DonVi ?? '').toLowerCase()}</span>
                <label className="nk-o"><small>SL</small><input inputMode="numeric" aria-label={`Số nhập ${String(s.Ten)}`} placeholder="0" value={sl[s.id] ?? ''}
                  onChange={(e) => setSl({ ...sl, [s.id]: e.target.value.replace(/\D/g, '') })} /></label>
                <label className="nk-o"><small>Đơn giá</small><input inputMode="numeric" disabled={m} aria-label={`Giá nhập ${String(s.Ten)}`} placeholder="—" value={!m && gia[s.id] ? hienGia(Number(gia[s.id])) : ''}
                  onChange={(e) => setGia({ ...gia, [s.id]: e.target.value.split(",")[0].replace(/\D/g, '') })} /></label>
                {s.CoVo && !m ? (
                  <label className="nk-o"><small>Vỏ trả</small><input inputMode="numeric" aria-label={`Vỏ trả ${String(s.Ten)}`}
                    value={vo[s.id] ?? (sl[s.id] ?? '')}
                    onChange={(e) => setVo({ ...vo, [s.id]: e.target.value.replace(/\D/g, '') })} /></label>
                ) : <span className="nk-o ghi-chu">{m ? 'trả bình đầy' : '—'}</span>}
                <span className="nk-tien">{m ? <span className="nhan-muon">Mượn</span> : so * g > 0 ? dinhDangSo(so * g) : '—'}</span>
                <button type="button" className="nhap-bo" aria-label={`Bỏ ${String(s.Ten)}`} onClick={() => bo(s.id)}>✕</button>
              </div>
            )
          })}
          {chon.length === 0 && (
            <div className="nhap-kv-trong">
              <p><strong>Chưa có mặt hàng nào</strong></p>
              <p className="ghi-chu">Gõ tên / mã hàng ở ô tìm, hoặc bấm thương hiệu để chọn.</p>
              {hayNhap.length > 0 && (
                <div className="nhap-goi-y">
                  <span className="ghi-chu">Hay nhập từ NCC này:</span>
                  {hayNhap.map((s) => <button key={s.id} type="button" onClick={() => them(s.id)}>+ {String(s.Ten)}</button>)}
                </div>
              )}
            </div>
          )}
        </div>
        <p className="ghi-chu">Vỏ rỗng trong kho: <strong>{dinhDangSo(voKho)}</strong> (vỏ chung mọi loại bình). Vỏ trả NCC tự điền bằng số nhập (đổi 1-1). Trả ít hơn → công ty nợ NCC thêm vỏ; trả nhiều hơn → bớt nợ vỏ. <b>Hàng mượn</b>: không trả vỏ, sau này trả lại bình đầy.</p>
      </div>
      <aside className="nhap-kv-phai">
        <label>
          Nhà cung cấp *
          <select value={nccId} onChange={(e) => setNccId(e.target.value)}>
            <option value="">— Chọn —</option>
            {ncc.map((n) => <option key={n.id} value={n.id}>{String(n.Ten)}</option>)}
          </select>
        </label>
        {ncc.length === 0 && <p className="ghi-chu">Chưa có nhà cung cấp. Admin thêm ở Danh mục → Nhà cung cấp.</p>}
        <label>
          Ngày nhập
          <input type="date" value={ngay} max={ngayVN()} onChange={(e) => setNgay(e.target.value)} />
        </label>
        <div className="nhap-kv-dong"><span>Tổng tiền hàng <small>({dong.length})</small></span><strong>{dinhDangSo(tong)}</strong></div>
        {chon.length > 1 && (
          <label className="o-tick"><input type="checkbox" checked={chiMuon} onChange={(e) => setMuon(Object.fromEntries(chon.map((id) => [id, e.target.checked])))} /> Cả phiếu là hàng mượn</label>
        )}
        {laAdmin && !chiMuon && (
          <fieldset className="tra-ncc">
            <legend>Đã trả NCC lúc nhập <small className="ghi-chu">(bỏ trống = ghi nợ)</small></legend>
            <label>Tiền mặt (két)<input inputMode="numeric" aria-label="Trả NCC tiền mặt" placeholder="0" value={traTM ? dinhDangSo(soVao(traTM)) : ''} onChange={(e) => setTraTM(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Chuyển khoản<input inputMode="numeric" aria-label="Trả NCC chuyển khoản" placeholder="0" value={traCK ? dinhDangSo(soVao(traCK)) : ''} onChange={(e) => setTraCK(e.target.value.replace(/\D/g, ''))} /></label>
            {tong > 0 && <button type="button" className="nut-lien" onClick={() => { setTraTM(String(tong)); setTraCK('') }}>Trả đủ {dinhDangSo(tong)}đ tiền mặt</button>}
          </fieldset>
        )}
        <div className="nhap-kv-dong nhap-kv-can"><span>Cần trả nhà cung cấp</span><strong>{dinhDangSo(Math.max(0, tong - daTra))}</strong></div>
        <label>Ghi chú<textarea rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
        {phieu && (
          <label>Lý do sửa *<input value={lyDo} placeholder="VD: nhập nhầm số lượng, thực tế 80 bình" onChange={(e) => setLyDo(e.target.value)} /></label>
        )}
        {loi && <p className="loi" role="alert">{loi}</p>}
        <div className="hang-nut">
          <button className="nut-vien" onClick={huy} disabled={ban}>{phieu ? 'Thôi, không sửa' : 'Huỷ'}</button>
          <button onClick={gui} disabled={ban}>{phieu ? 'Xem lại phiếu đã sửa ›' : 'Hoàn thành ›'}</button>
        </div>
      </aside>
    </section>
  )
}

// ── Huỷ phiếu nhập (nhập trùng / nhập nhầm cả phiếu) ───────────────────
function HuyPhieu({ phieu, xong, dong }: { phieu: CoId<PhieuNhap>; xong: (t: string) => void; dong: () => void }) {
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function gui() {
    if (!lyDo.trim()) return setLoi('Cần ghi lý do huỷ.')
    setBan(true); setLoi(null)
    try {
      await goi('suaPhieuNhap', { PhieuId: phieu.id, Huy: true, LyDo: lyDo })
      xong(`Đã huỷ phiếu nhập ${hienNgay(phieu.Ngay)} · ${phieu.TenNCC} — tồn kho và nợ vỏ NCC đã trừ lại.`)
    } catch (e) {
      setLoi(loiMayChu(e)); setBan(false)
    }
  }
  return (
    <div className="hop-huy">
      <p><strong>Huỷ cả phiếu?</strong> Hàng đầy sẽ bị trừ khỏi kho, vỏ đã trả NCC được cộng lại. Phiếu vẫn còn vết trong lịch sử.</p>
      <label>Lý do huỷ *<input value={lyDo} placeholder="VD: nhập trùng phiếu" onChange={(e) => setLyDo(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut nho">
        <button className="nut-huy-dac" onClick={gui} disabled={ban}>{ban ? 'Đang huỷ…' : 'Xác nhận huỷ phiếu'}</button>
        <button className="nut-vien" onClick={dong} disabled={ban}>Không huỷ</button>
      </div>
    </div>
  )
}

// ── Tồn đầu kỳ / điều chỉnh (Admin) ───────────────────────────────────
/** `sp.id === VO` → đặt số vỏ rỗng chung; còn lại → hàng đầy của sản phẩm. */
function FormDatTon({ sp, ton, voKho, xong, huy }: { sp: CoId<BanGhi>; ton?: TonKho; voKho: number; xong: (t: string) => void; huy: () => void }) {
  const laVo = sp.id === VO
  const [day, setDay] = useState(String(ton?.Day ?? ''))
  const [voRong, setVoRong] = useState(String(voKho))
  const [lyDo, setLyDo] = useState(ton ? '' : 'Tồn đầu kỳ')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function gui() {
    setLoi(null)
    setBan(true)
    try {
      await goi('datTonKho', { SanPhamId: sp.id, Day: laVo ? 0 : soVao(day), VoRong: laVo ? soVao(voRong) : 0, LyDo: lyDo })
      xong(laVo ? `Đã đặt số vỏ rỗng trong kho: ${soVao(voRong)}.` : `Đã đặt tồn ${String(sp.Ten)}.`)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }
  return (
    <div className="form-dm">
      {laVo ? (
        <label>Vỏ rỗng trong kho (mọi loại bình)<input inputMode="numeric" value={voRong} onChange={(e) => setVoRong(e.target.value.replace(/\D/g, ''))} /></label>
      ) : (
        <label>Hàng đầy trong kho<input inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, ''))} /></label>
      )}
      <label>Lý do *<input value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="Tồn đầu kỳ / kiểm kho ngày…" /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={gui} disabled={ban}>{ban ? 'Đang lưu…' : 'Lưu'}</button>
        <button className="nut-vien" onClick={huy} disabled={ban}>Huỷ</button>
      </div>
    </div>
  )
}

// ── Màn chính ───────────────────────────────────────────────────────────
/** Admin: đưa TOÀN BỘ tồn (hàng đầy, vỏ rỗng, hàng trên xe) về 0 — bắt đầu dùng thật. Máy chủ: datTonVe0. */
function VeKhong({ xong }: { xong: (t: string) => void }) {
  const [mo, setMo] = useState(false)
  const [lyDo, setLyDo] = useState('Bắt đầu sử dụng — xoá tồn thử')
  const [caNoVo, setCaNoVo] = useState(true)
  const [coChuyen, setCoChuyen] = useState(false) // máy chủ báo còn chuyến đang chạy
  const [dongChuyen, setDongChuyen] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  async function chay() {
    if (!confirm(`Đưa TOÀN BỘ tồn về 0: hàng đầy mọi sản phẩm, vỏ rỗng trong kho, hàng và vỏ trên mọi xe${caNoVo ? ', NỢ VỎ mọi nhà cung cấp' : ''}${dongChuyen ? ', ĐÓNG mọi chuyến đang chạy (không đối soát)' : ''}?\nKhông đụng nợ tiền, nợ khách, đơn hàng, phiếu cũ. Mỗi dòng có ghi vào nhật ký.`)) return
    setBan(true); setLoi(null)
    try {
      const r = await goi<{ soDong: number }>('datTonVe0', { LyDo: lyDo, NoVoNCC: caNoVo, DongChuyen: dongChuyen })
      setMo(false); xong(r.soDong ? `Đã đưa ${r.soDong} dòng tồn về 0. Giờ nhập tồn đầu kỳ thật (bấm từng dòng)${caNoVo ? ', nợ vỏ NCC thật ở Công nợ NCC' : ''}.` : 'Tồn đã bằng 0 sẵn — không có gì để đổi.')
    } catch (e) { const m = loiMayChu(e); setLoi(m); if (m.includes('chuyến đang chạy')) setCoChuyen(true) }
    setBan(false)
  }
  if (!mo) return <div className="hang-nut"><button className="nut-vien" onClick={() => setMo(true)}>Đưa toàn bộ tồn về 0…</button></div>
  return (
    <section className="the the-rong">
      <h2>Đưa toàn bộ tồn về 0</h2>
      <p className="ghi-chu">Dùng một lần khi bắt đầu dùng thật. Hàng đầy, vỏ rỗng trong kho và hàng / vỏ trên xe về 0. <b>Không</b> đụng nợ tiền, nợ khách, đơn, chuyến, phiếu cũ. Chuyến đang chạy phải kết thúc trước.</p>
      <label className="o-tick"><input type="checkbox" checked={caNoVo} onChange={(e) => setCaNoVo(e.target.checked)} /> Đưa cả <b>nợ vỏ nhà cung cấp</b> về 0</label>
      {coChuyen && (
        <label className="o-tick"><input type="checkbox" checked={dongChuyen} onChange={(e) => { setDongChuyen(e.target.checked); setLoi(null) }} /> Đóng luôn <b>các chuyến đang chạy</b></label>
      )}
      {coChuyen && <p className="ghi-chu">Chuyến thử còn treo → Hoàn thành, không đối soát tiền / hàng. Đơn trên chuyến giữ nguyên.</p>}
      <label>Lý do<input value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button disabled={ban || !lyDo.trim()} onClick={chay}>{ban ? 'Đang ghi…' : 'Đưa về 0'}</button>
        <button className="nut-vien" disabled={ban} onClick={() => setMo(false)}>Huỷ</button>
      </div>
    </section>
  )
}

export default function Kho({ mucBanDau, chiMuc }: { mucBanDau?: string; chiMuc?: boolean }) {
  const { co, laAdmin } = useQuyen()
  const duocNhap = co('nhaphang')
  const duocXuat = co('xuatkho')
  const traNcc = co('trancc')
  const [muc, setMuc] = useState<'ton' | 'xuat' | 'nhap' | 'huy' | 'lichsu'>((mucBanDau as 'ton') ?? (duocXuat ? 'xuat' : 'ton'))
  const [moNhap, setMoNhap] = useState(false)
  const [datTon, setDatTon] = useState<string | null>(null)
  const [kiem, setKiem] = useState(mucBanDau === 'kiem')
  const [tin, setTin] = useState<string | null>(null)
  const [moPhieu, setMoPhieu] = useState<string | null>(null)
  const [suaPhieu, setSuaPhieu] = useState<string | null>(null)
  const [huyPhieu, setHuyPhieu] = useState<string | null>(null)
  const duocSua = (p: PhieuNhap) => laAdmin || (duocNhap && Date.now() - (p.TaoLuc?.toMillis() ?? Date.parse(p.Ngay + 'T00:00:00+07:00')) <= SUA_TRONG_MS)

  const { ds: spRaw } = useNghe<BanGhi>(() => collection(db, 'SanPham'), [])
  const { ds: tonRaw } = useNghe<TonKho>(() => collection(db, 'TonKho'), [])
  const { ds: nccRaw } = useNghe<BanGhi>(() => collection(db, 'NhaCungCap'), [])
  const { ds: phieu, loi: loiPhieu } = useNghe<PhieuNhap>(
    () => query(collection(db, 'PhieuNhap'), where('Ngay', '>=', ngayVN(-30))), [],
  )

  const sanPham = (spRaw ?? []).filter((s) => s.TrangThai !== 'Inactive').sort((a, b) => String(a.Ten).localeCompare(String(b.Ten), 'vi'))
  // Hàng KM tồn chung (tonTheo.ts): không nhập / huỷ / đặt tồn riêng — làm trên sản phẩm gốc.
  const bangTon = lapBangTon(sanPham.map((s) => ({ id: s.id, TonTheo: s.TonTheo })))
  const spTon = sanPham.filter((s) => !bangTon[s.id])
  const ncc = (nccRaw ?? []).filter((n) => n.TrangThai !== 'Inactive')
  const ton = new Map((tonRaw ?? []).map((t) => [t.id, t]))
  // Vỏ chung: cộng mọi tài liệu (dữ liệu cũ còn ghi vỏ theo từng sản phẩm).
  const voKho = (tonRaw ?? []).reduce((n, t) => n + (t.VoRong ?? 0), 0)

  const xong = (t: string) => { setTin(t); setMoNhap(false); setDatTon(null); setSuaPhieu(null); setHuyPhieu(null); setKiem(false) }
  // Chưa tải xong thì KHÔNG hiện form (22/12/2026): trước đây form mở ra với tồn = 0.
  const daTai = spRaw != null && tonRaw != null
  const choTai = <p className="dang-tai" role="status">Đang tải số tồn…</p>
  const dangSua = (phieu ?? []).find((p) => p.id === suaPhieu)

  return (
    <div className={'man' + (muc === 'ton' ? ' man-rong' : '')}>
      {!chiMuc && <div className="hang-nut nho">
        {duocXuat && <button className={muc === 'xuat' ? '' : 'nut-vien'} onClick={() => setMuc('xuat')}>Xuất kho</button>}
        <button className={muc === 'ton' ? '' : 'nut-vien'} onClick={() => setMuc('ton')}>Tồn kho</button>
        <button className={muc === 'nhap' ? '' : 'nut-vien'} onClick={() => setMuc('nhap')}>Phiếu nhập</button>
        <button className={muc === 'huy' ? '' : 'nut-vien'} onClick={() => setMuc('huy')}>Xuất huỷ</button>
        <button className={muc === 'lichsu' ? '' : 'nut-vien'} onClick={() => setMuc('lichsu')}>Lịch sử kiểm / chỉnh tồn</button>
      </div>}
      {muc === 'lichsu' && <LichSuTon />}
      {tin && <p className="tin-tot" role="status">{tin}</p>}

      {muc === 'xuat' && !daTai && choTai}
      {muc === 'xuat' && daTai && <XuatKho sanPham={sanPham} ton={ton} />}
      {muc === 'huy' && !daTai && choTai}
      {muc === 'huy' && daTai && (
        <XuatHuy laAdmin={co('xuathuy')} voKho={voKho} tonDay={new Map([...ton].map(([k, t]) => [k, t.Day ?? 0]))}
          sanPham={spTon.map((s) => ({ id: s.id, Ten: String(s.Ten), DonVi: String(s.DonVi ?? ''), CoVo: s.CoVo === true }))} />
      )}

      {(muc === 'ton' || muc === 'nhap') && duocNhap && !moNhap && !(dangSua && muc === 'nhap') && (
        <div className="hang-nut kho-nut">
          <button onClick={() => { setMoNhap(true); setTin(null) }}>+ Nhập hàng</button>
          {muc === 'ton' && co('datton') && !kiem && <button className="nut-vien" onClick={() => { setKiem(true); setTin(null) }}>Kiểm kho</button>}
        </div>
      )}
      {moNhap && !(daTai && nccRaw) && choTai}
      {moNhap && daTai && nccRaw && <FormNhap laAdmin={traNcc} sanPham={spTon} ncc={ncc} ton={ton} voKho={voKho} phieuGan={phieu ?? []} xong={xong} huy={() => setMoNhap(false)} />}

      {muc === 'ton' && !moNhap && co('datton') && !kiem && (!duocNhap || !chiMuc) && (
        <div className="hang-nut nho">
          {!duocNhap && <button className="nut-vien" onClick={() => { setKiem(true); setTin(null) }}>Kiểm kho</button>}
          {!chiMuc && <button className="nut-lien" onClick={() => setMuc('lichsu')}>Lịch sử kiểm / chỉnh tồn</button>}
        </div>
      )}
      {muc === 'ton' && !moNhap && kiem && !daTai && choTai}
      {muc === 'ton' && !moNhap && kiem && daTai && (
        <FormKiemKho sanPham={spTon.map((s) => ({ id: s.id, Ten: String(s.Ten), DonVi: String(s.DonVi ?? '') }))}
          tonDay={new Map([...ton].map(([k, t]) => [k, t.Day ?? 0]))} voKho={voKho} xong={xong} huy={() => setKiem(false)} />
      )}
      {muc === 'ton' && !moNhap && !kiem && (
        <TonKhoHienTai
          goiY={co('datton') ? 'bấm dòng (hoặc ô Vỏ rỗng) để điều chỉnh tồn' : undefined}
          bam={co('datton') ? (id) => setDatTon(datTon === id ? null : id) : undefined}
          moRong={(id) => datTon !== id || !daTai ? null : id === VO
            ? <FormDatTon sp={{ id: VO, Ten: TEN_VO } as CoId<BanGhi>} voKho={voKho} xong={xong} huy={() => setDatTon(null)} />
            : spTon.some((s) => s.id === id) && <FormDatTon sp={spTon.find((s) => s.id === id)!} ton={ton.get(id)} voKho={voKho} xong={xong} huy={() => setDatTon(null)} />}
        />
      )}

      {muc === 'ton' && !moNhap && !kiem && laAdmin && <VeKhong xong={xong} />}

      {dangSua && muc === 'nhap' && daTai && nccRaw && (
        <FormNhap laAdmin={traNcc} key={dangSua.id} phieu={dangSua} phieuGan={phieu ?? []} sanPham={spTon} ncc={ncc} ton={ton} voKho={voKho} xong={xong} huy={() => setSuaPhieu(null)} />
      )}
      {muc === 'nhap' && !moNhap && !dangSua && spRaw && nccRaw && <HangMuon sanPham={spRaw.map((s) => ({ id: s.id, Ten: String(s.Ten), DonVi: String(s.DonVi ?? '') }))} chonDuoc={spTon.map((s) => s.id)} ncc={ncc.map((n) => ({ id: n.id, Ten: String(n.Ten) }))} ton={new Map([...ton].map(([k, t]) => [k, t.Day ?? 0]))} />}
      {muc === 'nhap' && !moNhap && !dangSua && (
        <section className="the the-rong">
          <h2>Phiếu nhập 30 ngày gần đây</h2>
          {loiPhieu && <p className="loi">{loiPhieu}</p>}
          {phieu && phieu.length === 0 && <p className="ghi-chu">Chưa có phiếu nhập.</p>}
          <ul className="ds-nv">
            {(phieu ?? []).slice().sort((a, b) => (a.Ngay < b.Ngay ? 1 : -1)).map((p) => (
              <li key={p.id} className="dong-nv">
                <button className="dong-nv-dau" onClick={() => setMoPhieu(moPhieu === p.id ? null : p.id)}>
                  <span><strong>{hienNgay(p.Ngay)} · {p.TenNCC}</strong><small>{p.Dong.map((d) => `${d.Ten} × ${d.SoLuong}${d.Muon ? ' (mượn)' : ''}`).join(', ')}{p.SoLanSua ? ' · đã sửa' : ''}</small></span>
                </button>
                {moPhieu === p.id && (
                  <div className="dong-nv-than">
                    {p.Dong.map((d) => (
                      <p key={d.SanPhamId} className="ghi-chu">
                        {d.Ten}: {d.Muon ? 'mượn' : 'nhập'} {d.SoLuong}{!p.GiaNhapGoc && d.DonGia != null && ` × ${hienGia(d.DonGia)}đ`}{d.CoVo && d.VoTra > 0 && ` · trả ${d.VoTra} vỏ`}
                      </p>
                    ))}
                    {p.TongTien > 0 && <p>Tổng: <strong>{dinhDangSo(p.TongTien)}đ</strong>{(p.TraTienMat ?? 0) + (p.TraChuyenKhoan ?? 0) > 0 && <span className="ghi-chu"> · đã trả {dinhDangSo((p.TraTienMat ?? 0) + (p.TraChuyenKhoan ?? 0))}đ</span>}</p>}
                    {p.GiaNhapGoc?.map((g,i)=><p key={i}>{p.Dong.find(d=>d.SanPhamId===g.SanPhamId)?.Ten} · Mua {g.Mua} · Tặng {g.Tang} · Giá nhập gốc trước thuế: <b>{hienGia(g.GiaNhap)}đ</b></p>)}
                    {p.XacNhanVo?.Vuot && <p className="xn-canh">⚠ Lúc nhập đã trả {p.XacNhanVo.Tra} vỏ, tồn trước {p.XacNhanVo.TonTruoc}, tồn sau {p.XacNhanVo.TonSau}. Cần đối chiếu vỏ.</p>}
                    {p.GhiChu && <p className="ghi-chu">Ghi chú: {p.GhiChu}</p>}
                    <p className="ghi-chu">Người nhập: {p.TenNguoiTao}</p>
                    {!!p.SoLanSua && <p className="ghi-chu">✎ Đã sửa {p.SoLanSua} lần · lần cuối: {p.TenNguoiSua} — {p.LyDoSua}</p>}
                    {duocNhap && (duocSua(p) ? (
                      huyPhieu === p.id ? (
                        <HuyPhieu phieu={p} xong={xong} dong={() => setHuyPhieu(null)} />
                      ) : (
                        <div className="hang-nut nho">
                          <button className="nut-vien" onClick={() => { setSuaPhieu(p.id); setTin(null); window.scrollTo(0, 0) }}>✎ Sửa phiếu</button>
                          <button className="nut-vien nut-nguy-vien" onClick={() => setHuyPhieu(p.id)}>Huỷ phiếu</button>
                        </div>
                      )
                    ) : <p className="ghi-chu">Phiếu quá 7 ngày — nhờ Admin sửa nếu sai.</p>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
