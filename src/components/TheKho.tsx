// Lịch sử nhập xuất của MỘT mặt hàng (22/12/2026, Vicky). Cách tính: src/lib/theKho.ts.
// Đọc theo giờ máy chủ ghi chứng từ, không theo ngày trên phiếu: phiếu ghi lùi ngày vẫn hiện
// đúng lúc nó làm đổi số tồn.
import { useEffect, useMemo, useState } from 'react'
import { Timestamp, collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { useQuyen } from '../lib/quyen'
import { dinhDangSo } from '../lib/so'
import { ngayVN } from '../lib/donHang'
import { taiXlsx } from '../lib/xuatExcel'
import { lapTheKho, type NguonThe, type PDieuChinh, type PDoiSoat, type PGiao, type PGiaoSua, type PHuy, type PNhap, type PNhapSua, type PTraMuon, type PXuat } from '../lib/theKho'
import type { BangTon } from '../../functions/src/tonTheo'

const so = (n: number) => (n < 0 ? '−' : '') + dinhDangSo(Math.abs(n))
const dau = (n: number) => (n > 0 ? '+' : '') + so(n)
const ms = (x: unknown) => (x as Timestamp | null | undefined)?.toMillis?.() ?? null
const gio = (l: number | null) => (l == null ? 'vừa xong' : new Date(l).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }))
const LOC = { tatca: 'Kho và xe', kho: 'Chỉ trong kho', xe: 'Chỉ trên xe' } as const
type L = { TaoLuc?: unknown; Luc?: unknown }

