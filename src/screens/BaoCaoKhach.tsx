// Báo cáo khách (Admin, Kế toán) — mẫu Mia Water. Logic: src/lib/baoCaoKhach.ts.
import { useMemo, useState } from 'react'
import { collection, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useNghe } from '../lib/nghe'
import { dinhDangSo } from '../lib/so'
import { hienNgay, ngayVN } from '../lib/donHang'
import { taiXlsx } from '../lib/xuatExcel'
import { CUA_SO, MOC, tinhKhachNgu, tinhKhachNo } from '../lib/baoCaoKhach'

export default function BaoCaoKhach() {
  const [muc, setMuc] = useState<'ngu' | 'no'>('ngu')
  const [moc, setMoc] = useState<number>(30)
  const [homNay] = useState(() => ngayVN())
  const [tu] = useState(() => ngayVN(-CUA_SO))
  const { ds: kh } = useNghe<{ Ten: string; SoDienThoai?: string | null; DiaChi?: string; TrangThai?: string }>(() => collection(db, 'KhachHang'), [])
  const { ds: pg, loi } = useNghe<{ KhachHangId: string | null; Ngay: string; KhongGiao?: boolean; TienHang?: number }>(
    () => query(collection(db, 'PhieuGiao'), where('Ngay', '>=', tu)), [tu])
  const { ds: cn } = useNghe<{ TenKhach?: string; NoVo?: Record<string, number>; NoTien?: number }>(() => collection(db, 'CongNoKhach'), [])

  const ngu = useMemo(() => (kh && pg ? tinhKhachNgu(kh, pg, homNay, moc) : null), [kh, pg, homNay, moc])
  const no = useMemo(() => (cn ? tinhKhachNo(cn) : null), [cn])
  const sdt = new Map((kh ?? []).map((k) => [k.id, k.SoDienThoai ?? null]))

  function xuat() {
    if (muc === 'ngu' && ngu)
      taiXlsx(`Khach lau khong mua ${moc} ngay ${homNay}`, `Nghỉ ≥ ${moc} ngày`, ['Khách', 'SĐT', 'Địa chỉ', 'Giao lần cuối', 'Số ngày nghỉ', 'Số lần 90 ngày', 'Tiền hàng 90 ngày'],
        ngu.map((k) => [k.ten, k.sdt, k.diaChi, k.lanCuoi ?? `chưa mua trong ${CUA_SO} ngày`, k.nghi, k.lan90, k.tien90]))
    if (muc === 'no' && no)
      taiXlsx(`Khach dang no ${homNay}`, 'Khách đang nợ', ['Khách', 'SĐT', 'Nợ vỏ', 'Nợ tiền'], no.map((k) => [k.ten, sdt.get(k.id) ?? null, k.noVo, k.noTien]))
  }

  const ds = muc === 'ngu' ? ngu : no
  return (
    <div className="man man-rong">
      <section className="the the-rong">
        <h2>Báo cáo khách</h2>
        <div className="dai-chip" role="tablist">
          <button role="tab" aria-selected={muc === 'ngu'} className={muc === 'ngu' ? 'chip dang-chon' : 'chip'} onClick={() => setMuc('ngu')}>Lâu không mua</button>
          <button role="tab" aria-selected={muc === 'no'} className={muc === 'no' ? 'chip dang-chon' : 'chip'} onClick={() => setMuc('no')}>Đang nợ vỏ / tiền</button>
        </div>
        {muc === 'ngu' && (
          <>
            <p className="ghi-chu">Khách chưa nhận hàng từ {moc} ngày trở lên. Khách mua nhiều trong 90 ngày qua xếp trước — đáng gọi lại nhất.</p>
            <div className="dai-chip">
              {MOC.map((m) => <button key={m} className={moc === m ? 'chip dang-chon' : 'chip'} onClick={() => setMoc(m)}>≥ {m} ngày</button>)}
            </div>
          </>
        )}
        {muc === 'no' && <p className="ghi-chu">Vỏ khách đang giữ chưa trả (mọi loại bình) và tiền còn nợ. Thu nợ ở Kế toán → Công nợ.</p>}
        <div className="tk-dem">
          <span className="ghi-chu">{ds ? <><b>{ds.length}</b> khách{muc === 'no' && no ? ` · ${dinhDangSo(no.reduce((s, k) => s + k.noVo, 0))} vỏ · ${dinhDangSo(no.reduce((s, k) => s + k.noTien, 0))}đ` : ''}</> : 'Đang tải…'}</span>
          <button className="nut-vien" disabled={!ds || ds.length === 0} onClick={xuat}>⤓ Xuất Excel</button>
        </div>
      </section>
      {loi && <p className="loi">{loi}</p>}

      {muc === 'ngu' && ngu && (
        <section className="the the-rong">
          <table className="bang-ton tk-bang">
            <thead><tr><th>Khách</th><th>Giao lần cuối</th><th>Nghỉ</th><th className="tk-an-hep">90 ngày qua</th></tr></thead>
            <tbody>
              {ngu.length === 0 && <tr><td colSpan={4} className="ghi-chu">Không có khách nào nghỉ từ {moc} ngày.</td></tr>}
              {ngu.map((k) => (
                <tr key={k.id}>
                  <td><strong>{k.ten}</strong>{k.sdt && <small><a href={`tel:${k.sdt}`}>{k.sdt}</a></small>}
                    {k.lan90 > 0 && <small className="ghi-chu tk-chi-hep">90 ngày: {k.lan90} lần · {dinhDangSo(k.tien90)}đ</small>}</td>
                  <td>{k.lanCuoi ? hienNgay(k.lanCuoi) : <span className="ghi-chu">chưa mua {CUA_SO} ngày</span>}</td>
                  <td><strong>{k.nghi === null ? `>${CUA_SO}` : k.nghi}</strong> <small className="ghi-chu">ngày</small></td>
                  <td className="tk-an-hep">{k.lan90 ? `${k.lan90} lần · ${dinhDangSo(k.tien90)}đ` : <span className="ghi-chu">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {muc === 'no' && no && (
        <section className="the the-rong">
          <table className="bang-ton tk-bang">
            <thead><tr><th>Khách</th><th>Nợ vỏ</th><th>Nợ tiền</th></tr></thead>
            <tbody>
              {no.length === 0 && <tr><td colSpan={3} className="ghi-chu">Không khách nào đang nợ.</td></tr>}
              {no.map((k) => (
                <tr key={k.id}>
                  <td><strong>{k.ten}</strong>{sdt.get(k.id) && <small><a href={`tel:${sdt.get(k.id)}`}>{sdt.get(k.id)}</a></small>}</td>
                  <td>{k.noVo ? dinhDangSo(k.noVo) : <span className="ghi-chu">—</span>}</td>
                  <td>{k.noTien ? dinhDangSo(k.noTien) + 'đ' : <span className="ghi-chu">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
