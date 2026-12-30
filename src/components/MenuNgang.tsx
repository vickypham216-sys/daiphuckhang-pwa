// MENU NGANG (09/12/2026 — Vicky: "chỉnh lại như vầy", kiểu web bán hàng):
// một thanh xanh, mỗi nhóm mở menu thả xuống 1–2 cột. Thay dải tab + lưới
// Quản trị. Mỗi mục mở một màn đã có (man + mục con `con`); màn có dải nút mục
// con (Kho, Kế toán, Báo cáo) thì ẩn dải đó — menu đã chọn đúng mục.
// q: quyền cần (một trong các mã; 'admin' = chỉ Admin). Nhóm không còn mục nào
// thì ẩn. Tài xế / phụ xe: không có menu — chỉ "Chuyến của tôi".
import { useEffect, useState } from 'react'
import { Icon } from './BieuTuong'

export type MucMenu = { ten: string; mo: string; man: string; con?: string; q: string[]; icon?: string }
export type NhomMenu = { ten: string; cot: { ten: string; muc: MucMenu[] }[] }

export const NHOM_MENU: NhomMenu[] = [
  { ten: 'Hàng hóa', cot: [
    { ten: 'Hàng hóa', muc: [
      { ten: 'Danh sách hàng hóa', mo: 'Giá bán, giá vốn, tồn, khách đặt, dự kiến hết', man: 'hanghoa', icon: 'sanpham', q: ['kho', 'sanpham', 'baocao'] },
      { ten: 'Thiết lập giá & sản phẩm', mo: 'Thêm sản phẩm, sửa giá bán, ngưng bán', man: 'sanpham', icon: 'giamgia', q: ['sanpham', 'suagia'] },
    ] },
    { ten: 'Kho hàng', muc: [
      { ten: 'Tồn kho & kiểm kho', mo: 'Trong kho, trên xe; đặt tồn sau kiểm kho', man: 'kho', con: 'ton', icon: 'kho', q: ['kho'] },
      { ten: 'Lịch sử kiểm / chỉnh tồn', mo: 'Phiếu kiểm kho, ai chỉnh tồn gì, lúc nào', man: 'kho', con: 'lichsu', icon: 'nhatky', q: ['kho'] },
      { ten: 'Xuất hủy', mo: 'Hàng vỡ, hỏng, hết hạn; vỏ hỏng', man: 'kho', con: 'huy', icon: 'thungrac', q: ['kho'] },
      { ten: 'Nhập – xuất – tồn & vỏ', mo: 'Theo kỳ, cân vỏ, hao hụt chuyến', man: 'baocao', con: 'kho', icon: 'baocao', q: ['baocao'] },
    ] },
  ] },
  { ten: 'Mua hàng', cot: [
    { ten: 'Mua hàng', muc: [
      { ten: 'Nhập hàng', mo: 'Phiếu nhập NCC, trả vỏ, sửa / hủy phiếu', man: 'kho', con: 'nhap', icon: 'nhaphang', q: ['kho'] },
      { ten: 'Nhà cung cấp', mo: 'Nơi nhập hàng, đổi vỏ', man: 'ncc', icon: 'ncc', q: ['ncc'] },
    ] },
    { ten: 'Công nợ', muc: [
      { ten: 'Công nợ NCC', mo: 'Nợ tiền, nợ vỏ; trả NCC, quy vỏ ra tiền', man: 'ketoan', con: 'noncc', icon: 'congno', q: ['ketoan', 'trancc'] },
    ] },
  ] },
  { ten: 'Đơn hàng', cot: [
    { ten: 'Đơn hàng', muc: [
      { ten: 'Đặt hàng', mo: 'Lên đơn, sửa, hủy đơn', man: 'donhang', icon: 'donhang', q: ['donhang', 'suadon', 'huydon'] },
      { ten: 'Hóa đơn', mo: 'Phiếu giao, bán tại kho, số VAT, xuất Excel', man: 'baocao', con: 'hd', icon: 'hoadon', q: ['ketoan', 'xuatkho'] },
      { ten: 'Bán tại kho', mo: 'Khách tới kho mua: ra hóa đơn trực tiếp', man: 'baocao', con: 'bankho', icon: 'donhang', q: ['xuatkho'] },
      { ten: 'Soát đổi giá', mo: 'Tài xế giảm / tăng giá, giao thiếu', man: 'ketoan', con: 'soat', icon: 'soat', q: ['ketoan'] },
    ] },
    { ten: 'Giao hàng', muc: [
      { ten: 'Điều phối', mo: 'Lập chuyến, gán đơn vào xe', man: 'dieuphoi', icon: 'dieuphoi', q: ['dieuphoi'] },
      { ten: 'Xuất kho & chốt chuyến', mo: 'Xuất lên xe, đếm hàng về', man: 'kho', con: 'xuat', icon: 'xuatkho', q: ['xuatkho'] },
      { ten: 'Xe', mo: 'Biển số, sức chở', man: 'xe', icon: 'banhlai', q: ['xe'] },
    ] },
  ] },
  { ten: 'Khách hàng', cot: [
    { ten: 'Khách hàng', muc: [
      { ten: 'Danh sách khách hàng', mo: 'Tên, SĐT, địa chỉ giao, ghi chú', man: 'khach', icon: 'khach', q: ['khach', 'suakhach', 'ngungkhach'] },
      { ten: 'Khách lâu không mua / đang nợ', mo: 'Báo cáo khách: cần gọi lại, cần thu nợ', man: 'baocao', con: 'khach', icon: 'khachbc', q: ['baocao'] },
    ] },
    { ten: 'Công nợ', muc: [
      { ten: 'Công nợ khách', mo: 'Nợ tiền, nợ vỏ, thu nợ, nhập đầu kỳ', man: 'ketoan', con: 'no', icon: 'congno', q: ['ketoan', 'thuno', 'dauky'] },
      { ten: 'Tất toán vỏ', mo: 'Khách nghỉ: thu vỏ, đền hoặc xoá nợ vỏ', man: 'ketoan', con: 'ttvo', icon: 'hopvo', q: ['tattoanvo'] },
    ] },
  ] },
  { ten: 'Nhân viên', cot: [
    { ten: 'Nhân viên', muc: [
      { ten: 'Danh sách nhân viên', mo: 'Tài khoản, vai trò, mật khẩu', man: 'nhanvien', icon: 'nhanvien', q: ['admin'] },
      { ten: 'Phân quyền', mo: 'Mỗi vai trò, mỗi người được làm gì', man: 'phanquyen', icon: 'khoa', q: ['admin'] },
      { ten: 'Nhật ký thay đổi', mo: 'Ai sửa, hủy, xoá gì — lúc nào', man: 'nhatky', icon: 'nhatky', q: ['admin'] },
    ] },
  ] },
  { ten: 'Sổ quỹ', cot: [
    { ten: 'Sổ quỹ', muc: [
      { ten: 'Sổ quỹ', mo: 'Thu chi tiền mặt, chuyển khoản; kiểm quỹ', man: 'ketoan', con: 'soquy', icon: 'soquy', q: ['ketoan', 'kiemquy'] },
      { ten: 'Chi phí', mo: 'Xăng, sửa xe, lương, khác', man: 'ketoan', con: 'cp', icon: 'chiphi', q: ['ketoan', 'chiphi'] },
      { ten: 'Danh mục chi phí', mo: 'Thêm, đổi tên, ngưng nhóm chi phí', man: 'ketoan', con: 'dmcp', icon: 'danhmuc', q: ['ketoan', 'dmcp'] },
    ] },
    { ten: 'Thu tiền', muc: [
      { ten: 'Nhận tiền tài xế', mo: 'Tài xế nộp tiền mặt cuối chuyến', man: 'ketoan', con: 'tien', icon: 'tienmat', q: ['nhantien'] },
      { ten: 'Chuyển khoản', mo: 'Xác nhận khách đã chuyển', man: 'ketoan', con: 'ck', icon: 'chuyenkhoan', q: ['thuno'] },
      { ten: 'Tài khoản nhận tiền', mo: 'Ngân hàng trên mã QR · giá cọc vỏ', man: 'ketoan', con: 'tk', icon: 'nganhang', q: ['admin'] },
    ] },
  ] },
  { ten: 'Báo cáo', cot: [
    { ten: 'Báo cáo', muc: [
      { ten: 'Doanh thu', mo: 'Theo ngày, xe, khách, sản phẩm', man: 'baocao', con: 'dt', icon: 'doanhthu', q: ['baocao'] },
      { ten: 'Khách lấy theo tháng', mo: 'Mỗi khách lấy bao nhiêu, từng tháng', man: 'baocao', con: 'khachthang', icon: 'khachbc', q: ['baocao'] },
      { ten: 'Khách lâu không mua / đang nợ', mo: 'Báo cáo khách: cần gọi lại, cần thu nợ', man: 'baocao', con: 'khach', icon: 'khachbc', q: ['baocao'] },
      { ten: 'Tồn kho & vỏ', mo: 'Nhập – xuất – tồn, cân vỏ, hao hụt', man: 'baocao', con: 'kho', icon: 'baocao', q: ['baocao'] },
    ] },
  ] },
]
export const MOI_MUC = NHOM_MENU.flatMap((n) => n.cot.flatMap((c) => c.muc))

