// Hoá đơn / đơn đặt dạng CHỮ để chép rồi dán vào Zalo, tin nhắn (31/12/2026, Vicky). Hàm thuần.
import { dinhDangSo } from './so'
import { diemGiaoCua, hienNgay, tongTien, type DonHang } from './donHang'
import { soSanh, thanhToanHD, type HoaDon } from './hoaDon'

const tien = (n: number) => `${n < 0 ? '-' : ''}${dinhDangSo(Math.abs(n)) || '0'}đ`
const dongHang = (d: { Ten: string; DonVi: string; SoLuong: number; DonGia: number }) =>
  `- ${d.Ten}: ${d.SoLuong} ${d.DonVi.toLowerCase()} x ${dinhDangSo(d.DonGia) || '0'} = ${tien(d.SoLuong * d.DonGia)}`

export function chuHoaDon(h: HoaDon, ma: string): string {
  const s = soSanh(h), tt = thanhToanHD(h, s.tienHang)
  const vo = (h.Vo ?? []).map((v) => [v.VoThu && `thu ${v.VoThu}`, v.NoVo && `nợ ${v.NoVo}`, v.CocVo && `cọc ${v.CocVo}`, v.TraNoVo && `trả dư ${v.TraNoVo}`].filter(Boolean).join(', ')).filter(Boolean).join('; ')
  return [
    'ĐẠI PHÚC KHANG', `Hoá đơn ${ma}, ngày ${hienNgay(h.Ngay)}`, `Khách: ${h.TenKhach}`, h.DiaChi && `Địa chỉ: ${h.DiaChi}`,
    ...s.dong.filter((d) => d.SoLuong > 0).map(dongHang),
    vo && `Vỏ: ${vo}`,
    (h.TienCoc ?? 0) !== 0 && `${h.TienCoc! > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ'}: ${tien(h.TienCoc!)}`,
    `Khách cần trả: ${tien(tt.canTra)}`,
    h.TT.TienMat !== 0 && `Tiền mặt: ${tien(h.TT.TienMat)}`, h.TT.ChuyenKhoan !== 0 && `Chuyển khoản: ${tien(h.TT.ChuyenKhoan)}`,
    tt.ghiNo !== 0 && `Còn nợ: ${tien(tt.ghiNo)}`,
  ].filter(Boolean).join('\n')
}

export function chuDonHang(d: Pick<DonHang, 'TenKhach' | 'DiaChi' | 'NgayGiao' | 'Dong'> & Partial<DonHang>): string {
  const diem = diemGiaoCua(d as DonHang)
  return [
    'ĐẠI PHÚC KHANG', `Đơn đặt hàng${d.MaDon ? ` ${d.MaDon}` : ''}, giao ngày ${hienNgay(d.NgayGiao)}`, `Khách: ${d.TenKhach}`,
    d.SoDienThoai && `SĐT: ${d.SoDienThoai}`, d.DiaChi && `Địa chỉ: ${d.DiaChi}`,
    ...d.Dong.map(dongHang),
    `Khách cần trả: ${tien(tongTien(d.Dong))}`,
    ...diem.map((x, i) => `Giao hộ ${i + 1}: ${[x.Ten, x.SoDienThoai, x.DiaChi, x.Hang].filter(Boolean).join(', ')}`),
    d.GhiChu && `Ghi chú: ${d.GhiChu}`,
  ].filter(Boolean).join('\n')
}

/** Chép chữ. Máy / trình duyệt không cho đường mới thì dùng cách cũ. */
export async function chepChu(chu: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(chu); return true } catch { /* thử cách cũ */ }
  const o = document.createElement('textarea')
  o.value = chu; o.readOnly = true; o.style.cssText = 'position:fixed;top:0;opacity:0'
  document.body.appendChild(o); o.select(); o.setSelectionRange(0, chu.length)
  try { return document.execCommand('copy') } catch { return false } finally { o.remove() }
}
