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
      { ma: "doigia", ten: "Tăng giá khi giao", mo: "giao giá CAO hơn giá đơn, bắt buộc lý do (giảm giá thì ai giao cũng được) — KHÔNG thuộc Sửa đơn" },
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
      { ma: "sanpham", ten: "Sản phẩm", mo: "thêm, sửa (cả giá), ngưng" },
      { ma: "suagia", ten: "Sửa giá bán", mo: "chỉ sửa giá bán sản phẩm (không sửa tên, đơn vị, vỏ)" },
      { ma: "xe", ten: "Xe", mo: "thêm, sửa, ngưng xe" },
      { ma: "ncc", ten: "Nhà cung cấp", mo: "thêm, sửa, ngưng NCC" },
      { ma: "dmcp", ten: "Danh mục chi phí", mo: "thêm, đổi tên, ngưng nhóm chi phí" },
      { ma: "baocao", ten: "Báo cáo", mo: "doanh thu, khách, tồn kho & vỏ" },
    ],
  },
]

// BỐ CỤC MÀN PHÂN QUYỀN (17/12/2026, Vicky — kiểu KiotViet): mục lớn → nhóm →
// cột Xem / Tạo / Chỉnh sửa / Huỷ / Khác. Chỉ là cách HIỂN THỊ các mã ở trên;
// mỗi mã xuất hiện đúng MỘT lần (test quyenLogic kiểm). `coDinh` = việc ai
// cũng làm được / đi theo chuyến — hiện để người xem hiểu, không tick được.
export type CotQuyen = "xem" | "tao" | "sua" | "huy" | "khac"
export const TEN_COT: Record<CotQuyen, string> = { xem: "Xem", tao: "Tạo", sua: "Chỉnh sửa", huy: "Huỷ / Ngưng", khac: "Khác" }
export interface ONhomPQ { ma: string; cot: CotQuyen; nhan: string; mo?: string }
export interface NhomPQ { ten: string; o: ONhomPQ[]; coDinh?: { cot: CotQuyen; nhan: string; sapCo?: boolean }[] }
export interface PhanPQ { ten: string; mo: string; nhom: NhomPQ[] }
export const BO_CUC_QUYEN: PhanPQ[] = [
  {
    ten: "Đơn hàng", mo: "Đặt hàng, Hoá đơn, Giao hàng, Điều phối",
    nhom: [
      { ten: "Đặt hàng", coDinh: [{ cot: "xem", nhan: "Đơn đặt hàng (mọi nhân viên)" }], o: [
        { ma: "donhang", cot: "tao", nhan: "Đơn đặt hàng", mo: "tạo mới, sao chép" },
        { ma: "suadon", cot: "sua", nhan: "Đơn đặt hàng", mo: "đơn chưa có phiếu giao (kể cả chuyến đang chạy)" },
        { ma: "huydon", cot: "huy", nhan: "Đơn đặt hàng", mo: "chưa xuất kho, kèm lý do" },
      ] },
      { ten: "Hoá đơn", coDinh: [{ cot: "xem", nhan: "Hoá đơn — theo quyền Báo cáo" }], o: [
        { ma: "suahd", cot: "sua", nhan: "Hoá đơn", mo: "sửa số lượng, giá sau khi giao; đã chốt → chênh lệch vào công nợ" },
        { ma: "huyhd", cot: "huy", nhan: "Hoá đơn", mo: "chưa chốt: giao lại; đã chốt: khách trả hàng" },
      ] },
      { ten: "Giao hàng (tài xế, phụ xe)", coDinh: [
        { cot: "tao", nhan: "Phiếu giao, thu tiền — theo chuyến được gán" },
        { cot: "sua", nhan: "Giảm giá khi giao — ai giao cũng được (ghi lý do)" },
        { cot: "khac", nhan: "Tăng giá khi giao — ở Hàng hoá → Thiết lập giá" },
      ], o: [] },
      { ten: "Điều phối", o: [
        { ma: "dieuphoi", cot: "tao", nhan: "Chuyến hàng", mo: "lập chuyến, gán đơn vào xe, chọn tổ xe" },
      ] },
    ],
  },
  {
    // Hàng hoá (17/12/2026, Vicky): gom mọi quyền về giá vào "Thiết lập giá".
    ten: "Hàng hoá", mo: "Danh sách hàng hoá, Thiết lập giá",
    nhom: [
      { ten: "Danh sách hàng hoá", coDinh: [{ cot: "xem", nhan: "Hàng hoá — theo quyền Kho / Báo cáo / Sản phẩm" }], o: [
        { ma: "sanpham", cot: "sua", nhan: "Sản phẩm", mo: "thêm, sửa (cả giá), ngưng bán" },
      ] },
      { ten: "Thiết lập giá", coDinh: [{ cot: "tao", nhan: "Bảng giá theo nhóm khách — sắp có", sapCo: true }], o: [
        { ma: "suagia", cot: "sua", nhan: "Giá bán", mo: "chỉ sửa giá bán, không sửa tên / đơn vị / vỏ" },
        { ma: "doigia", cot: "khac", nhan: "Tăng giá khi giao", mo: "tài xế giao giá CAO hơn giá đơn, bắt buộc lý do (giảm giá thì ai giao cũng được)" },
      ] },
    ],
  },
  {
    ten: "Khách hàng", mo: "Danh sách khách, công nợ đầu kỳ, tất toán vỏ",
    nhom: [
      { ten: "Khách hàng", coDinh: [{ cot: "xem", nhan: "Khách hàng (mọi nhân viên)" }], o: [
        { ma: "khach", cot: "tao", nhan: "Khách hàng", mo: "cả trong form lên đơn" },
        { ma: "suakhach", cot: "sua", nhan: "Khách hàng", mo: "tên, SĐT, địa chỉ, ghi chú" },
        { ma: "ngungkhach", cot: "huy", nhan: "Ngưng / dùng lại khách" },
        { ma: "dauky", cot: "khac", nhan: "Nhập công nợ đầu kỳ", mo: "dán Excel nợ tiền, nợ vỏ" },
        { ma: "tattoanvo", cot: "khac", nhan: "Tất toán vỏ", mo: "khách nghỉ: thu vỏ, đền / xoá nợ vỏ" },
      ] },
    ],
  },
  {
    ten: "Kho hàng", mo: "Tồn kho, Kiểm kho, Xuất kho, Xuất huỷ",
    nhom: [
      { ten: "Tồn kho & kiểm kho", o: [
        { ma: "kho", cot: "xem", nhan: "Tồn kho", mo: "cả phiếu nhập, phiếu huỷ, nợ vỏ NCC" },
        { ma: "datton", cot: "tao", nhan: "Phiếu kiểm kho", mo: "đặt tồn đầu kỳ, điều chỉnh sau kiểm" },
      ] },
      { ten: "Xuất kho & chốt chuyến", o: [
        { ma: "xuatkho", cot: "tao", nhan: "Phiếu xuất kho", mo: "xuất lên xe, huỷ phiếu xuất, đếm hàng về" },
      ] },
      { ten: "Xuất huỷ", o: [
        { ma: "xuathuy", cot: "tao", nhan: "Phiếu xuất huỷ", mo: "hàng vỡ, hỏng; vỏ hỏng" },
      ] },
    ],
  },
  {
    ten: "Mua hàng", mo: "Nhập hàng, Nhà cung cấp, Trả tiền NCC",
    nhom: [
      { ten: "Nhập hàng", o: [
        { ma: "nhaphang", cot: "tao", nhan: "Phiếu nhập", mo: "lập, sửa, huỷ phiếu nhập" },
      ] },
      { ten: "Nhà cung cấp", o: [
        { ma: "ncc", cot: "sua", nhan: "Nhà cung cấp", mo: "thêm, sửa, ngưng" },
        { ma: "trancc", cot: "khac", nhan: "Trả tiền NCC", mo: "lúc nhập và trả sau; nợ đầu kỳ NCC" },
      ] },
    ],
  },
  {
    ten: "Sổ quỹ & kế toán", mo: "Sổ quỹ, Chi phí, Nhận tiền, Thu nợ, Kiểm quỹ",
    nhom: [
      { ten: "Sổ sách tiền", o: [
        { ma: "ketoan", cot: "xem", nhan: "Sổ quỹ, công nợ, chi phí, nợ NCC" },
        { ma: "chiphi", cot: "tao", nhan: "Chi phí", mo: "ghi, sửa, xoá khoản chi" },
        { ma: "nhantien", cot: "khac", nhan: "Nhận tiền tài xế", mo: "xác nhận tiền mặt nộp" },
        { ma: "thuno", cot: "khac", nhan: "Thu nợ & xác nhận chuyển khoản" },
        { ma: "kiemquy", cot: "khac", nhan: "Kiểm quỹ", mo: "đếm két, ghi chênh lệch" },
      ] },
    ],
  },
  {
    ten: "Thiết lập", mo: "Xe, Danh mục chi phí",
    nhom: [
      { ten: "Xe", o: [{ ma: "xe", cot: "sua", nhan: "Xe", mo: "thêm, sửa, ngưng" }] },
      { ten: "Danh mục chi phí", o: [{ ma: "dmcp", cot: "sua", nhan: "Nhóm chi phí", mo: "thêm, đổi tên, ngưng" }] },
    ],
  },
  {
    ten: "Phân tích & báo cáo", mo: "Doanh thu, Hoá đơn, Khách, Tồn kho & vỏ",
    nhom: [
      { ten: "Báo cáo", o: [{ ma: "baocao", cot: "xem", nhan: "Báo cáo & danh sách hoá đơn", mo: "doanh thu, khách, tồn kho & vỏ" }] },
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
