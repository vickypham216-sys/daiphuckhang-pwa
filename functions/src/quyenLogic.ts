// PHÂN QUYỀN CHI TIẾT (07/12/2026, theo Mia) — dùng chung app + máy chủ.
//
// BA TẦNG, TẦNG TRÊN ĐÈ TẦNG DƯỚI:
//   1. NguoiDung.Quyen      — quyền riêng của một tài khoản (mảng). Có là dùng.
//   2. VaiTro/{vai trò}.Quyen — mẫu cho cả vai trò (mảng).
//   3. MAC_DINH             — bảng cứng dưới đây = đúng quyền app có TRƯỚC khi
//                             có phân quyền → deploy không ai mất / thêm quyền.
// Admin luôn đủ mọi quyền (chống tự khoá mình ra ngoài).
//
// Quyền CÓ HIỆU LỰC Ở MÁY CHỦ: firestore.rules có coQuyen() theo đúng ba tầng
// và Cloud Functions gọi batBuocQuyen(). Bảng mặc định có BA bản (đây ·
// firestore.rules macDinhQuyen · không có bản thứ ba — functions import file
// này) — scripts/kiemTraQuyen.ts so bản rules với bản này mỗi lần verify.
//
// CHỈ ADMIN, không giao được (người có chúng tự nâng mình lên Admin được, hoặc
// đổi được nơi nhận tiền): Nhân viên, Phân quyền, Nhật ký thay đổi, Tài khoản
// nhận tiền, Số dư đầu kỳ sổ quỹ. Các chỗ đó vẫn kiểm laAdmin().
//
// Vai trò vẫn quyết định: tab "Chuyến của tôi" (tài xế / phụ xe) và mọi việc
// trên đường (giao, thu tiền theo tổ xe) — những luật đó đi theo chuyến, không
// theo bảng quyền.

export type VaiTroNV = "Admin" | "DieuPhoi" | "Sales" | "KeToan" | "ThuKho" | "TaiXe" | "PhuXe"

export interface MucQuyen { ma: string; ten: string; mo: string }
export interface NhomQuyen { ten: string; quyen: MucQuyen[] }

