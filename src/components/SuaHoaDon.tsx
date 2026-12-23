// Sửa / huỷ hoá đơn (17/12/2026, Vicky). Quy tắc ở functions/src/suaHoaDonLogic.ts,
// máy chủ suaHoaDon / huyHoaDon kiểm lại hết. Hai trường hợp:
//   • Chuyến CHƯA chốt: sửa số, giá, tiền, vỏ — chốt chuyến tính theo phiếu mới.
//   • Chuyến ĐÃ chốt: sửa số, giá; tiền đã thu giữ nguyên, chênh lệch → công nợ khách.
import { useState } from 'react'
import { collection, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe, useNgheMot, type CoId } from '../lib/nghe'
import { dinhDangSo, docSo } from '../lib/so'
import { goi, loiMayChu } from '../lib/goiMayChu'
import type { HoaDon as HD } from '../lib/hoaDon'
import { chiaVo, coGiamGia, coGiaoThieu, coTangGia, tienCoc, tienHang, type DongGiao, type VoGiao } from '../../functions/src/giaoLogic'
import { TEN_VO, VO, soCoVo, tongVo, type TheoSp } from '../../functions/src/vo'

const so = (s: string | undefined, mac: number) => (s === undefined ? mac : docSo(s) ?? 0)
const am = (n: number) => (n < 0 ? '−' : '+') + dinhDangSo(Math.abs(n))

/** Trạng thái chuyến của hoá đơn: 'chua' (sửa tự do) | 'chot' | null (không sửa được) | undefined (đang tải). */
export function useTrangThaiChot(chuyenId: string): 'chua' | 'chot' | null | undefined {
  const c = useNgheMot<{ TrangThai: string }>(() => doc(db, 'Chuyen', chuyenId), [chuyenId])
  if (c === undefined) return undefined
  if (!c) return null
  return c.TrangThai === 'HoanThanh' ? 'chot' : ['DangGiao', 'VeKho'].includes(c.TrangThai) ? 'chua' : null
}

/** Chuyến chưa chốt nhưng hàng đã chuyển sang chuyến sau của xe (17/12/2026). */
function useDaChuyen(chuyenId: string) {
  return useNgheMot<{ HangDaChuyen?: boolean }>(() => doc(db, 'Chuyen', chuyenId), [chuyenId])?.HangDaChuyen === true
}

