// Ảnh hoá đơn để gửi khách (Zalo) / lưu máy (15/12/2026). Vẽ bằng canvas —
// không cần thư viện, chạy được trên điện thoại tài xế.
import { dinhDangSo } from './so'
import { DONG_CONG_TY } from './congTy'
import { hienNgay, diemGiaoCua } from './donHang'
import { ghiKhacNgay, soSanh, thanhToanHD, type HoaDon } from './hoaDon'

const TEN_CTY = 'Đại Phúc Khang'

function taiAnh(src: string) {
  return new Promise<HTMLImageElement>((ok, loi) => { const i = new Image(); i.onload = () => ok(i); i.onerror = loi; i.src = src })
}

/** Vẽ hoá đơn lên canvas (2x). */
export async function veCanvasHoaDon(h: HoaDon, ma: string, chuKy: string | null): Promise<HTMLCanvasElement> {
  const s = soSanh(h)
  const tt = thanhToanHD(h, s.tienHang)
  const W = 720, L = 32, R = W - 32
  const dong = s.dong.filter((d) => d.SoLuong > 0)
  const vo = (h.Vo ?? []).map((v) => [v.VoThu && `thu ${v.VoThu}`, v.NoVo && `nợ ${v.NoVo}`, v.CocVo && `cọc ${v.CocVo}`, v.TraNoVo && `trả dư ${v.TraNoVo}`].filter(Boolean).join(', ')).filter(Boolean).join(' · ')
  const tien: [string, number, boolean?][] = [['Tổng tiền hàng', s.tienHang]]
  if ((h.TienCoc ?? 0) !== 0) tien.push([h.TienCoc! > 0 ? 'Tiền cọc vỏ' : 'Hoàn cọc vỏ', h.TienCoc!])
  tien.push(['Khách cần trả', tt.canTra, true])
  if (h.TT.TienMat) tien.push(['Tiền mặt', h.TT.TienMat])
  if (h.TT.ChuyenKhoan) tien.push(['Chuyển khoản', h.TT.ChuyenKhoan])
  if (tt.ghiNo) tien.push(['Ghi nợ', tt.ghiNo, true])
  const anhKy = chuKy ? await taiAnh(chuKy).catch(() => null) : null
  const c = document.createElement('canvas')
  const x = c.getContext('2d')!
  // Ghi chú (17/12/2026): ghi chú tài xế lúc giao + các điểm giao hộ — xuống dòng theo bề rộng.
  const ngat = (t: string, toiDa: number) => {
    x.font = '16px system-ui, -apple-system, sans-serif'
    const kq: string[] = []
    for (const doan of t.split(/\n+/)) {
      let u = ''
      for (const tu of doan.split(/\s+/).filter(Boolean)) {
        const thu = u ? u + ' ' + tu : tu
        if (u && x.measureText(thu).width > toiDa) { kq.push(u); u = tu } else u = thu
      }
      if (u) kq.push(u)
    }
    return kq
  }
  const diem = diemGiaoCua(h as Parameters<typeof diemGiaoCua>[0])
  const dongGhiChu = [
    ...diem.flatMap((d, i) => ngat(`Giao hộ ${i + 1}: ${d.Ten}${d.SoDienThoai ? ' · ' + d.SoDienThoai : ''}${d.DiaChi ? ' · ' + d.DiaChi : ''}${d.Hang ? ' · ' + d.Hang : ''}`, R - L)),
    ...(h.GhiChuGiao?.trim() ? ngat('Ghi chú: ' + h.GhiChuGiao.trim(), R - L) : []),
  ]
  const H = 250 + DONG_CONG_TY.length * 20 + 14 + dong.length * 52 + (vo ? 40 : 0) + (dongGhiChu.length ? 16 + dongGhiChu.length * 24 : 0) + tien.length * 34 + 60 + (anhKy ? 190 : 60)
  c.width = W * 2; c.height = H * 2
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
  chu(h.TaiKho ? 'HOÁ ĐƠN BÁN HÀNG' : 'HOÁ ĐƠN GIAO HÀNG', R, 40, { size: 16, dam: true, mau: '#fff', can: 'right' })
  // Thông tin công ty — chữ nhỏ hơn phần còn lại (14px).
  let y = 64 + 6
  for (const t of DONG_CONG_TY) { y += 20; chu(t, L, y, { size: 14, mau: '#4b5563' }) }
  y += 12; ke(y)
  y += 36
  chu(ma, L, y, { size: 20, dam: true }); chu(`${hienNgay(h.Ngay)}${h.GioMay && !ghiKhacNgay(h) ? ' ' + new Date(h.GioMay).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : ''}`, R, y, { can: 'right', mau: '#4b5563' })
  y += 32; chu('Khách: ' + cat(h.TenKhach, R - L - 70), L, y, { dam: true })
  y += 26; if (h.DiaChi) chu(cat(h.DiaChi, R - L), L, y, { size: 16, mau: '#4b5563' })
  y += 26; chu(h.TaiKho ? `Người bán: ${h.TenNguoiTao} · Nhận tại kho` : `Người giao: ${h.TenNguoiTao} · Xe ${h.BienSo}`, L, y, { size: 16, mau: '#4b5563' })
  y += 22; ke(y)
  y += 26; chu('Sản phẩm', L, y, { size: 15, mau: '#6b7280' }); chu('SL', 430, y, { size: 15, mau: '#6b7280', can: 'right' }); chu('Đơn giá', 560, y, { size: 15, mau: '#6b7280', can: 'right' }); chu('Thành tiền', R, y, { size: 15, mau: '#6b7280', can: 'right' })
  for (const d of dong) {
    y += 34; chu(cat(d.Ten, 360), L, y); chu(String(d.SoLuong), 430, y, { can: 'right' }); chu(dinhDangSo(d.DonGia), 560, y, { can: 'right' }); chu(dinhDangSo(d.thanhTien), R, y, { can: 'right' })
    y += 18; chu(d.DonVi.toLowerCase(), L, y, { size: 13, mau: '#9ca3af' })
  }
  if (vo) { y += 34; chu('Vỏ: ' + vo, L, y, { size: 16, mau: '#374151' }) }
  if (dongGhiChu.length) { y += 16; for (const t of dongGhiChu) { y += 24; chu(t, L, y, { size: 16, mau: '#92400e' }) } }
  y += 18; ke(y); y += 6
  for (const [nhan, so, dam] of tien) { y += 34; chu(nhan, L, y, { dam }); chu(dinhDangSo(so) + 'đ', R, y, { dam, can: 'right' }) }
  y += 22; ke(y)
  y += 34; chu('Khách ký nhận', L, y, { size: 16, mau: '#6b7280' })
  if (anhKy) { x.drawImage(anhKy, L, y + 10, 400, 147); y += 170 }
  else { y += 28; chu(h.LyDoKhongKy ? `Không ký — ${h.LyDoKhongKy}` : 'Không có chữ ký', L, y, { size: 16, mau: '#b45309' }) }
  return c
}