export const NHOM_QUYEN: NhomQuyen[] = [
  {
    ten: "Đơn hàng",
    quyen: [
      { ma: "donhang", ten: "Lên đơn", mo: "tạo đơn mới, sao chép đơn" },
      { ma: "suadon", ten: "Sửa đơn", mo: "sửa đơn chưa giao (chưa gán xe, hoặc đã gán mà chuyến chưa xuất kho)" },
      { ma: "huydon", ten: "Huỷ đơn", mo: "huỷ đơn chưa giao (như trên), kèm lý do" },
    ],
  },
  {
    // Hoá đơn = phiếu giao (17/12/2026, Vicky): sửa / huỷ sau khi đã giao.
    ten: "Hoá đơn",
    quyen: [
      { ma: "suahd", ten: "Sửa hoá đơn", mo: "sửa số lượng, giá (chưa chốt chuyến: cả tiền, vỏ); đã chốt: chênh lệch vào công nợ khách" },
      { ma: "huyhd", ten: "Huỷ hoá đơn", mo: "chưa chốt: đơn quay về chờ giao lại; đã chốt: khách trả hàng (hàng về kho, đảo công nợ)" },
    ],
  },
  {
    ten: "Khách hàng & điều phối",
    quyen: [
      { ma: "khach", ten: "Thêm khách", mo: "thêm khách mới (cả trong form lên đơn)" },
      { ma: "suakhach", ten: "Sửa khách", mo: "sửa tên, SĐT, địa chỉ, ghi chú" },
      { ma: "ngungkhach", ten: "Ngưng / dùng lại khách", mo: "khách không xoá được, chỉ ngưng dùng" },
      { ma: "dieuphoi", ten: "Điều phối", mo: "lập chuyến, gán đơn vào xe, chọn tổ xe" },
      { ma: "doigia", ten: "Tăng giá khi giao", mo: "giao giá CAO hơn giá đơn, bắt buộc lý do (giảm giá thì ai giao cũng được)" },
    ],
  },
  {
    ten: "Kho",
    quyen: [
      { ma: "kho", ten: "Xem kho", mo: "tồn kho, phiếu nhập, phiếu huỷ, nợ vỏ NCC" },
      { ma: "nhaphang", ten: "Nhập hàng", mo: "lập, sửa, huỷ phiếu nhập" },
      { ma: "xuatkho", ten: "Xuất kho & chốt chuyến", mo: "xuất hàng lên xe, huỷ phiếu xuất, đếm hàng về" },
      { ma: "datton", ten: "Đặt tồn / kiểm kho", mo: "đặt tồn đầu kỳ, điều chỉnh sau kiểm kho" },
      { ma: "xuathuy", ten: "Xuất huỷ / vỡ", mo: "ghi hàng vỡ, hỏng, vỏ hỏng" },
    ],
  },
  {
    ten: "Tiền",
    quyen: [
      { ma: "ketoan", ten: "Xem sổ sách tiền", mo: "tab Kế toán: công nợ, sổ quỹ, chi phí, nợ NCC (chỉ xem)" },
      { ma: "nhantien", ten: "Nhận tiền tài xế", mo: "xác nhận tiền mặt tài xế nộp" },
      { ma: "thuno", ten: "Thu nợ & xác nhận chuyển khoản", mo: "thu nợ khách tại văn phòng, xác nhận đã thấy CK" },
      { ma: "chiphi", ten: "Ghi chi phí", mo: "ghi, sửa, xoá khoản chi" },
      { ma: "kiemquy", ten: "Kiểm quỹ", mo: "đếm két, ghi chênh lệch" },
      { ma: "trancc", ten: "Trả tiền NCC", mo: "ghi trả NCC (lúc nhập và trả sau), nợ đầu kỳ NCC" },
      { ma: "dauky", ten: "Nhập công nợ đầu kỳ khách", mo: "dán bảng Excel nợ tiền, nợ vỏ" },
      { ma: "tattoanvo", ten: "Tất toán vỏ", mo: "khách nghỉ: thu vỏ về, đền hoặc xoá nợ vỏ" },
    ],
  },
  {
    ten: "Danh mục & báo cáo",
    quyen: [
      { ma: "sanpham", ten: "Sản phẩm", mo: "thêm, sửa giá, ngưng" },
      { ma: "xe", ten: "Xe", mo: "thêm, sửa, ngưng xe" },
      { ma: "ncc", ten: "Nhà cung cấp", mo: "thêm, sửa, ngưng NCC" },
      { ma: "dmcp", ten: "Danh mục chi phí", mo: "thêm, đổi tên, ngưng nhóm chi phí" },
      { ma: "baocao", ten: "Báo cáo", mo: "doanh thu, khách, tồn kho & vỏ" },
    ],
  },
]

export const MA_QUYEN: string[] = NHOM_QUYEN.flatMap((n) => n.quyen.map((q) => q.ma))

/** Bảng mặc định — ĐÚNG quyền trước 07/12/2026. firestore.rules có bản sao (macDinhQuyen). */
export const MAC_DINH: Record<Exclude<VaiTroNV, "Admin">, string[]> = {
  DieuPhoi: ["donhang", "suadon", "huydon", "khach", "suakhach", "ngungkhach", "dieuphoi"],
  Sales: ["donhang", "suadon", "huydon", "khach", "suakhach", "ngungkhach"],
  KeToan: ["kho", "ketoan", "nhantien", "thuno", "baocao"],
  ThuKho: ["kho", "nhaphang", "xuatkho", "baocao"],
  TaiXe: [],
  PhuXe: [],
}

