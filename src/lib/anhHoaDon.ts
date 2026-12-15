// Ảnh hoá đơn để gửi khách (Zalo) / lưu máy (15/12/2026). Vẽ bằng canvas —
// không cần thư viện, chạy được trên điện thoại tài xế.
import { dinhDangSo } from './so'
import { hienNgay } from './donHang'
import { soSanh, thanhToanHD, type HoaDon } from './hoaDon'

const TEN_CTY = 'Đại Phúc Khang'

function taiAnh(src: string) {
  return new Promise<HTMLImageElement>((ok, loi) => { const i = new Image(); i.onload = () => ok(i); i.onerror = loi; i.src = src })
}

export async function veAnhHoaDon(h: HoaDon, ma: string, chuKy: string | null): Promise<Blob> {
  const s = soSanh(h)
  const tt = thanhToanHD(h, s.tienHang)
  const W = 720, L = 32, R = W - 32
  const dong = s.dong.filter((d) => d.SoLuong > 0)
  const vo = (h.Vo ?? []).map((v) => [v.VoThu && `thu ${v.VoThu}`, v.NoVo && `nợ ${v.NoVo}`, v.CocVo && `cọc ${v.CocVo}`].filter(Boolean).join(', ')).filter(Boolean).join(' · ')
  const tien: [string, number, boolean?][] = [['Tổng tiền hàng', s.tienHang]]
  if ((h.TienCoc ?? 0) !== 0) tien.push([h.TienCoc! > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ', h.TienCoc!])
  tien.push(['Khách cần trả', tt.canTra, true])
  if (h.TT.TienMat) tien.push(['Tiền mặt', h.TT.TienMat])
  if (h.TT.ChuyenKhoan) tien.push(['Chuyển khoản', h.TT.ChuyenKhoan])
  if (tt.ghiNo) tien.push(['Ghi nợ', tt.ghiNo, true])
  const anhKy = chuKy ? await taiAnh(chuKy).catch(() => null) : null
  const H = 250 + dong.length * 52 + (vo ? 40 : 0) + tien.length * 34 + 60 + (anhKy ? 190 : 60)

  const c = document.createElement('canvas')
  c.width = W * 2; c.height = H * 2
  const x = c.getContext('2d')!
  x.scale(2, 2)
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H)
  const chu = (t: string, a: number, b: number, o: { size?: number; dam?: boolean; mau?: string; can?: CanvasTextAlign } = {}) => {
    x.font = `${o.dam ? '700 ' : ''}${o.size ?? 18}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
    x.fillStyle = o.mau ?? '#111827'; x.textAlign = o.can ?? 'left'; x.fillText(t, a, b)
  }
  const ke = (y: number) => { x.strokeStyle = '#e5e7eb'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke() }
  const cat = (t: string, toiDa: number) => { let u = t; x.font = '18px system-ui, sans-serif'; while (u.length > 3 && x.measureText(u).width > toiDa) u = u.slice(0, -2); return u === t ? t : u + '…' }

  x.fillStyle = '#0070f4'; x.fillRect(0, 0, W, 64)
  chu(TEN_CTY, L, 41, { size: 24, dam: true, mau: '#fff' })
  chu('HOÁ ĐƠN GIAO HÀNG', R, 40, { size: 16, dam: true, mau: '#fff', can: 'right' })
  let y = 100
  chu(ma, L, y, { size: 20, dam: true }); chu(`${hienNgay(h.Ngay)}${h.GioMay ? ' ' + new Date(h.GioMay).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : ''}`, R, y, { can: 'right', mau: '#4b5563' })
  y += 32; chu('Khách: ' + cat(h.TenKhach, R - L - 70), L, y, { dam: true })
  y += 26; if (h.DiaChi) chu(cat(h.DiaChi, R - L), L, y, { size: 16, mau: '#4b5563' })
  y += 26; chu(`Người giao: ${h.TenNguoiTao} · Xe ${h.BienSo}`, L, y, { size: 16, mau: '#4b5563' })
  y += 22; ke(y)
  y += 26; chu('Sản phẩm', L, y, { size: 15, mau: '#6b7280' }); chu('SL', 430, y, { size: 15, mau: '#6b7280', can: 'right' }); chu('Đơn giá', 560, y, { size: 15, mau: '#6b7280', can: 'right' }); chu('Thành tiền', R, y, { size: 15, mau: '#6b7280', can: 'right' })
  for (const d of dong) {
    y += 34; chu(cat(d.Ten, 360), L, y); chu(String(d.SoLuong), 430, y, { can: 'right' }); chu(dinhDangSo(d.DonGia), 560, y, { can: 'right' }); chu(dinhDangSo(d.thanhTien), R, y, { can: 'right' })
    y += 18; chu(d.DonVi.toLowerCase(), L, y, { size: 13, mau: '#9ca3af' })
  }
  if (vo) { y += 34; chu('Vỏ: ' + vo, L, y, { size: 16, mau: '#374151' }) }
  y += 18; ke(y); y += 6
  for (const [nhan, so, dam] of tien) { y += 34; chu(nhan, L, y, { dam }); chu(dinhDangSo(so) + 'đ', R, y, { dam, can: 'right' }) }
  y += 22; ke(y)
  y += 34; chu('Khách ký nhận', L, y, { size: 16, mau: '#6b7280' })
  if (anhKy) { x.drawImage(anhKy, L, y + 10, 400, 147); y += 170 }
  else { y += 28; chu(h.LyDoKhongKy ? `Không ký — ${h.LyDoKhongKy}` : 'Không có chữ ký', L, y, { size: 16, mau: '#b45309' }) }
  return new Promise((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error('Không tạo được ảnh'))), 'image/png'))
}

/** Chia sẻ (Zalo, Messenger…) nếu máy hỗ trợ; không thì tải ảnh về máy. */
export async function chiaSeHoacLuu(blob: Blob, tenFile: string): Promise<'chiase' | 'luu' | 'huy'> {
  const f = new File([blob], tenFile, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [f] })) {
    try { await nav.share({ files: [f], title: tenFile }); return 'chiase' } catch (e) { if ((e as Error).name === 'AbortError') return 'huy' }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = tenFile
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  return 'luu'
}