// 21/12/2026: mỗi mục menu có địa chỉ riêng (#m=Tên mục) → mở được nhiều tab / cửa sổ
// cùng lúc (Ctrl+bấm, chuột giữa, giữ lâu trên điện thoại, hoặc nút "Mở tab mới").
export const duongMuc = (m: MucMenu) => '#m=' + encodeURIComponent(m.ten)
export const mucTuDuong = (hash: string): MucMenu | null => {
  const k = /^#m=(.+)$/.exec(hash)
  if (!k) return null
  try { const ten = decodeURIComponent(k[1]); return MOI_MUC.find((x) => x.ten === ten) ?? null } catch { return null }
}
/** Bấm thường → mở trong tab này; Ctrl/⌘/Shift/chuột giữa → để trình duyệt mở tab mới. */
const bamThuong = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean; button: number }) =>
  !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0
export const moTabMoi = (m: MucMenu) => window.open(location.pathname + location.search + duongMuc(m), '_blank', 'noopener')

/** Lọc menu theo quyền; nhóm / cột rỗng thì bỏ. */
export const locMenu = (duoc: (m: MucMenu) => boolean) =>
  NHOM_MENU.map((n) => ({ ...n, cot: n.cot.map((c) => ({ ...c, muc: c.muc.filter(duoc) })).filter((c) => c.muc.length) })).filter((n) => n.cot.length)

