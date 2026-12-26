// THẺ KHO một mặt hàng (22/12/2026, Vicky: "không hiểu được lịch sử nhập xuất của mã hàng
// để dò xem lệch ở đâu"). Hàm thuần, test: scripts/kiemTraTheKho.ts.
//
// Mỗi lần số TRONG KHO hoặc số TRÊN XE đổi là một dòng. Số còn sau mỗi dòng tính LÙI từ số
// hiện tại, nên dòng mới nhất luôn khớp màn Tồn kho. Chứng từ nào đổi số nào: đọc theo
// functions/src/index.ts — thêm chứng từ mới đổi TonKho / TrenXe thì phải thêm vào đây.
//   TonKho ghi theo mã trên phiếu với phiếu nhập, huỷ, điều chỉnh; các phiếu còn lại quy về
//   mã tồn (tonTheo.ts). Trên xe = TrenXe.Hang − phiếu giao của chuyến đang chạy.
import { idTon, type BangTon } from '../../functions/src/tonTheo'

type SL = { SanPhamId: string; SoLuong: number; Muon?: boolean }
type TheoSp = Record<string, number>
/** Lúc máy chủ ghi (ms). null = vừa ghi, máy chủ chưa trả giờ. */
type Luc = number | null
export interface PNhap { id: string; luc: Luc; Dong: SL[]; TenNCC?: string; TenNguoiTao?: string; Ngay?: string }
export interface PNhapSua { PhieuId: string; luc: Luc; lucTao: Luc; Truoc: PNhapThan; Sau: PNhapThan | null; TenNguoi?: string; LyDo?: string }
type PNhapThan = Omit<PNhap, 'id' | 'luc'>
export interface PXuat { id: string; luc: Luc; Dong: SL[]; BienSo: string; SoChuyen: number; TenNguoiTao?: string; lucHuy?: Luc; TenNguoiHuy?: string; LyDoHuy?: string }
export interface PGiao { Dong: SL[]; TenKhach?: string; BienSo?: string; SoChuyen?: number; TenNguoiTao?: string; TaiKho?: boolean; KhongGiao?: boolean; ma?: string }
export interface PGiaoSua { PhieuId: string; luc: Luc; lucTao: Luc; Loai: 'Sua' | 'Huy'; DaChot: boolean; TraVeKho?: boolean; TraKho?: TheoSp; Truoc: PGiao; Sau: { Dong?: SL[] } | null; TenNguoi?: string; LyDo?: string }
export interface PDoiSoat { id: string; luc: Luc; BienSo: string; SoChuyen: number; DeLai: boolean; PhaiCo?: { Day?: TheoSp }; Dem?: { Day?: TheoSp } | null; ChinhXuatTuDong?: TheoSp | null; HangChuyenSang?: unknown; DoVeKho?: { Day?: TheoSp }; TenNguoi?: string }
export interface PDieuChinh { luc: Luc; SanPhamId: string; Truoc: { Day: number }; Sau: { Day: number }; LyDo?: string; XeId?: string; TenNguoi?: string }
export interface PTraMuon { luc: Luc; Dong: SL[]; TenNCC?: string; TenNguoiTao?: string; lucHuy?: Luc; TenNguoiHuy?: string; LyDoHuy?: string }
export interface PHuy { luc: Luc; Dong: SL[]; LyDo?: string; TenNguoiTao?: string }

export interface NguonThe {
  nhap: PNhap[]; nhapSua: PNhapSua[]; xuat: PXuat[]; giao: (PGiao & { id: string; luc: Luc })[]; giaoSua: PGiaoSua[]
  doiSoat: PDoiSoat[]; dieuChinh: PDieuChinh[]; huy: PHuy[]; traMuon?: PTraMuon[]
}
export interface DongThe {
  luc: Luc; viec: string; chiTiet: string; nguoi: string; kho: number; xe: number
  /** Chỗ hay làm lệch, nên xem. */
  canh?: string
  /** Đặt tồn / kiểm kho: số máy ghi lại lúc đó — để soi xem có chứng từ nào bị sót không. */
  datLa?: number
  conKho: number; conXe: number
}
export interface TheKho { dong: DongThe[]; dauKho: number; dauXe: number }

const noi = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join(' · ')
const t = (l: Luc) => l ?? Infinity

