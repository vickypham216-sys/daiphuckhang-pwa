// Đơn chưa giao được chuyển sang ngày của chuyến mới (31/12/2026, Vicky). Hàm thuần, test: giaoLaiLogic.test.ts.
type D = Record<string, unknown>;

/** Vì sao đơn không dời sang ngày của chuyến được; null = được. */
export function loiDonSangNgay(d: D | undefined, ngayChuyen: string): string | null {
  const ten = String(d?.TenKhach ?? "?");
  if (!d) return "Không tìm thấy đơn.";
  if (!["Moi", "KhongGiao"].includes(String(d.TrangThai)) || (d.TrangThai === "Moi" && d.ChuyenId)) return `Đơn của ${ten} không còn chờ giao. Tải lại rồi thử lại.`;
  if (d.KhongGiaoLai === true) return `Đơn của ${ten} đã bỏ, không giao lại.`;
  if (!(String(d.NgayGiao) < ngayChuyen)) return `Đơn của ${ten} không phải đơn ngày trước.`;
  return null;
}

/** Nội dung đơn mới thay đơn "không giao được": giữ khách, hàng, giá, người bán; bỏ dấu vết chuyến cũ và lần sửa cũ. */
export function donGiaoLai(cu: D, idCu: string, ngay: string, maDon: string): D {
  const giu = ["KhachHangId", "TenKhach", "DiaChi", "SoDienThoai", "GhiChuKhach", "Dong", "GhiChu", "DiemGiao", "GiaoHo", "KenhBanId", "KenhBan", "NguoiNhanDat", "ThanhToanDuKien", "NgayTao", "TaoBoi", "TenNguoiTao"];
  return {
    ...Object.fromEntries(giu.filter((k) => cu[k] !== undefined).map((k) => [k, cu[k]])),
    DongBanDau: cu.Dong, MaDon: maDon, NgayGiao: ngay, NgayGiaoGoc: cu.NgayGiaoGoc ?? cu.NgayGiao, TrangThai: "Moi", ChuyenId: null, XeGan: null, XeDuKien: null,
    GiaoLaiTu: { Id: idCu, MaDon: cu.MaDon ?? null },
  };
}

/**
 * Chuyến lên lịch ngày sau mà tổ xe chạy luôn hôm nay (02/01/2027, Vicky): chuyến về đúng ngày chạy,
 * số chuyến nối tiếp các chuyến hôm nay của xe. null = không phải đổi (đúng ngày, hoặc chuyến ngày trước).
 */
export function chuyenChaySom(c: { Ngay?: unknown }, homNay: string, soHomNay: number[]): { Ngay: string; SoChuyen: number; NgayGoc: string } | null {
  const ngay = String(c.Ngay ?? "");
  if (!(ngay > homNay)) return null;
  return { Ngay: homNay, SoChuyen: Math.max(0, ...soHomNay) + 1, NgayGoc: ngay };
}
