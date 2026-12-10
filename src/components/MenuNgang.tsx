// MENU NGANG (09/12/2026 — Vicky: "chỉnh lại như vầy", kiểu web bán hàng):
// một thanh xanh, mỗi nhóm mở menu thả xuống 1–2 cột. Thay dải tab + lưới
// Quản trị. Mỗi mục mở một màn đã có (man + mục con `con`); màn có dải nút mục
// con (Kho, Kế toán, Báo cáo) thì ẩn dải đó — menu đã chọn đúng mục.
// q: quyền cần (một trong các mã; 'admin' = chỉ Admin). Nhóm không còn mục nào
// thì ẩn. Tài xế / phụ xe: không có menu — chỉ "Chuyến của tôi".
import { useEffect, useState } from 'react'

export type MucMenu = { ten: string; mo: string; man: string; con?: string; q: string[] }
export type NhomMenu = { ten: string; cot: { ten: string; muc: MucMenu[] }[] }

export const NHOM_MENU: NhomMenu[] = [
  { ten: 'Hàng hóa', cot: [
    { ten: 'Hàng hóa', muc: [
      { ten: 'Danh sách hàng hóa', mo: 'Giá bán, giá vốn, tồn, khách đặt, dự kiến hết', man: 'hanghoa', q: ['kho', 'sanpham', 'baocao'] },
      { ten: 'Thiết lập giá & sản phẩm', mo: 'Thêm sản phẩm, sửa giá bán, ngưng bán', man: 'sanpham', q: ['sanpham'] },
    ] },
    { ten: 'Kho hàng', muc: [
      { ten: 'Tồn kho & kiểm kho', mo: 'Trong kho, trên xe; đặt tồn sau kiểm kho', man: 'kho', con: 'ton', q: ['kho'] },
      { ten: 'Xuất hủy', mo: 'Hàng vỡ, hỏng, hết hạn; vỏ hỏng', man: 'kho', con: 'huy', q: ['kho'] },
      { ten: 'Nhập – xuất – tồn & vỏ', mo: 'Theo kỳ, cân vỏ, hao hụt chuyến', man: 'baocao', con: 'kho', q: ['baocao'] },
    ] },
  ] },
  { ten: 'Mua hàng', cot: [
    { ten: 'Mua hàng', muc: [
      { ten: 'Nhập hàng', mo: 'Phiếu nhập NCC, trả vỏ, sửa / hủy phiếu', man: 'kho', con: 'nhap', q: ['kho'] },
      { ten: 'Nhà cung cấp', mo: 'Nơi nhập hàng, đổi vỏ', man: 'ncc', q: ['ncc'] },
    ] },
    { ten: 'Công nợ', muc: [
      { ten: 'Công nợ NCC', mo: 'Nợ tiền, nợ vỏ; trả NCC, quy vỏ ra tiền', man: 'ketoan', con: 'noncc', q: ['ketoan', 'trancc'] },
    ] },
  ] },
  { ten: 'Đơn hàng', cot: [
    { ten: 'Đơn hàng', muc: [
      { ten: 'Đặt hàng', mo: 'Lên đơn, sửa, hủy đơn', man: 'donhang', q: ['donhang'] },
      { ten: 'Hóa đơn', mo: 'Phiếu giao, đối chiếu đơn, xuất Excel', man: 'baocao', con: 'hd', q: ['baocao'] },
      { ten: 'Kênh bán', mo: 'Danh sách kênh bắt buộc chọn khi lên đơn', man: 'kenhban', q: ['admin'] },
      { ten: 'Soát giảm giá', mo: 'Tài xế giảm giá, giao thiếu', man: 'ketoan', con: 'soat', q: ['ketoan'] },
    ] },
    { ten: 'Giao hàng', muc: [
      { ten: 'Điều phối', mo: 'Lập chuyến, gán đơn vào xe', man: 'dieuphoi', q: ['dieuphoi'] },
      { ten: 'Xuất kho & chốt chuyến', mo: 'Xuất lên xe, đếm hàng về', man: 'kho', con: 'xuat', q: ['xuatkho'] },
      { ten: 'Xe', mo: 'Biển số, sức chở', man: 'xe', q: ['xe'] },
    ] },
  ] },
  { ten: 'Khách hàng', cot: [
    { ten: 'Khách hàng', muc: [
      { ten: 'Danh sách khách hàng', mo: 'Tên, SĐT, địa chỉ giao, ghi chú', man: 'khach', q: ['khach'] },
      { ten: 'Báo cáo khách', mo: 'Khách lâu không mua, khách đang nợ', man: 'baocao', con: 'khach', q: ['baocao'] },
    ] },
    { ten: 'Công nợ', muc: [
      { ten: 'Công nợ khách', mo: 'Nợ tiền, nợ vỏ, thu nợ, nhập đầu kỳ', man: 'ketoan', con: 'no', q: ['ketoan', 'thuno', 'dauky'] },
      { ten: 'Tất toán vỏ', mo: 'Khách nghỉ: thu vỏ, đền hoặc xoá nợ vỏ', man: 'ketoan', con: 'ttvo', q: ['tattoanvo'] },
    ] },
  ] },
  { ten: 'Nhân viên', cot: [
    { ten: 'Nhân viên', muc: [
      { ten: 'Danh sách nhân viên', mo: 'Tài khoản, vai trò, mật khẩu', man: 'nhanvien', q: ['admin'] },
      { ten: 'Phân quyền', mo: 'Mỗi vai trò, mỗi người được làm gì', man: 'phanquyen', q: ['admin'] },
      { ten: 'Nhật ký thay đổi', mo: 'Ai sửa, hủy, xoá gì — lúc nào', man: 'nhatky', q: ['admin'] },
    ] },
  ] },
  { ten: 'Sổ quỹ', cot: [
    { ten: 'Sổ quỹ', muc: [
      { ten: 'Sổ quỹ', mo: 'Thu chi tiền mặt, chuyển khoản; kiểm quỹ', man: 'ketoan', con: 'soquy', q: ['ketoan', 'kiemquy'] },
      { ten: 'Chi phí', mo: 'Xăng, sửa xe, lương, khác', man: 'ketoan', con: 'cp', q: ['ketoan', 'chiphi'] },
      { ten: 'Danh mục chi phí', mo: 'Thêm, đổi tên, ngưng nhóm chi phí', man: 'ketoan', con: 'dmcp', q: ['ketoan', 'dmcp'] },
    ] },
    { ten: 'Thu tiền', muc: [
      { ten: 'Nhận tiền tài xế', mo: 'Tài xế nộp tiền mặt cuối chuyến', man: 'ketoan', con: 'tien', q: ['nhantien'] },
      { ten: 'Chuyển khoản', mo: 'Xác nhận khách đã chuyển', man: 'ketoan', con: 'ck', q: ['thuno'] },
      { ten: 'Tài khoản nhận tiền', mo: 'Ngân hàng hiện trên mã QR', man: 'ketoan', con: 'tk', q: ['admin'] },
    ] },
  ] },
  { ten: 'Báo cáo', cot: [
    { ten: 'Báo cáo', muc: [
      { ten: 'Doanh thu', mo: 'Theo ngày, xe, khách, sản phẩm', man: 'baocao', con: 'dt', q: ['baocao'] },
      { ten: 'Khách hàng', mo: 'Khách lâu không mua, khách đang nợ', man: 'baocao', con: 'khach', q: ['baocao'] },
      { ten: 'Tồn kho & vỏ', mo: 'Nhập – xuất – tồn, cân vỏ, hao hụt', man: 'baocao', con: 'kho', q: ['baocao'] },
    ] },
  ] },
]
export const MOI_MUC = NHOM_MENU.flatMap((n) => n.cot.flatMap((c) => c.muc))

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
                    <button key={m.ten} role="menuitem" className={'mn-muc' + (dang?.ten === m.ten ? ' sang' : '')} onClick={() => { setMoNhom(null); mo(m) }}>
                      <span>{m.ten}</span><small>{m.mo}</small>
                    </button>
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

/** Bảng menu toàn bộ (điện thoại) — trượt lên từ đáy, trên thanh tab. */
export function BangMenu({ nhom, dang, mo, dong }: { nhom: NhomMenu[]; dang: MucMenu | null; mo: (m: MucMenu) => void; dong: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && dong()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [dong])
  return (
    <div className="bm-nen" onClick={dong}>
      <div className="bm" role="dialog" aria-label="Menu chức năng" onClick={(e) => e.stopPropagation()}>
        {nhom.map((n) => (
          <section key={n.ten} className="bm-nhom">
            <h2>{n.ten}</h2>
            {n.cot.flatMap((c) => c.muc).map((m) => (
              <button key={m.ten} className={'mn-muc' + (dang?.ten === m.ten ? ' sang' : '')} onClick={() => { dong(); mo(m) }}>
                <span>{m.ten}</span><small>{m.mo}</small>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