const thanhBlob = (c: HTMLCanvasElement, kieu: string, cl?: number) =>
  new Promise<Blob>((ok, loi) => c.toBlob((b) => (b ? ok(b) : loi(new Error('Không tạo được ảnh'))), kieu, cl))

export async function veAnhHoaDon(h: HoaDon, ma: string, chuKy: string | null): Promise<Blob> {
  return thanhBlob(await veCanvasHoaDon(h, ma, chuKy), 'image/png')
}

/**
 * PDF một trang từ canvas (17/12/2026) — tự ghép PDF với ảnh JPEG nhúng
 * (DCTDecode), không cần thư viện. Trang rộng 105mm (khổ A6 / giấy in bill),
 * cao theo tỉ lệ ảnh.
 */
export async function pdfTuCanvas(c: HTMLCanvasElement): Promise<Blob> {
  // Nền trắng cho JPEG (canvas trong suốt → đen).
  const n = document.createElement('canvas'); n.width = c.width; n.height = c.height
  const g = n.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, n.width, n.height); g.drawImage(c, 0, 0)
  const jpg = new Uint8Array(await (await thanhBlob(n, 'image/jpeg', 0.9)).arrayBuffer())
  const wPt = 297.6, hPt = Math.round((wPt * n.height / n.width) * 100) / 100
  const enc = new TextEncoder()
  const phan: Uint8Array[] = []; const viTri: number[] = []; let dai = 0
  const them = (x: string | Uint8Array) => { const b = typeof x === 'string' ? enc.encode(x) : x; phan.push(b); dai += b.length }
  const obj = (so: number, than: string | (() => void)) => { viTri[so] = dai; them(`${so} 0 obj\n`); if (typeof than === 'string') them(than); else than(); them('\nendobj\n') }
  const ve = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`
  them('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`)
  obj(4, () => { them(`<< /Type /XObject /Subtype /Image /Width ${n.width} /Height ${n.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); them(jpg); them('\nendstream') })
  obj(5, `<< /Length ${ve.length} >>\nstream\n${ve}\nendstream`)
  const xref = dai
  them(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((i) => String(viTri[i]).padStart(10, '0') + ' 00000 n \n').join('')}`)
  them(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(phan as BlobPart[], { type: 'application/pdf' })
}

/** Máy có bảng chia sẻ thật (điện thoại / máy tính bảng) — máy tính Windows có share nhưng không có Zalo. */
export function coChiaSeFile(f: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  return !!nav.share && !!nav.canShare?.({ files: [f] }) && window.matchMedia('(pointer: coarse)').matches
}

export async function chiaSeFile(f: File): Promise<'chiase' | 'huy'> {
  try { await navigator.share({ files: [f], title: f.name }); return 'chiase' } catch (e) { if ((e as Error).name === 'AbortError') return 'huy'; throw e }
}

export function taiVe(blob: Blob, tenFile: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = tenFile
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

/** Chép ảnh vào bộ nhớ tạm — dán thẳng vào Zalo PC (Ctrl+V). Gọi NGAY trong lúc
 *  bấm (truyền Promise ảnh) để trình duyệt không mất "lượt bấm" khi đang vẽ ảnh. */
export async function chepAnh(png: Promise<Blob>): Promise<boolean> {
  const CI = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem
  if (!CI || !navigator.clipboard?.write) return false
  await navigator.clipboard.write([new CI({ 'image/png': png })])
  return true
}

