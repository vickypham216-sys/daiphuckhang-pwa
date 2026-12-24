// SỬA TIỀN ĐÃ THU (23/12/2026, Vicky: nhân viên gõ 540 thay vì 540.000).
//   • Tiền thu khi giao hàng = PhieuGiao.TT (mã TTHD…).
//   • Phiếu thu nợ = PhieuThu (mã PT-…), tài xế thu hoặc văn phòng thu.
// Một lần sửa phải làm khớp cả: nợ khách, tiền tài xế phải nộp, chuyển khoản chờ
// xác nhận. Hàm thuần, app dùng để xem trước, máy chủ tính lại — test: suaThuLogic.test.ts.

export interface NopTien { TrangThai: string; PhaiNop: number; SoNhan?: number; ChenhLech?: number; [k: string]: unknown }
export interface PhanBoThu { HoaDonId: string; Ma: string; SoTien: number }
export interface ThuCu {
  loai: "PhieuGiao" | "PhieuThu"
  KhachHangId: string | null
  TienMat: number
  ChuyenKhoan: number
  /** Chỉ PhieuGiao: phần ghi nợ khi giao. */
  GhiNo: number
  /** CK.TrangThai: ChoXacNhan | DaXacNhan | KhongThay. */
  ttCK: string | null
  /** Đã vào công nợ khách (chuyến đã chốt, hoặc thu tại văn phòng). */
  daGhiSo: boolean
  /** Kế toán thu tận tay ở văn phòng: tiền vào két luôn, không qua chuyến. */
  vanPhong: boolean
  /** Nợ hiện tại của khách. */
  NoTien: number
  /** Tiền tài xế nộp của chuyến — chỉ khi chuyến đã chốt. */
  nopTien: NopTien | null
  PhanBo: PhanBoThu[]
}
export interface ThuMoi {
  TienMat: number
  ChuyenKhoan: number
  /** Kế toán đã cầm đủ tiền mặt đúng → số đã nhận đổi theo (chỉ khi chuyến đã nộp tiền). */
  DoiSoNhan?: boolean
  /** Đổi ngày thanh toán (phiếu văn phòng) — khi đó được giữ nguyên số tiền. */
  DoiNgay?: boolean
}
export interface KetQuaSuaThu {
  GhiNo: number
  /** 'giu' = giữ nguyên CK, 'cho' = chờ kế toán xác nhận (lại), 'thay' = coi như đã thấy, 'bo' = không còn CK. */
  ck: "giu" | "cho" | "thay" | "bo"
  /** Cộng vào CongNoKhach.NoTien. */
  NoTienThem: number
  /** NopTien mới của chuyến (null = không đổi). */
  nopTien: NopTien | null
  PhanBo: PhanBoThu[]
}

const nguyen = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 1_000_000_000
const d = (n: number) => `${n.toLocaleString("vi-VN")}đ`

/** Phân bổ vào hoá đơn sau khi đổi tiền: phiếu trả trọn cho một hoá đơn thì theo số mới; còn lại chỉ cắt bớt khi thừa (từ dòng cuối). */
export function phanBoLai(cu: PhanBoThu[], tongCu: number, tongMoi: number): PhanBoThu[] {
  if (cu.length === 1 && cu[0].SoTien === tongCu) return tongMoi > 0 ? [{ ...cu[0], SoTien: tongMoi }] : []
  let con = tongMoi
  const kq: PhanBoThu[] = []
  for (const x of cu) {
    const n = Math.min(x.SoTien, con)
    if (n > 0) { kq.push({ ...x, SoTien: n }); con -= n }
  }
  return kq
}

export function tinhSuaThu(cu: ThuCu, moi: ThuMoi, quyen: { xacNhanCK: boolean; nhanTien: boolean }): KetQuaSuaThu | string {
  if (!nguyen(moi.TienMat) || !nguyen(moi.ChuyenKhoan)) return "Số tiền phải là số nguyên không âm."
  if (cu.TienMat < 0) return "Phiếu này là trả lại tiền cọc cho khách — không sửa ở đây được."
  const tongCu = cu.TienMat + cu.ChuyenKhoan, tongMoi = moi.TienMat + moi.ChuyenKhoan
  const doiCK = moi.ChuyenKhoan !== cu.ChuyenKhoan
  if (!doiCK && moi.TienMat === cu.TienMat && !moi.DoiNgay) return "Chưa đổi số tiền nào."
  // Kế toán đã thấy khoản này trong tài khoản → chỉ người có quyền xác nhận CK mới đổi, và phải xác nhận lại.
  if (doiCK && cu.ttCK === "DaXacNhan" && !quyen.xacNhanCK)
    return "Chuyển khoản này kế toán đã xác nhận — người có quyền \"Thu nợ & xác nhận chuyển khoản\" mới sửa được."

  let ghiNo = 0
  if (cu.loai === "PhieuGiao") {
    const phaiThu = tongCu + cu.GhiNo
    if (tongMoi > Math.max(phaiThu, tongCu)) return `Hoá đơn chỉ ${d(phaiThu)} — tiền thu (${d(tongMoi)}) không được nhiều hơn.`
    ghiNo = phaiThu - tongMoi
    if (!cu.KhachHangId && ghiNo !== 0) return `Khách lẻ không ghi nợ được — tiền mặt + chuyển khoản phải đúng ${d(phaiThu)}.`
  } else {
    // Nợ của khách nếu chưa có phiếu này.
    const no = Math.max(0, cu.NoTien + (cu.daGhiSo ? tongCu : 0) - (cu.ttCK === "KhongThay" ? cu.ChuyenKhoan : 0))
    if (tongMoi > Math.max(no, tongCu)) return `Khách chỉ nợ ${d(no)} — không thu nhiều hơn được.`
  }

  const ck = moi.ChuyenKhoan === 0 ? "bo" : !doiCK ? "giu" : cu.vanPhong ? "thay" : "cho"
  // "Không thấy" đã cộng số CK đó vào nợ khách (xacNhanCK). Sửa CK = thôi "không thấy".
  const khongThay = cu.ttCK === "KhongThay" ? cu.ChuyenKhoan : 0
  const goLai = khongThay && doiCK ? -khongThay : 0
  const noTienThem = (cu.daGhiSo ? tongCu - tongMoi : 0) + goLai

  let nopTien: NopTien | null = null
  const dTM = moi.TienMat - cu.TienMat
  if (cu.nopTien && !cu.vanPhong && dTM !== 0) {
    const nt = cu.nopTien, phaiNop = nt.PhaiNop + dTM
    if (nt.TrangThai === "DaNop") {
      let soNhan = nt.SoNhan ?? 0
      if (moi.DoiSoNhan) {
        if (!quyen.nhanTien) return "Đổi số tiền kế toán đã nhận cần quyền \"Nhận tiền tài xế\"."
        soNhan += dTM
        if (soNhan < 0) return "Số kế toán đã nhận không thể âm."
      }
      nopTien = { ...nt, PhaiNop: phaiNop, SoNhan: soNhan, ChenhLech: soNhan - phaiNop }
    } else nopTien = { ...nt, TrangThai: phaiNop > 0 ? "ChoNop" : "KhongCo", PhaiNop: phaiNop }
  }
  return { GhiNo: ghiNo, ck, NoTienThem: noTienThem || 0, nopTien, PhanBo: phanBoLai(cu.PhanBo, tongCu, tongMoi) }
}
