// Điều phối chuyến — kiểu dữ liệu và phép tính thuần, để test.
//
// Chuyến = MỘT xe + MỘT tổ xe (1 tài xế, 0–3 phụ xe) + danh sách đơn theo
// THỨ TỰ GIAO, trong một ngày. Một xe chạy nhiều chuyến/ngày (SoChuyen 1, 2…).
// Tổ xe gắn với CHUYẾN, không gắn với xe: giữa 2 chuyến có thể đổi người.
// Xem BOI_CANH.md mục "KHÔNG có tuyến cố định".

import type { DongDon } from './donHang'

export type TrangThaiChuyen = 'LapKeHoach' | 'DaXuatKho' | 'DangGiao' | 'VeKho' | 'HoanThanh' | 'Huy'

export const TEN_TRANG_THAI_CHUYEN: Record<TrangThaiChuyen, string> = {
  LapKeHoach: 'Đang xếp đơn',
  DaXuatKho: 'Đã xuất kho',
  DangGiao: 'Đang giao',
  VeKho: 'Về kho, chờ đối soát',
  HoanThanh: 'Hoàn thành',
  Huy: 'Đã huỷ',
}

export const PHU_XE_TOI_DA = 3

export interface NguoiTrenXe {
  uid: string
  HoTen: string
}

export interface Chuyen {
  Ngay: string
  XeId: string
  BienSo: string
  SoChuyen: number
  TaiXe: NguoiTrenXe
  PhuXe: NguoiTrenXe[]
  /** uid tài xế + phụ xe — để luật Firestore kiểm "người này có trong tổ xe". */
  ToXeUids?: string[]
  /** Mã đơn theo thứ tự giao. */
  DonIds: string[]
  TrangThai: TrangThaiChuyen
  GhiChu: string | null
  TaoBoi: string
  /** Có sau khi kết thúc chuyến: tiền mặt tài xế phải nộp kế toán. */
  NopTien?: { TrangThai: 'ChoNop' | 'DaNop' | 'KhongCo'; PhaiNop: number; SoNhan?: number; ChenhLech?: number; TenNguoi?: string; DaBu?: number; LyDoLech?: string | null; Dem?: { LanDau: number; Gan: number; SoLan: number } }
  /** 17/12/2026: chuyến sau của xe bắt đầu khi chuyến này chưa chốt → máy chủ chuyển hàng còn lại sang chuyến sau. */
  HangDaChuyen?: boolean
  ChuyenSau?: string
  SoChuyenSau?: number
}

/** Số chuyến tiếp theo của một xe trong ngày: lớn nhất hiện có + 1 (kể cả chuyến đã huỷ, để số không bị dùng lại). */
export function soChuyenTiepTheo(chuyenTrongNgay: Pick<Chuyen, 'XeId' | 'SoChuyen'>[], xeId: string): number {
  return Math.max(0, ...chuyenTrongNgay.filter((c) => c.XeId === xeId).map((c) => c.SoChuyen)) + 1
}

/** "51C-123.45 · C2" — nhãn ngắn ghi lên đơn để Sales thấy đơn đi xe nào. */
export const nhanChuyen = (c: Pick<Chuyen, 'BienSo' | 'SoChuyen'>) => `${c.BienSo} · C${c.SoChuyen}`

/** Lỗi tổ xe (tiếng Việt) hoặc null. */
export function kiemTraToXe(taiXeId: string, phuXeIds: string[]): string | null {
  if (!taiXeId) return 'Chưa chọn tài xế.'
  if (phuXeIds.length > PHU_XE_TOI_DA) return `Tối đa ${PHU_XE_TOI_DA} phụ xe.`
  if (phuXeIds.includes(taiXeId)) return 'Tài xế không thể đồng thời là phụ xe.'
  if (new Set(phuXeIds).size !== phuXeIds.length) return 'Một phụ xe bị chọn hai lần.'
  return null
}

/**
 * Người đang có mặt ở một chuyến KHÁC còn chạy cùng ngày (chưa hoàn thành /
 * chưa huỷ). Chỉ để CẢNH BÁO: một người làm chuyến 1 xong rồi chạy chuyến 2
 * là bình thường, nhưng xếp trùng lúc lập kế hoạch thường là bấm nhầm.
 */
export function nguoiBiTrung(
  uids: string[],
  chuyenKhac: Pick<Chuyen, 'TaiXe' | 'PhuXe' | 'TrangThai' | 'BienSo' | 'SoChuyen'>[],
): { uid: string; o: string }[] {
  const kq: { uid: string; o: string }[] = []
  for (const c of chuyenKhac) {
    if (c.TrangThai === 'HoanThanh' || c.TrangThai === 'Huy') continue
    const tren = [c.TaiXe.uid, ...c.PhuXe.map((p) => p.uid)]
    for (const u of uids) if (tren.includes(u)) kq.push({ uid: u, o: nhanChuyen(c) })
  }
  return kq
}