export function lapTheKho(sp: string, bang: BangTon, hienTai: { kho: number; xe: number }, n: NguonThe, tu = -Infinity): TheKho {
  const kq: Omit<DongThe, 'conKho' | 'conXe'>[] = []
  const goc = (d?: SL[]) => (d ?? []).reduce((s, x) => s + (x.SanPhamId === sp ? x.SoLuong : 0), 0)
  const quy = (d?: SL[]) => (d ?? []).reduce((s, x) => s + (idTon(bang, x.SanPhamId) === sp ? x.SoLuong : 0), 0)
  const map = (m?: TheoSp | null) => Object.entries(m ?? {}).reduce((s, [k, v]) => s + (idTon(bang, k) === sp ? v : 0), 0)
  const them = (d: Omit<DongThe, 'conKho' | 'conXe'>, batBuoc = false) => { if (d.kho || d.xe || batBuoc) kq.push(d) }

  // Phiếu nhập: dòng tạo ghi số LÚC TẠO, mỗi lần sửa / huỷ là một dòng riêng.
  const suaNhap = nhom(n.nhapSua)
  const taoNhap = (p: PNhapThan, luc: Luc) => them({ luc, viec: p.Dong.some((d) => d.SanPhamId === sp && d.Muon) ? 'Mượn hàng NCC' : 'Nhập hàng', chiTiet: noi(p.TenNCC, p.Ngay && `phiếu ngày ${p.Ngay.split('-').reverse().join('/')}`), nguoi: p.TenNguoiTao ?? '', kho: goc(p.Dong), xe: 0 })
  for (const p of n.nhap) if (!suaNhap.has(p.id)) taoNhap(p, p.luc)
  for (const ds of suaNhap.values()) {
    taoNhap(ds[0].Truoc, ds[0].lucTao)
    for (const s of ds) {
      const a = goc(s.Truoc.Dong), b = goc(s.Sau?.Dong)
      them({ luc: s.luc, viec: s.Sau ? 'Sửa phiếu nhập' : 'Huỷ phiếu nhập', chiTiet: noi(s.Truoc.TenNCC, `${a} → ${b}`, s.LyDo), nguoi: s.TenNguoi ?? '', kho: b - a, xe: 0 })
    }
  }

  // Xuất lên xe. Chốt chuyến sửa thẳng số trên phiếu xuất → tách phần sửa ra dòng lúc chốt.
  const chinh = new Map(n.doiSoat.map((d) => [d.id, map(d.ChinhXuatTuDong)]))
  for (const p of n.xuat) {
    const sl = quy(p.Dong) - (p.lucHuy === undefined ? chinh.get(p.id) ?? 0 : 0), xe = `Xe ${p.BienSo} · chuyến ${p.SoChuyen}`
    them({ luc: p.luc, viec: 'Xuất kho lên xe', chiTiet: xe, nguoi: p.TenNguoiTao ?? '', kho: -sl, xe: sl })
    if (p.lucHuy !== undefined) them({ luc: p.lucHuy, viec: 'Huỷ phiếu xuất', chiTiet: noi(xe, p.LyDoHuy), nguoi: p.TenNguoiHuy ?? '', kho: sl, xe: -sl })
  }

  // Giao khách + sửa / huỷ hoá đơn. Huỷ rồi giao lại dùng cùng mã phiếu → cắt theo từng lần huỷ.
  const tao = (p: PGiao, luc: Luc) => {
    const sl = p.KhongGiao ? 0 : quy(p.Dong)
    const xe = p.BienSo && `xe ${p.BienSo} · chuyến ${p.SoChuyen}`
    if (p.TaiKho) them({ luc, viec: 'Bán tại kho', chiTiet: noi(p.TenKhach, p.ma), nguoi: p.TenNguoiTao ?? '', kho: -sl, xe: 0 })
    else them({ luc, viec: 'Giao khách', chiTiet: noi(p.TenKhach, p.ma, xe), nguoi: p.TenNguoiTao ?? '', kho: 0, xe: -sl })
  }
  const suaGiao = nhom(n.giaoSua)
  const giaoCo = new Map(n.giao.map((p) => [p.id, p]))
  for (const p of n.giao) if (!suaGiao.get(p.id)?.some((s) => s.Loai === 'Sua' && t(s.luc) >= t(p.luc))) tao(p, p.luc)
  for (const [id, ds] of suaGiao) {
    let dau = true
    for (const s of ds) {
      // Lần sửa đầu của một đời phiếu: bản Trước chính là lúc tài xế ghi giao.
      if (dau) tao({ ...s.Truoc, ma: s.Truoc.ma ?? giaoCo.get(id)?.ma }, s.lucTao)
      dau = s.Loai === 'Huy'
      const a = s.Truoc.KhongGiao ? 0 : quy(s.Truoc.Dong), b = s.Loai === 'Huy' ? 0 : quy(s.Sau?.Dong)
      if (a === b) continue
      let kho = 0, xe = 0
      if (s.Loai === 'Huy') { if (s.DaChot) kho = map(s.TraKho); else xe = a }
      else if (!s.DaChot) xe = a - b
      else if (s.Truoc.TaiKho) kho = a - b
      else if (s.TraVeKho) kho = giam(s, sp, bang)
      const lech = a - b - kho - xe
      them({ luc: s.luc, viec: s.Loai === 'Huy' ? 'Huỷ hoá đơn' : 'Sửa hoá đơn', chiTiet: noi(s.Truoc.TenKhach, `${a} → ${b}`, s.LyDo), nguoi: s.TenNguoi ?? '', kho, xe,
        ...(lech ? { canh: lech > 0 ? `Hoá đơn bớt ${lech} nhưng hàng không về kho, cũng không về xe.` : `Hoá đơn thêm ${-lech} nhưng kho và xe không bị trừ.` } : {}) }, true)
    }
  }

  for (const d of n.doiSoat) {
    const xe = `Xe ${d.BienSo} · chuyến ${d.SoChuyen}`, nguoi = d.TenNguoi ?? ''
    const c = map(d.ChinhXuatTuDong)
    them({ luc: d.luc, viec: 'Chỉnh số lên xe khi chốt chuyến', chiTiet: xe, nguoi, kho: -c, xe: c,
      canh: c > 0 ? `Xe giao nhiều hơn số đã xuất ${c}, máy trừ thêm ở kho.` : `Xe chở ít hơn số đã xuất ${-c}, máy cộng lại kho.` })
    if (d.HangChuyenSang) { const v = map(d.DoVeKho?.Day); them({ luc: d.luc, viec: 'Dỡ hàng từ xe về kho', chiTiet: xe, nguoi, kho: v, xe: -v }); continue }
    if (!d.Dem) continue
    const dem = map(d.Dem.Day), phai = map(d.PhaiCo?.Day), hut = dem - phai
    const canh = hut ? `Đếm được ${dem}, sổ phải có ${phai}: ${hut < 0 ? 'thiếu' : 'dư'} ${Math.abs(hut)}.` : undefined
    if (d.DeLai) them({ luc: d.luc, viec: 'Đếm hàng trên xe khi chốt', chiTiet: xe, nguoi, kho: 0, xe: hut, canh })
    else them({ luc: d.luc, viec: 'Xe trả hàng về kho', chiTiet: xe, nguoi, kho: Math.max(0, dem), xe: -phai, canh })
  }
  for (const d of n.dieuChinh) {
    if (d.SanPhamId !== sp) continue
    const v = d.Sau.Day - d.Truoc.Day
    them({ luc: d.luc, viec: d.XeId ? (v > 0 ? 'Nhận hàng từ xe về kho' : 'Trừ bù kho cho xe') : 'Đặt lại tồn kho', chiTiet: noi(`${d.Truoc.Day} → ${d.Sau.Day}`, d.LyDo), nguoi: d.TenNguoi ?? '', kho: v, xe: d.XeId ? -v : 0, datLa: d.Sau.Day }, true)
  }
  for (const p of n.huy) them({ luc: p.luc, viec: 'Xuất huỷ', chiTiet: p.LyDo ?? '', nguoi: p.TenNguoiTao ?? '', kho: -goc(p.Dong), xe: 0 })

  for (const p of n.traMuon ?? []) {
    them({ luc: p.luc, viec: 'Trả hàng mượn NCC', chiTiet: p.TenNCC ?? '', nguoi: p.TenNguoiTao ?? '', kho: -goc(p.Dong), xe: 0 })
    if (p.lucHuy !== undefined) them({ luc: p.lucHuy, viec: 'Huỷ phiếu trả hàng mượn', chiTiet: noi(p.TenNCC, p.LyDoHuy), nguoi: p.TenNguoiHuy ?? '', kho: goc(p.Dong), xe: 0 })
  }

  // Mới → cũ. Cùng lúc (một lần chốt): dòng ghi sau đứng trên.
  const xep = kq.map((d, i) => ({ d, i })).filter(({ d }) => t(d.luc) >= tu).sort((a, b) => (t(b.d.luc) === t(a.d.luc) ? b.i - a.i : t(b.d.luc) - t(a.d.luc))).map((x) => x.d)
  let kho = hienTai.kho, xe = hienTai.xe
  const dong = xep.map((d): DongThe => {
    const r = { ...d, conKho: kho, conXe: xe }
    if (d.datLa !== undefined && d.datLa !== kho) r.canh = noi(d.canh, `Lúc đó máy ghi kho ${d.datLa}, cộng theo chứng từ ra ${kho}: còn chứng từ chưa kể ở đây.`)
    kho -= d.kho; xe -= d.xe
    return r
  })
  return { dong, dauKho: kho, dauXe: xe }
}

/** "Trả hàng về kho" khi sửa hoá đơn đã chốt: chỉ những dòng bị bớt (suaHoaDonLogic Giam). */
function giam(s: PGiaoSua, sp: string, bang: BangTon): number {
  const cua = (d: SL[] | undefined, id: string) => (d ?? []).reduce((n, x) => n + (x.SanPhamId === id ? x.SoLuong : 0), 0)
  return [...new Set(s.Truoc.Dong.map((d) => d.SanPhamId))].filter((id) => idTon(bang, id) === sp)
    .reduce((n, id) => n + Math.max(0, cua(s.Truoc.Dong, id) - cua(s.Sau?.Dong, id)), 0)
}
function nhom<T extends { PhieuId: string; luc: Luc }>(ds: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of [...ds].sort((a, b) => t(a.luc) - t(b.luc))) m.set(x.PhieuId, [...(m.get(x.PhieuId) ?? []), x])
  return m
}