// TÁCH QUYỀN (14/12/2026, Vicky): "Đơn hàng" → Lên đơn / Sửa đơn / Huỷ đơn;
// "Khách hàng" → Thêm / Sửa / Ngưng. Mảng quyền đã LƯU TRƯỚC ngày tách (không
// có DAU_TACH) mà có mã cũ thì được hiểu là có luôn các mã mới — không ai mất
// quyền khi deploy. Lưu lại ở màn Phân quyền thì mảng có DAU_TACH, từ đó tick
// sao hiểu vậy. firestore.rules coQuyen() làm đúng y như vậy.
export const DAU_TACH = "tachquyen"
export const TACH_TU: Record<string, string[]> = {
  donhang: ["suadon", "huydon"],
  khach: ["suakhach", "ngungkhach"],
}
export function moRongCu(ds: readonly string[]): string[] {
  if (ds.includes(DAU_TACH)) return ds.filter((x) => x !== DAU_TACH)
  return [...ds, ...Object.entries(TACH_TU).flatMap(([cu, moi]) => (ds.includes(cu) ? moi.filter((m) => !ds.includes(m)) : []))]
}

export const VAI_TRO_GIAO_DUOC = Object.keys(MAC_DINH) as Exclude<VaiTroNV, "Admin">[]

export type NguonQuyen = "admin" | "rieng" | "vaitro" | "macdinh" | "khong"

/**
 * Quyền hiệu lực của một tài khoản. `mauVaiTro` = VaiTro/{vai trò}.Quyen nếu có.
 * Tài khoản ngưng → không quyền gì.
 */
export function tinhQuyen(hoSo: { VaiTro?: unknown; TrangThai?: unknown; Quyen?: unknown } | null | undefined, mauVaiTro: unknown): { ds: Set<string>; nguon: NguonQuyen } {
  if (!hoSo || hoSo.TrangThai === "Inactive") return { ds: new Set(), nguon: "khong" }
  if (hoSo.VaiTro === "Admin") return { ds: new Set(MA_QUYEN), nguon: "admin" }
  if (Array.isArray(hoSo.Quyen)) return { ds: new Set(moRongCu(hoSo.Quyen.filter((x): x is string => typeof x === "string"))), nguon: "rieng" }
  if (Array.isArray(mauVaiTro)) return { ds: new Set(moRongCu(mauVaiTro.filter((x): x is string => typeof x === "string"))), nguon: "vaitro" }
  const md = MAC_DINH[hoSo.VaiTro as keyof typeof MAC_DINH]
  return md ? { ds: new Set(md), nguon: "macdinh" } : { ds: new Set(), nguon: "khong" }
}

/** Chuẩn hoá danh sách quyền trước khi lưu: chỉ mã có thật, không trùng, đúng thứ tự bảng, + DAU_TACH. */
export function chuanQuyen(ds: Iterable<string>): string[] {
  const s = new Set(ds)
  return [...MA_QUYEN.filter((m) => s.has(m)), DAU_TACH]
}

export const tenQuyen = (ma: string) => NHOM_QUYEN.flatMap((n) => n.quyen).find((q) => q.ma === ma)?.ten ?? ma

/** Thêm / bỏ quyền → hai dòng nhật ký dễ đọc. */
export function thayDoiQuyen(cu: readonly string[], moi: readonly string[]): { Truong: string; Cu: string; Moi: string }[] {
  cu = moRongCu(cu); moi = moRongCu(moi)
  const them = moi.filter((q) => !cu.includes(q)).map(tenQuyen)
  const bo = cu.filter((q) => !moi.includes(q)).map(tenQuyen)
  const kq: { Truong: string; Cu: string; Moi: string }[] = []
  if (them.length) kq.push({ Truong: "Thêm quyền", Cu: "", Moi: them.join(", ") })
  if (bo.length) kq.push({ Truong: "Bỏ quyền", Cu: bo.join(", "), Moi: "" })
  return kq
}
