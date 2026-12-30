// Nhập danh sách khách từ file Excel (19/12/2026). Đọc file ngay trên máy,
// xem trước (mới / trùng trong file / đã có trong app), rồi tạo từng khách
// bằng đúng đường "Thêm khách" (taoKhach → tự cấp mã KH). Khách đã có và dòng
// trùng trong file KHÔNG nhập — không ghi đè gì.
import { useMemo, useState } from 'react'
import { docXlsx, type SheetDoc } from '../lib/docExcel'
import { chuanBiNhap, doanCot, duLieuKhach, TEN_COT_KHACH, timDauBang, type CotKhach } from '../lib/nhapKhach'
import { taoKhach, type BanGhi } from '../screens/DanhMuc'

const TEN_TT = { moi: 'Mới', trungFile: 'Trùng trong file', daCo: 'Đã có trong app' }

export default function NhapKhachExcel({ tatCa, uid, xong, huy }: {
  tatCa: BanGhi[]; uid: string; xong: (tin: string) => void; huy: () => void
}) {
  const [sheets, setSheets] = useState<SheetDoc[] | null>(null)
  const [tenFile, setTenFile] = useState('')
  const [chonSheet, setChonSheet] = useState(0)
  const [cot, setCot] = useState<Partial<Record<CotKhach, number>>>({})
  const [diaChi, setDiaChi] = useState('Chưa cập nhật')
  const [nhom, setNhom] = useState('Đại lý')
  const [loi, setLoi] = useState<string | null>(null)
  const [dangNhap, setDangNhap] = useState<{ xong: number; tong: number } | null>(null)

  const sh = sheets?.[chonSheet]
  const dauBang = sh ? timDauBang(sh.dong) : -1
  const tieuDe = sh && dauBang >= 0 ? sh.dong[dauBang] : []
  const ds = useMemo(() => (sh && dauBang >= 0 ? chuanBiNhap(sh.dong, dauBang, cot, tatCa, { diaChi: diaChi.trim() || 'Chưa cập nhật', nhom: nhom.trim() }) : []),
    [sh, dauBang, cot, tatCa, diaChi, nhom])
  const [boGiong, setBoGiong] = useState(true)
  const soGiong = ds.filter((d) => d.giongVoi).length
  const moi = ds.filter((d) => d.tt === 'moi' && !(boGiong && d.giongVoi))

  function chonSh(i: number, all = sheets) {
    setChonSheet(i)
    const s = all?.[i]; const dau = s ? timDauBang(s.dong) : -1
    setCot(s && dau >= 0 ? doanCot(s.dong[dau]) : {})
  }

  async function docFile(f: File | undefined) {
    setLoi(null); setSheets(null)
    if (!f) return
    try {
      const all = docXlsx(new Uint8Array(await f.arrayBuffer()))
      if (!all.length) throw new Error('trống')
      setSheets(all); setTenFile(f.name)
      // Ưu tiên sheet có tên "khách" / "đại lý", rồi sheet đầu có cột "Tên".
      const boDau = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
      let i = all.findIndex((s) => /khach|dai ly/.test(boDau(s.ten)) && timDauBang(s.dong) >= 0)
      if (i < 0) i = Math.max(0, all.findIndex((s) => timDauBang(s.dong) >= 0))
      chonSh(i, all)
    } catch {
      setLoi('Không đọc được file. Chỉ nhận file Excel .xlsx (Excel → Lưu thành → .xlsx).')
    }
  }

  async function nhap() {
    if (!moi.length) return
    if (!confirm(`Tạo ${moi.length} khách mới? Khách đã có và dòng trùng sẽ bỏ qua.`)) return
    setLoi(null)
    const daCo = [...tatCa]
    let n = 0
    setDangNhap({ xong: 0, tong: moi.length })
    try {
      for (const d of moi) {
        const du = duLieuKhach(d)
        const { ma } = await taoKhach(du, daCo, uid)
        daCo.push({ ...du, MaKH: ma })
        n++; setDangNhap({ xong: n, tong: moi.length })
      }
      xong(`Đã nhập ${n} khách từ ${tenFile}.`)
    } catch (e) {
      setLoi(`Dừng ở dòng ${moi[n]?.dong} (${moi[n]?.Ten}) sau khi nhập ${n} khách: ${(e as Error).message}. Chọn lại file để nhập tiếp — khách đã nhập sẽ tự bỏ qua.`)
    } finally {
      setDangNhap(null)
    }
  }

  const soCot = Math.max(0, ...(sh?.dong.slice(0, Math.max(dauBang + 1, 1)).map((h) => h.length) ?? [0]))
  const tenCotX = (i: number) => `${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}${tieuDe[i] != null ? ' · ' + String(tieuDe[i]).trim() : ''}`

  return (
    <div className="nhap-kh">
      <p className="ghi-chu">Chọn file Excel (.xlsx) có cột <b>Tên</b>. Các cột SĐT, Địa chỉ, Nhóm, Khu vực, Mã KH nếu có sẽ tự nhận. File chỉ đọc trên máy này.</p>
      <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => docFile(e.target.files?.[0])} disabled={!!dangNhap} />
      {sheets && (
        <>
          <div className="nhap-kh-luoi">
            <label>Sheet
              <select value={chonSheet} onChange={(e) => chonSh(Number(e.target.value))}>
                {sheets.map((s, i) => <option key={i} value={i}>{s.ten}</option>)}
              </select>
            </label>
            {dauBang < 0 ? <p className="loi">Sheet này không có dòng tiêu đề có chữ "Tên".</p> : (Object.keys(TEN_COT_KHACH) as CotKhach[]).map((k) => (
              <label key={k}>{TEN_COT_KHACH[k]}
                <select value={cot[k] ?? ''} onChange={(e) => setCot({ ...cot, [k]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">— không có —</option>
                  {Array.from({ length: soCot }, (_, i) => <option key={i} value={i}>{tenCotX(i)}</option>)}
                </select>
              </label>
            ))}
            <label>Địa chỉ khi ô trống
              <input value={diaChi} maxLength={300} onChange={(e) => setDiaChi(e.target.value)} />
            </label>
            <label>Nhóm khi ô trống
              <input value={nhom} maxLength={80} onChange={(e) => setNhom(e.target.value)} placeholder="Đại lý, quán ăn…" />
            </label>
          </div>
          {dauBang >= 0 && (
            <>
              <p><b>{ds.length}</b> dòng · <b className="chu-tot">{moi.length} mới</b> · {ds.filter((d) => d.tt === 'trungFile').length} trùng trong file · {ds.filter((d) => d.tt === 'daCo').length} đã có trong app</p>
              {soGiong > 0 && <label className="o-tick"><input type="checkbox" checked={boGiong} disabled={!!dangNhap} onChange={(e) => setBoGiong(e.target.checked)} /><span>Bỏ qua {soGiong} dòng tên gần giống khách đã có. Bỏ tích nếu chắc là khách khác.</span></label>}
              <div className="nhap-kh-bang">
                <table>
                  <thead><tr><th>Dòng</th><th>Tên</th><th>SĐT</th><th>Địa chỉ</th><th>Nhóm</th><th>Kết quả</th></tr></thead>
                  <tbody>
                    {ds.map((d) => (
                      <tr key={d.dong} className={d.tt === 'moi' && !(boGiong && d.giongVoi) ? '' : 'nhap-kh-bo'}>
                        <td>{d.dong}</td><td>{d.Ten}</td><td>{d.SoDienThoai ?? ''}</td><td>{d.DiaChi}</td><td>{d.Nhom ?? ''}</td>
                        <td>{d.giongVoi ? `⚠ Gần giống ${d.giongVoi}` : TEN_TT[d.tt]}{d.trungVoi ? ` (${d.trungVoi})` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
      {loi && <p className="loi" role="alert">{loi}</p>}
      <div className="hang-nut">
        <button onClick={nhap} disabled={!moi.length || !!dangNhap}>
          {dangNhap ? `Đang nhập ${dangNhap.xong}/${dangNhap.tong}…` : `Nhập ${moi.length} khách mới`}
        </button>
        <button className="nut-vien" onClick={huy} disabled={!!dangNhap}>Đóng</button>
      </div>
    </div>
  )
}