export function FormSuaHD({ h, dong: dongDong }: { h: CoId<HD>; dong: (tin: string) => void }) {
  const chot = useTrangThaiChot(h.ChuyenId)
  const daChuyen = useDaChuyen(h.ChuyenId) && chot === 'chua'
  const cn = useNgheMot<{ NoVo?: TheoSp }>(() => (h.KhachHangId ? doc(db, 'CongNoKhach', h.KhachHangId) : null), [h.KhachHangId])
  const goc = h.Dong as unknown as DongGiao[]
  const [sl, setSl] = useState<Record<string, string>>({})
  const [gia, setGia] = useState<Record<string, string>>({})
  const [tm, setTm] = useState<string>()
  const [ck, setCk] = useState<string>()
  const voCu = (h.Vo ?? []) as unknown as VoGiao[]
  const voChung = voCu.every((v) => v.SanPhamId === VO)
  const [voThu, setVoThu] = useState<string>()
  const [khachNoVo, setKhachNoVo] = useState(() => !voCu.some((v) => v.CocVo > 0))
  const [lyDoGiam, setLyDoGiam] = useState('')
  const [lyDoThieu, setLyDoThieu] = useState('')
  const [lyDo, setLyDo] = useState('')
  const [traVeKho, setTraVeKho] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  // Thêm sản phẩm mới vào hoá đơn (19/12/2026) — máy chủ đọc lại tên / đơn vị / vỏ / giá từ danh mục.
  const { ds: dsSp } = useNghe<{ Ten: string; DonVi: string; CoVo?: boolean; GiaBan?: number; MaHang?: string; TrangThai?: string }>(() => collection(db, 'SanPham'), [])
  const [them, setThem] = useState<DongGiao[]>([])
  const [timSp, setTimSp] = useState('')

  if (chot === undefined) return <p className="ghi-chu">Đang tải…</p>
  if (chot === null) return <p className="loi">Chuyến của hoá đơn này không ở trạng thái sửa được.</p>

  const boDau = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
  const daCo = new Set([...goc, ...them].map((d) => d.SanPhamId))
  const goiY = timSp.trim()
    ? (dsSp ?? []).filter((x) => x.TrangThai !== 'Inactive' && !daCo.has(x.id) && boDau(`${x.MaHang ?? ''} ${x.Ten}`).includes(boDau(timSp.trim()))).slice(0, 8)
    : []
  function themSp(x: NonNullable<typeof dsSp>[number]) {
    const g = Number(x.GiaBan ?? 0)
    setThem([...them, { SanPhamId: x.id, Ten: x.Ten, DonVi: x.DonVi, CoVo: x.CoVo === true, SoLuongDon: 0, SoLuong: 1, GiaDon: g, DonGia: g }])
    setTimSp('')
  }

  const dong = [...goc, ...them].map((d) => ({ ...d, SoLuong: so(sl[d.SanPhamId], d.SoLuong), DonGia: so(gia[d.SanPhamId], d.DonGia) }))
  const th = tienHang(dong)
  // Vỏ (chỉ khi chưa chốt; vỏ chung). Đã chốt: máy chủ tự đổi nợ vỏ theo số bình có vỏ.
  const giaCoc = voCu[0]?.GiaCocVo ?? 0
  const soVoThu = so(voThu, voCu.reduce((s, v) => s + v.VoThu, 0))
  const giaoCoVo = soCoVo(dong)
  const vo: VoGiao[] = chot === 'chua' && voChung && (giaoCoVo > 0 || soVoThu > 0)
    ? [{ SanPhamId: VO, Ten: TEN_VO, VoThu: soVoThu, ...chiaVo(giaoCoVo, soVoThu, tongVo(cn?.NoVo), khachNoVo, giaCoc) }]
    : voCu
  const coc = tienCoc(vo)
  const phaiThu = th + coc
  const tienMat = chot === 'chot' ? h.TT.TienMat : so(tm, h.TT.TienMat)
  const chuyenKhoan = chot === 'chot' ? h.TT.ChuyenKhoan : so(ck, h.TT.ChuyenKhoan)
  const ghiNo = phaiThu - tienMat - chuyenKhoan
  const ckKhoa = !!h.CK && h.CK.TrangThai !== 'ChoXacNhan'
  const doiGia = coGiamGia(dong) || coTangGia(dong)
  const thieu = !h.TaiCho && coGiaoThieu(dong)
  const giamSo = goc.some((g, i) => dong[i].SoLuong < g.SoLuong)

  async function luu() {
    setLoi(null)
    if (!lyDo.trim()) return setLoi('Cần ghi lý do sửa.')
    setBan(true)
    try {
      const kq = await goi<{ daChot: boolean; noTienThem?: number; noVoThem?: number; traKho?: number }>('suaHoaDon', {
        PhieuId: h.id, LyDo: lyDo, Dong: dong.map((d) => ({ SanPhamId: d.SanPhamId, SoLuong: d.SoLuong, DonGia: d.DonGia })),
        ...(chot === 'chua' ? { TT: { TienMat: tienMat, ChuyenKhoan: chuyenKhoan, GhiNo: ghiNo }, ...(voChung ? { Vo: vo } : {}), LyDoGiamGia: lyDoGiam, LyDoGiaoThieu: lyDoThieu } : { TraVeKho: traVeKho }),
      })
      dongDong(kq.daChot
        ? `Đã sửa hoá đơn. Công nợ khách ${am(kq.noTienThem ?? 0)}đ${kq.noVoThem ? `, nợ vỏ ${am(kq.noVoThem)}` : ''}${kq.traKho ? (kq.traKho > 0 ? `, ${kq.traKho} hàng về kho` : `, trừ thêm ${-kq.traKho} hàng trong kho`) : ''}.`
        : 'Đã sửa hoá đơn — chốt chuyến sẽ tính theo số mới.')
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  return (
    <div className="form-dm sua-hd">
      <h3>Sửa hoá đơn</h3>
      <p className="ghi-chu">{h.TaiKho
        ? 'Bán tại kho: tiền đã thu giữ nguyên, chênh lệch vào công nợ khách; bớt hàng thì cộng lại kho, thêm hàng thì trừ kho. Gõ sai tiền thu: bấm "Sửa tiền thu".'
        : chot === 'chot'
        ? 'Chuyến đã chốt: tiền mặt / chuyển khoản tài xế đã thu giữ nguyên — phần chênh lệch cộng / trừ vào công nợ khách. Gõ sai tiền thu: bấm "Sửa tiền thu". Số bình có vỏ đổi → nợ vỏ đổi theo.'
        : 'Chuyến chưa chốt: sửa tự do — kho chốt chuyến sẽ tính theo số mới.'}</p>
      {daChuyen && <p className="canh-bao">Xe đã chạy chuyến sau, hàng chuyến này đã chuyển sang đó — chưa chốt thì chỉ sửa được giá và tiền. Muốn đổi số lượng / vỏ: nhờ thủ kho chốt chuyến trước.</p>}
      <div className="bang-giao">
        <div className="bang-giao-dau"><span>Sản phẩm</span><span>Số</span><span>Đơn giá</span></div>
        {[...goc, ...them].map((d) => {
          const moi = !goc.includes(d)
          const bo = (sl[d.SanPhamId] ?? String(d.SoLuong)) === '0'
          return (
            <div key={d.SanPhamId} className={'bang-giao-dong' + (bo ? ' sua-hd-bo' : '')}>
              <span>{d.Ten}<small>{moi ? '➕ thêm mới' : `trước: ${d.SoLuong} × ${dinhDangSo(d.DonGia)}`}{bo ? ' · bỏ khỏi hoá đơn' : ''}</small></span>
              <input inputMode="numeric" aria-label={`Số ${d.Ten}`} disabled={daChuyen} value={sl[d.SanPhamId] ?? String(d.SoLuong)}
                onChange={(e) => setSl({ ...sl, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
              <input inputMode="numeric" aria-label={`Giá ${d.Ten}`} value={gia[d.SanPhamId] ?? dinhDangSo(d.DonGia)}
                onChange={(e) => setGia({ ...gia, [d.SanPhamId]: e.target.value.replace(/\D/g, '') })} />
              {!daChuyen && (moi
                ? <button type="button" className="nut-chu sua-hd-xoa" aria-label={`Bỏ ${d.Ten}`} onClick={() => setThem(them.filter((x) => x.SanPhamId !== d.SanPhamId))}>✕</button>
                : <button type="button" className="nut-chu sua-hd-xoa" aria-label={bo ? `Giữ ${d.Ten}` : `Bỏ ${d.Ten}`} title={bo ? 'Lấy lại' : 'Bỏ dòng này (số = 0)'}
                    onClick={() => setSl({ ...sl, [d.SanPhamId]: bo ? String(d.SoLuong || 1) : '0' })}>{bo ? '↺' : '✕'}</button>)}
            </div>
          )
        })}
      </div>
      {!daChuyen && (
        <div className="sua-hd-them">
          <input type="search" value={timSp} onChange={(e) => setTimSp(e.target.value)} placeholder="➕ Thêm sản phẩm — gõ tên / mã hàng" aria-label="Thêm sản phẩm" />
          {goiY.length > 0 && (
            <ul className="ds-goi-y">
              {goiY.map((x) => <li key={x.id}><button type="button" onClick={() => themSp(x)}>{x.Ten} <small>{x.DonVi} · {dinhDangSo(Number(x.GiaBan ?? 0))}</small></button></li>)}
            </ul>
          )}
          {timSp.trim() && dsSp && goiY.length === 0 && <small className="ghi-chu">Không thấy sản phẩm (hoặc đã có trên hoá đơn).</small>}
        </div>
      )}
      {chot === 'chua' && thieu && (
        <label>Lý do giao ít hơn đơn<input value={lyDoThieu} onChange={(e) => setLyDoThieu(e.target.value)} placeholder={h.LyDoGiaoThieu ?? 'Khách lấy bớt, hết hàng…'} /></label>
      )}
      {chot === 'chua' && doiGia && (
        <label>Lý do đổi giá<input value={lyDoGiam} onChange={(e) => setLyDoGiam(e.target.value)} placeholder={h.LyDoGiamGia ?? ''} /></label>
      )}

      {chot === 'chua' && voChung && (giaoCoVo > 0 || soVoThu > 0) && (
        <div className="khoi-vo">
          <label>Vỏ rỗng thu về <small className="ghi-chu">(giao {giaoCoVo} bình có vỏ)</small>
            <input inputMode="numeric" aria-label="Vỏ thu" disabled={daChuyen} value={voThu ?? String(soVoThu)} onChange={(e) => setVoThu(e.target.value.replace(/\D/g, ''))} />
          </label>
          {giaCoc > 0 && soVoThu < giaoCoVo && (
            <label className="o-tick"><input type="checkbox" checked={khachNoVo} onChange={(e) => setKhachNoVo(e.target.checked)} />Khách nợ vỏ — không thu cọc</label>
          )}
          <small className="ghi-chu">{[vo[0]?.NoVo && `nợ ${vo[0].NoVo} vỏ`, vo[0]?.CocVo && `cọc ${vo[0].CocVo} vỏ`, vo[0]?.TraNoVo && `trừ nợ ${vo[0].TraNoVo}`, vo[0]?.HoanCocVo && `hoàn cọc ${vo[0].HoanCocVo}`].filter(Boolean).join(' · ') || 'đủ vỏ'}</small>
        </div>
      )}

      <dl className="hd-tien">
        <dt>Tiền hàng</dt><dd>{dinhDangSo(th)}</dd>
        {coc !== 0 && <><dt>{coc > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ'}</dt><dd>{dinhDangSo(coc)}</dd></>}
        <dt>Khách cần trả</dt><dd><strong>{dinhDangSo(phaiThu)}</strong></dd>
      </dl>
      {chot === 'chua' ? (
        <div className="hang-2">
          <label>Tiền mặt<input inputMode="numeric" value={tm ?? dinhDangSo(h.TT.TienMat)} onChange={(e) => setTm(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Chuyển khoản{ckKhoa && <small className="ghi-chu"> (đã xác nhận — không đổi)</small>}
            <input inputMode="numeric" disabled={ckKhoa} value={ck ?? dinhDangSo(h.TT.ChuyenKhoan)} onChange={(e) => setCk(e.target.value.replace(/\D/g, ''))} /></label>
          <p className={ghiNo < 0 ? 'loi' : 'ghi-chu'}>Ghi nợ (tự tính): <b>{dinhDangSo(ghiNo)}</b>{ghiNo < 0 ? ' — tiền thu nhiều hơn cần trả, giảm tiền mặt / CK.' : ''}</p>
        </div>
      ) : (
        <p className={ghiNo - h.TT.GhiNo ? 'canh-bao-chu' : 'ghi-chu'}>
          Tiền đã thu: mặt {dinhDangSo(h.TT.TienMat)} · CK {dinhDangSo(h.TT.ChuyenKhoan)}. Công nợ khách thay đổi: <b>{am(ghiNo - h.TT.GhiNo)}đ</b>
          {!h.KhachHangId && ghiNo !== h.TT.GhiNo && ' — khách lẻ không ghi nợ được, không lưu được.'}
        </p>
      )}
      {chot === 'chot' && giamSo && !h.TaiKho && (
        <label className="o-tick"><input type="checkbox" checked={traVeKho} onChange={(e) => setTraVeKho(e.target.checked)} />Phần giảm là hàng khách trả lại — cộng lại vào kho</label>
      )}
      <label>Lý do sửa *<input value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="Giao nhầm số, sai giá, khách trả lại…" /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={luu} disabled={ban}>{ban ? 'Đang lưu…' : 'Lưu hoá đơn'}</button>
        <button className="nut-vien" onClick={() => dongDong('')} disabled={ban}>Thôi</button>
      </div>
    </div>
  )
}

export function FormHuyHD({ h, dong }: { h: CoId<HD>; dong: (tin: string, daHuy?: boolean) => void }) {
  const chot = useTrangThaiChot(h.ChuyenId)
  const daChuyen = useDaChuyen(h.ChuyenId) && chot === 'chua'
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  if (chot === undefined) return <p className="ghi-chu">Đang tải…</p>
  if (chot === null) return <p className="loi">Chuyến của hoá đơn này không ở trạng thái huỷ được.</p>
  const daTra = h.TT.TienMat + h.TT.ChuyenKhoan

  async function huy() {
    setLoi(null)
    if (!lyDo.trim()) return setLoi('Cần ghi lý do huỷ.')
    setBan(true)
    try {
      const kq = await goi<{ daChot: boolean; noTien: number; traKho: number; chuyenVeKho: boolean; taiKho?: boolean; traTienMat?: number; voTra?: number }>('huyHoaDon', { PhieuId: h.id, LyDo: lyDo })
      dong(kq.taiKho
        ? `Đã huỷ hoá đơn bán tại kho: ${kq.traKho} hàng về kho${kq.traTienMat ? `, trả lại khách ${dinhDangSo(kq.traTienMat)}đ tiền mặt` : ''}${kq.voTra ? `, trả lại khách ${kq.voTra} vỏ` : ''}${kq.noTien ? `, công nợ khách ${am(kq.noTien)}đ` : ''}.`
        : kq.daChot
        ? `Đã huỷ hoá đơn (khách trả hàng): ${kq.traKho} hàng về kho, công nợ khách ${am(kq.noTien)}đ.`
        : kq.chuyenVeKho
          ? 'Đã huỷ hoá đơn. Chuyến đã về kho nên tài xế không giao lại được — huỷ đơn (Admin) hoặc lập đơn mới trước khi kho chốt chuyến.'
          : 'Đã huỷ hoá đơn — đơn quay về "chờ giao", tài xế giao lại được.', true)
    } catch (e) {
      setLoi(loiMayChu(e))
      setBan(false)
    }
  }

  return (
    <div className="form-dm sua-hd">
      <h3>Huỷ hoá đơn</h3>
      {daChuyen ? (
        <p className="canh-bao">Xe đã chạy chuyến sau, hàng chuyến này đã chuyển sang đó — chưa huỷ được. Nhờ thủ kho chốt chuyến trước, rồi huỷ (= khách trả hàng, hàng về kho).</p>
      ) : h.TaiKho ? (
        <p className="canh-bao">Huỷ = như chưa bán: {h.Dong.map((d) => `${d.SoLuong} ${d.Ten}`).join(', ')} về lại kho, trả lại vỏ khách đã đưa, đảo công nợ.
          {h.TT.TienMat > 0 && <> Tiền mặt {dinhDangSo(h.TT.TienMat)}đ: chưa nộp kế toán thì <b>trả lại khách</b>; đã nộp thì trừ vào nợ của khách.</>}
          {h.TT.ChuyenKhoan > 0 && <> Chuyển khoản {dinhDangSo(h.TT.ChuyenKhoan)}đ: kiểm tra khách đã chuyển chưa để hoàn.</>}</p>
      ) : chot === 'chua' ? (
        <p className="ghi-chu">Chuyến chưa chốt: phiếu giao bị xoá (lưu bản cũ), đơn quay về <b>chờ giao</b> để tài xế giao lại hoặc huỷ đơn. Hàng coi như còn trên xe.</p>
      ) : (
        <p className="canh-bao">Chuyến đã chốt — huỷ = <b>khách trả lại hàng</b>: {h.Dong.filter((d) => d.SoLuong > 0).map((d) => `${d.SoLuong} ${d.Ten}`).join(', ')} cộng lại vào kho;
          công nợ / vỏ của phiếu được đảo lại{daTra > 0 ? `; ${dinhDangSo(daTra)}đ khách đã trả thành công ty nợ khách (trừ vào nợ)` : ''}. Tiền tài xế đã nộp không đổi.</p>
      )}
      <label>Lý do huỷ *<input value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="Giao nhầm khách, khách trả hàng…" /></label>
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button className="nut-nguy" onClick={huy} disabled={ban || daChuyen}>{ban ? 'Đang huỷ…' : 'Huỷ hoá đơn'}</button>
        <button className="nut-vien" onClick={() => dong('')} disabled={ban}>Thôi</button>
      </div>
    </div>
  )
}
