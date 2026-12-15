// Thương hiệu sản phẩm (15/12/2026, Vicky: "nhập hàng cho chọn từng thương hiệu").
// Sản phẩm có trường ThuongHieu (Admin khai ở Thiết lập giá & sản phẩm). Chưa khai
// → đoán theo tên (tên có chữ "Lavie" → Lavie). Hàm thuần — test scripts/kiemTraThuongHieu.ts.
export const KHAC = 'Khác'
export const THUONG_HIEU_GOI_Y = ['Lavie', 'Viva', 'Aquafina', 'Biwase', 'Dasani', 'Vĩnh Hảo', 'Satori', 'Ion Life']

const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

/** "  laVIE " → "Lavie"; "vĩnh  hảo" → "Vĩnh Hảo". Rỗng → null. */
export function chuanThuongHieu(s: unknown): string | null {
  const t = String(s ?? '').trim().replace(/\s+/g, ' ')
  if (!t) return null
  return t.split(' ').map((w) => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1).toLocaleLowerCase('vi')).join(' ')
}

/** Thương hiệu của từng sản phẩm: đã khai → dùng; chưa → tìm thương hiệu (đã khai ở sản phẩm khác, hoặc gợi ý) có trong tên. */
export function thuongHieuTheoSp(sp: { id: string; Ten?: unknown; ThuongHieu?: unknown }[]): Map<string, { ten: string; doan: boolean }> {
  const daKhai = sp.map((s) => chuanThuongHieu(s.ThuongHieu)).filter((x): x is string => !!x)
  const tatCa = [...new Map([...daKhai, ...THUONG_HIEU_GOI_Y].map((t) => [boDau(t), t])).values()]
    .sort((a, b) => b.length - a.length) // "Ion Life" trước "Ion"
  const kq = new Map<string, { ten: string; doan: boolean }>()
  for (const s of sp) {
    const khai = chuanThuongHieu(s.ThuongHieu)
    if (khai) { kq.set(s.id, { ten: khai, doan: false }); continue }
    const ten = ' ' + boDau(String(s.Ten ?? '')).replace(/[^a-z0-9]+/g, ' ') + ' '
    const th = tatCa.find((t) => ten.includes(' ' + boDau(t).replace(/[^a-z0-9]+/g, ' ') + ' '))
    kq.set(s.id, { ten: th ?? KHAC, doan: !!th })
  }
  return kq
}

/** Danh sách thương hiệu có mặt, "Khác" cuối. */
export function dsThuongHieu(m: Map<string, { ten: string }>): string[] {
  const s = [...new Set([...m.values()].map((x) => x.ten))]
  return s.filter((x) => x !== KHAC).sort((a, b) => a.localeCompare(b, 'vi')).concat(s.includes(KHAC) ? [KHAC] : [])
}