export default function TheKho({ sp, ten, dvt, kho, xe, bang, dong }: { sp: string; ten: string; dvt: string; kho: number; xe: number; bang: BangTon; dong: () => void }) {
  const { co } = useQuyen()
  const [ngay, setNgay] = useState(7)
  const [loc, setLoc] = useState<keyof typeof LOC>('tatca')
  const tu = useMemo(() => Timestamp.fromDate(new Date(ngayVN(1 - ngay) + 'T00:00:00+07:00')), [ngay])
  const xemSua = ['baocao', 'suahd', 'huyhd'].some(co)
  const tuLuc = <T,>(bo: string, truong = 'TaoLuc') => [() => query(collection(db, bo), where(truong, '>=', tu)), [bo, ngay]] as unknown as [() => ReturnType<typeof query<T & L, T & L>>, unknown[]]

  const nhap = useNghe<PNhap & L>(...tuLuc<PNhap>('PhieuNhap'))
  const nhapSua = useNghe<PNhapSua & L>(...tuLuc<PNhapSua>('PhieuNhapSua', 'Luc'))
  const xuat = useNghe<PXuat & L>(...tuLuc<PXuat>('PhieuXuat'))
  const xuatHuy = useNghe<PXuat & L & { HuyLuc?: unknown }>(...tuLuc<PXuat>('PhieuXuatHuy', 'HuyLuc'))
  const giao = useNghe<PGiao & L & { MaHD?: string }>(...tuLuc<PGiao>('PhieuGiao'))
  const giaoSua = useNghe<PGiaoSua & L>(() => query(collection(db, xemSua ? 'PhieuGiaoSua' : 'PhieuXuatHuy'), where(xemSua ? 'Luc' : 'HuyLuc', '>=', tu)), [xemSua, ngay])
  const doiSoat = useNghe<PDoiSoat & L>(...tuLuc<PDoiSoat>('DoiSoatChuyen', 'Luc'))
  const dieuChinh = useNghe<PDieuChinh & L>(...tuLuc<PDieuChinh>('DieuChinhTon', 'Luc'))
  const huy = useNghe<PHuy & L>(...tuLuc<PHuy>('PhieuHuy'))
  const traMuon = useNghe<PTraMuon & L & { Huy?: boolean; HuyLuc?: unknown }>(...tuLuc<PTraMuon>('PhieuTraMuon'))
  const traMuonHuy = useNghe<PTraMuon & L & { HuyLuc?: unknown }>(...tuLuc<PTraMuon>('PhieuTraMuon', 'HuyLuc'))
  const cac = [traMuon, traMuonHuy, nhap, nhapSua, xuat, xuatHuy, giao, giaoSua, doiSoat, dieuChinh, huy]
  const loi = cac.find((c) => c.loi)?.loi
  const xong = cac.every((c) => c.ds)

  const the = useMemo(() => {
    if (!xong) return null
    const n: NguonThe = {
      nhap: nhap.ds!.map((p) => ({ ...p, luc: ms(p.TaoLuc) })),
      nhapSua: nhapSua.ds!.map((p) => ({ ...p, luc: ms(p.Luc), lucTao: ms((p.Truoc as L).TaoLuc) ?? 0 })),
      xuat: [...xuat.ds!.map((p) => ({ ...p, luc: ms(p.TaoLuc) })), ...xuatHuy.ds!.map((p) => ({ ...p, luc: ms(p.TaoLuc), lucHuy: ms(p.HuyLuc) }))],
      giao: giao.ds!.map((p) => ({ ...p, luc: ms(p.TaoLuc), ma: p.MaHD })),
      giaoSua: xemSua ? giaoSua.ds!.map((p) => ({ ...p, luc: ms(p.Luc), lucTao: ms((p.Truoc as L).TaoLuc) ?? 0 })) : [],
      doiSoat: doiSoat.ds!.map((p) => ({ ...p, luc: ms(p.Luc) })),
      dieuChinh: dieuChinh.ds!.map((p) => ({ ...p, luc: ms(p.Luc) })),
      huy: huy.ds!.map((p) => ({ ...p, luc: ms(p.TaoLuc) })),
      traMuon: [...traMuon.ds!.filter((p) => !p.Huy), ...traMuonHuy.ds!].map((p) => ({ ...p, luc: ms(p.TaoLuc), ...('HuyLuc' in p ? { lucHuy: ms(p.HuyLuc) } : {}) })),
    }
    return lapTheKho(sp, bang, { kho, xe }, n, tu.toMillis())
  }, [xong, ...cac.map((c) => c.ds), sp, bang, kho, xe, xemSua, tu]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [dong])

  const hien = (the?.dong ?? []).filter((d) => loc === 'tatca' || d[loc] !== 0 || (loc === 'kho' && d.datLa !== undefined))
  const tong = (k: 'kho' | 'xe', f: 1 | -1) => (the?.dong ?? []).reduce((n, d) => n + (d[k] * f > 0 ? d[k] * f : 0), 0)
  const soCanh = (the?.dong ?? []).filter((d) => d.canh).length
  const tuChu = tu.toDate().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })

  return (
    <div className="hop-nen" onMouseDown={(e) => e.target === e.currentTarget && dong()}>
      <div className="hop the-kho" role="dialog" aria-modal="true" aria-label={`Lịch sử nhập xuất ${ten}`}>
        <div className="hop-dau"><h2>Lịch sử nhập xuất · {ten}{dvt && ` (${dvt})`}</h2><button type="button" className="hop-dong" aria-label="Đóng" onClick={dong}>✕</button></div>
        <div className="tkh-loc">
          <label>Thời gian
            <select value={ngay} onChange={(e) => setNgay(Number(e.target.value))}>
              <option value={1}>Hôm nay</option><option value={2}>Từ hôm qua</option><option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option>
            </select>
          </label>
          <label>Xem
            <select value={loc} onChange={(e) => setLoc(e.target.value as keyof typeof LOC)}>{Object.entries(LOC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <button type="button" className="nut-vien" disabled={!hien.length} onClick={() => taiXlsx(`Lich su ${ten} ${ngayVN()}`, 'Lịch sử', ['Lúc', 'Việc', 'Chi tiết', 'Người làm', 'Kho +/−', 'Kho còn', 'Xe +/−', 'Trên xe còn', 'Lưu ý'],
            hien.map((d) => [gio(d.luc), d.viec, d.chiTiet, d.nguoi, d.kho, d.conKho, d.xe, d.conXe, d.canh ?? '']))}>⤓ Xuất Excel</button>
        </div>
        {loi ? <p className="loi">{loi}</p> : !the ? <p className="dang-tai">Đang tải…</p> : <>
          <table className="bang-bc tkh-tom">
            <thead><tr><th></th><th className="so">Đầu {tuChu}</th><th className="so">Vào</th><th className="so">Ra</th><th className="so">Hiện có</th></tr></thead>
            <tbody>
              <tr><td>Kho</td><td className="so">{so(the.dauKho)}</td><td className="so">{dau(tong('kho', 1))}</td><td className="so">{so(-tong('kho', -1))}</td><td className="so"><b>{so(kho)}</b></td></tr>
              <tr><td>Xe</td><td className="so">{so(the.dauXe)}</td><td className="so">{dau(tong('xe', 1))}</td><td className="so">{so(-tong('xe', -1))}</td><td className="so"><b>{so(xe)}</b></td></tr>
            </tbody>
          </table>
          {soCanh > 0 && <p className="canh-bao">Có {soCanh} dòng nên xem lại, tô vàng bên dưới.</p>}
          {!xemSua && <p className="ghi-chu">Tài khoản này không xem được các lần sửa / huỷ hoá đơn, nên số còn lại ở các dòng cũ có thể chưa đúng.</p>}
          <table className="bang-bc tkh-bang">
            <thead><tr><th>Việc (mới nhất ở trên)</th><th className="so">Kho</th><th className="so">Trên xe</th></tr></thead>
            <tbody>
              {!hien.length && <tr><td colSpan={3} className="ghi-chu">Không có lần nhập xuất nào trong thời gian này.</td></tr>}
              {hien.map((d, i) => (
                <tr key={i} className={d.canh ? 'tkh-canh' : ''}>
                  <td><small>{gio(d.luc)}{d.nguoi && ` · ${d.nguoi}`}</small><b>{d.viec}</b>{d.chiTiet && <span>{d.chiTiet}</span>}{d.canh && <em>⚠ {d.canh}</em>}</td>
                  {(['kho', 'xe'] as const).map((k) => (
                    <td key={k} className="so">{d[k] !== 0 && <b className={d[k] < 0 ? 'chu-loi' : 'chu-tot'}>{dau(d[k])}</b>}<small>còn {so(k === 'kho' ? d.conKho : d.conXe)}</small></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>}
      </div>
    </div>
  )
}