/** Tổng số lượng theo đơn vị (Bình, Thùng…) của các đơn trên chuyến. */
export function tongTheoDonVi(dsDong: DongDon[][]): Record<string, number> {
  const kq: Record<string, number> = {}
  for (const dong of dsDong) for (const d of dong) kq[d.DonVi] = (kq[d.DonVi] ?? 0) + d.SoLuong
  return kq
}

/** Đổi chỗ phần tử i với i+buoc (buoc = -1 lên, +1 xuống). Ra ngoài biên thì giữ nguyên. */
export function doiThuTu<T>(ds: T[], i: number, buoc: -1 | 1): T[] {
  const j = i + buoc
  if (i < 0 || i >= ds.length || j < 0 || j >= ds.length) return ds
  const kq = ds.slice()
  ;[kq[i], kq[j]] = [kq[j], kq[i]]
  return kq
}

/** Tổ xe của chuyến GẦN NHẤT của xe này (để điền sẵn khi tạo chuyến mới). */
export function toXeGanNhat<C extends Pick<Chuyen, 'XeId' | 'Ngay' | 'SoChuyen' | 'TaiXe' | 'PhuXe' | 'TrangThai'>>(
  ds: C[],
  xeId: string,
): Pick<Chuyen, 'TaiXe' | 'PhuXe'> | null {
  const cua = ds
    .filter((c) => c.XeId === xeId && c.TrangThai !== 'Huy')
    .sort((a, b) => (a.Ngay === b.Ngay ? b.SoChuyen - a.SoChuyen : a.Ngay < b.Ngay ? 1 : -1))
  return cua[0] ? { TaiXe: cua[0].TaiXe, PhuXe: cua[0].PhuXe } : null
}

/**
 * Lựa chọn "Xe giao" trong form đơn. Xe có chuyến đang xếp (LapKeHoach) trong
 * ngày → mỗi chuyến một lựa chọn "c:<id>" (đơn vào thẳng chuyến, chỉ khi người
 * lên đơn được gán). Chuyến đang chạy → "g:<id>" (thêm đơn đã chất lên xe, 30/12/2026). Xe chưa có chuyến đang xếp → "x:<xeId>" (ghi xe dự kiến).
 */
export function luaChonXe(
  xe: { id: string; BienSo: string; TenXe?: string | null }[],
  chuyen: (Pick<Chuyen, 'XeId' | 'BienSo' | 'SoChuyen' | 'TrangThai'> & { id: string; TaiXe: { HoTen: string } })[],
  duocGan: boolean,
): { gt: string; nhan: string }[] {
  const kq: { gt: string; nhan: string }[] = []
  for (const x of [...xe].sort((a, b) => a.BienSo.localeCompare(b.BienSo))) {
    const cx = duocGan
      ? chuyen.filter((c) => c.XeId === x.id && c.TrangThai === 'LapKeHoach').sort((a, b) => a.SoChuyen - b.SoChuyen)
      : []
    const chay = duocGan ? chuyen.filter((c) => c.XeId === x.id && ['DaXuatKho', 'DangGiao'].includes(c.TrangThai)).sort((a, b) => a.SoChuyen - b.SoChuyen) : []
    if (cx.length) for (const c of cx) kq.push({ gt: `c:${c.id}`, nhan: `${nhanChuyen(c)} · ${c.TaiXe.HoTen}` })
    else kq.push({ gt: `x:${x.id}`, nhan: `${x.BienSo}${x.TenXe ? ` · ${x.TenXe}` : ''} (${chay.length ? 'chuyến sau' : 'chưa có chuyến'})` })
    for (const c of chay) kq.push({ gt: `g:${c.id}`, nhan: `${nhanChuyen(c)} · ${c.TaiXe.HoTen} · ĐANG GIAO` })
  }
  return kq
}

export const CHUYEN_CHUA_XONG: TrangThaiChuyen[] = ['LapKeHoach', 'DaXuatKho', 'DangGiao', 'VeKho']
/**
 * Màn "Chuyến của tôi" (10/12/2026): mọi chuyến CHƯA XONG của tôi (bất kể ngày —
 * chuyến cũ bị kẹt vẫn hiện) + chuyến của ngày đang xem. Bỏ trùng, bỏ chuyến huỷ.
 * Thứ tự: chưa xong trước (ngày cũ nhất trước), rồi theo ngày, số chuyến.
 */
export function chuyenCuaToi<C extends { id: string; Ngay: string; SoChuyen: number; TrangThai: string; TaiXe: { uid: string }; PhuXe: { uid: string }[] }>(
  chuaXong: C[], theoNgay: C[], uid: string,
): C[] {
  const m = new Map<string, C>()
  for (const c of [...chuaXong, ...theoNgay]) m.set(c.id, c)
  const xong = (c: C) => !(CHUYEN_CHUA_XONG as string[]).includes(c.TrangThai)
  return [...m.values()]
    .filter((c) => c.TrangThai !== 'Huy' && !c.id.startsWith('KHO_') && (c.TaiXe?.uid === uid || (c.PhuXe ?? []).some((p) => p.uid === uid)))
    .sort((a, b) => Number(xong(a)) - Number(xong(b)) || a.Ngay.localeCompare(b.Ngay) || a.SoChuyen - b.SoChuyen)
}
