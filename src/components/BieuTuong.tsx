// Biểu tượng tab + logo — vẽ thẳng bằng SVG (như MIA): app phải mở được khi
// mất sóng, không tải bộ icon / ảnh ngoài. Nét dùng currentColor.
import type { ReactNode } from 'react'

export const ICON: Record<string, ReactNode> = {
  trangchu: (<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
  dieuphoi: (<><path d="M3 16V9h11v7M14 11h3.5l2.5 3v2h-6" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>),
  chuyen: (<><path d="M3 16V9h11v7M14 11h3.5l2.5 3v2h-6" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>),
  donhang: (<><path d="M5 7h14l-1 13H6L5 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></>),
  kho: (<><path d="M3 10 12 4l9 6v10H3V10Z" /><path d="M9 20v-6h6v6" /></>),
  ketoan: (<><path d="M3 7h18v11H3z" /><path d="M3 11h18M7 15h3" /></>),
  baocao: (<><path d="M4 4h16v16H4z" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>),
  khach: (<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 4.5a3 3 0 0 1 0 6M18 14c2 .8 3 2.8 3 6" /></>),
  danhmuc: (<><path d="M4 5h16M4 12h16M4 19h16" /><circle cx="8" cy="5" r="1.4" /><circle cx="14" cy="12" r="1.4" /><circle cx="10" cy="19" r="1.4" /></>),
  sanpham: (<><path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3V3Z" /><path d="M7 13h10" /></>),
  xe: (<><path d="M3 16V9h11v7M14 11h3.5l2.5 3v2h-6" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>),
  nhanvien: (<><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" /></>),
  thungrac: (<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13" /><path d="M9 7V4h6v3" /></>),
  ncc: (<><path d="M3 21V9l6 3V9l6 3V5h6v16H3Z" /></>),
  // Icon riêng từng mục Quản trị (07/12/2026, như Mia: không mục nào trùng icon).
  hoadon: (<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>),
  giamgia: (<><path d="M3 12V4h8l10 10-8 8L3 12Z" /><circle cx="7.5" cy="8.5" r="1.4" /></>),
  nhaphang: (<><path d="M4 9l8-5 8 5v10H4V9Z" /><path d="M12 9v7M9 13l3 3 3-3" /></>),
  congno: (<><path d="M7 3h10v18H7z" /><path d="M10 7h4M10 11h4M10 15h2" /><path d="M4 7v12M20 7v12" /></>),
  tienmat: (<><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9v.01M18 15v.01" /></>),
  chuyenkhoan: (<><path d="M4 8h14l-3-3M20 16H6l3 3" /></>),
  chiphi: (<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 11h6" /></>),
  doanhthu: (<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>),
  nganhang: (<><path d="M3 9l9-5 9 5H3Z" /><path d="M5 9v8M10 9v8M14 9v8M19 9v8M3 20h18" /></>),
  xuatkho: (<><path d="M4 9l8-5 8 5v10H4V9Z" /><path d="M12 16V9M9 12l3-3 3 3" /></>),
  soquy: (<><path d="M4 5h13a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3V5Z" /><path d="M4 16a3 3 0 0 1 3-3h13" /><path d="M9 8h6" /></>),
  noncc: (<><path d="M3 21V9l6 3V9l6 3V5h6v16H3Z" /><path d="M8 17h3M13 17h3" /></>),
  nhatky: (<><path d="M12 8v4l3 2" /><path d="M3.05 11a9 9 0 1 1 .5 4" /><path d="M3 4v5h5" /></>),
  khoa: (<><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></>),
  soat: (<><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5M8 10.5h5" /></>),
  banhlai: (<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.2" /><path d="M3.6 10.5h6.3M14.1 10.5h6.3M12 14.2v6.3" /></>),
  khachbc: (<><circle cx="8" cy="7.5" r="3" /><path d="M2.5 19c0-3 2.5-5.5 5.5-5.5 1.4 0 2.6.5 3.6 1.3" /><path d="M15 20v-3M18 20v-6M21 20v-9" /></>),
  hopvo: (<><path d="M12 3 3 7.5v9L12 21l9-4.5v-9L12 3Z" /><path d="M3 7.5 12 12l9-4.5M12 12v9" /></>),
}

export function Icon({ ten, co = 19 }: { ten: string; co?: number }) {
  return (
    <svg width={co} height={co} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON[ten]}
    </svg>
  )
}

/** Logo tạm: giọt nước trong ô vuông bo góc. Thay bằng logo thật của Đại Phúc Khang khi có. */
export function Logo({ co = 30 }: { co?: number }) {
  return (
    <svg width={co} height={co} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#ffffff" />
      <path d="M16 5c-3.6 5-7 8.6-7 12.6A7 7 0 0 0 23 17.6C23 13.6 19.6 10 16 5Z" fill="#2563eb" />
      <path d="M12.6 18.4a3.6 3.6 0 0 0 3.4 3.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  )
}