/** Thanh menu ngang: bấm nhóm → menu thả xuống; bấm mục → mở. Esc / bấm ra ngoài → đóng. */
export default function MenuNgang({ nhom, dang, nhomSang, mo, tongQuan }: {
  nhom: NhomMenu[]; dang: MucMenu | null; nhomSang: string | null; mo: (m: MucMenu) => void; tongQuan?: () => void
}) {
  const [moNhom, setMoNhom] = useState<string | null>(null)
  useEffect(() => {
    if (!moNhom) return
    const dong = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest?.('.mn')) setMoNhom(null)
    }
    document.addEventListener('mousedown', dong); document.addEventListener('keydown', dong)
    return () => { document.removeEventListener('mousedown', dong); document.removeEventListener('keydown', dong) }
  }, [moNhom])
  return (
    <nav className="mn" aria-label="Chức năng">
      {tongQuan && <button className={'mn-nhom' + (nhomSang === 'Tổng quan' ? ' sang' : '')} aria-current={nhomSang === 'Tổng quan' ? 'page' : undefined}
        onClick={() => { setMoNhom(null); tongQuan() }}>Tổng quan</button>}
      {nhom.map((n) => (
        <div key={n.ten} className="mn-o">
          <button className={'mn-nhom' + (nhomSang === n.ten ? ' sang' : '') + (moNhom === n.ten ? ' mo' : '')} aria-expanded={moNhom === n.ten} aria-haspopup="menu"
            onClick={() => setMoNhom(moNhom === n.ten ? null : n.ten)}>{n.ten}</button>
          {moNhom === n.ten && (
            <div className={'mn-tha' + (n.cot.length > 1 ? ' hai-cot' : '')} role="menu" aria-label={n.ten}>
              {n.cot.map((c) => (
                <div key={c.ten} className="mn-cot">
                  <div className="mn-cot-ten">{c.ten}</div>
                  {c.muc.map((m) => (
                    <a key={m.ten} role="menuitem" href={duongMuc(m)} className={'mn-muc' + (dang?.ten === m.ten ? ' sang' : '')}
                      onClick={(e) => { setMoNhom(null); if (bamThuong(e)) { e.preventDefault(); mo(m) } }}>
                      <span>{m.ten}</span><small>{m.mo}</small>
                    </a>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  )
}

/**
 * Điện thoại (Vicky 09/12: "điện thoại giữ thanh tab đáy"): các ô tab đáy là
 * lối tắt theo quyền, ô cuối "Menu" mở bảng toàn bộ nhóm (cùng nội dung menu ngang).
 * Thứ tự ưu tiên lối tắt — lấy 3 mục đầu người đó được dùng.
 */
export const UU_TIEN_TAB: { ten: string; nhan: string; icon: string }[] = [
  { ten: 'Đặt hàng', nhan: 'Đơn hàng', icon: 'donhang' },
  { ten: 'Điều phối', nhan: 'Điều phối', icon: 'dieuphoi' },
  { ten: 'Tồn kho & kiểm kho', nhan: 'Kho', icon: 'kho' },
  { ten: 'Xuất kho & chốt chuyến', nhan: 'Xuất kho', icon: 'xuatkho' },
  { ten: 'Sổ quỹ', nhan: 'Sổ quỹ', icon: 'soquy' },
  { ten: 'Nhận tiền tài xế', nhan: 'Nhận tiền', icon: 'tienmat' },
  { ten: 'Doanh thu', nhan: 'Báo cáo', icon: 'baocao' },
  { ten: 'Danh sách khách hàng', nhan: 'Khách hàng', icon: 'khach' },
]

/**
 * Bảng menu toàn bộ (điện thoại) — kiểu KiotViet (Vicky 11/12/2026): mỗi nhóm
 * một thẻ, mục xếp lưới 2 cột có biểu tượng màu theo nhóm; ô tìm chức năng.
 * Mục trùng màn (cùng man + con, vd. "Báo cáo khách") chỉ hiện một lần.
 */
export function BangMenu({ nhom, dang, mo, dong }: { nhom: NhomMenu[]; dang: MucMenu | null; mo: (m: MucMenu) => void; dong: () => void }) {
  const [tim, setTim] = useState('')
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [dong])
  const daCo = new Set<string>()
  const nhomGon = nhom.map((n, i) => ({ ten: n.ten, mau: i % 7, muc: n.cot.flatMap((c) => c.muc).filter((m) => {
    const k = m.man + '/' + (m.con ?? '')
    if (daCo.has(k)) return false
    daCo.add(k); return true
  }) })).filter((n) => n.muc.length)
  const bo = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
  const q = bo(tim.trim())
  const ketQua = q ? nhomGon.flatMap((n) => n.muc.filter((m) => bo(m.ten + ' ' + m.mo + ' ' + n.ten).includes(q)).map((m) => ({ m, mau: n.mau }))) : []
  const o = (m: MucMenu, mau: number, moTa = false) => (
    <a key={m.ten} href={duongMuc(m)} className={'bm-muc' + (dang?.ten === m.ten ? ' sang' : '')} onClick={(e) => { if (bamThuong(e)) { e.preventDefault(); dong(); mo(m) } }} aria-current={dang?.ten === m.ten ? 'page' : undefined}>
      <span className={'bm-icon bm-m' + mau}><Icon ten={m.icon ?? 'danhmuc'} co={20} /></span>
      <span className="bm-chu"><span>{m.ten}</span>{moTa && <small>{m.mo}</small>}</span>
    </a>
  )
  return (
    <div className="bm-nen" onClick={dong}>
      <div className="bm" role="dialog" aria-label="Menu chức năng" onClick={(e) => e.stopPropagation()}>
        <div className="bm-tim">
          <input type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm chức năng…" aria-label="Tìm chức năng" />
          <button className="bm-dong" onClick={dong} aria-label="Đóng menu">✕</button>
        </div>
        {q ? (
          <section className="bm-nhom">
            {ketQua.length ? <div className="bm-ds">{ketQua.map((k) => o(k.m, k.mau, true))}</div> : <p className="ghi-chu">Không có chức năng nào khớp "{tim}".</p>}
          </section>
        ) : nhomGon.map((n) => (
          <section key={n.ten} className="bm-nhom">
            <h2>{n.ten}</h2>
            <div className="bm-luoi">{n.muc.map((m) => o(m, n.mau))}</div>
          </section>
        ))}
      </div>
    </div>
  )
}
