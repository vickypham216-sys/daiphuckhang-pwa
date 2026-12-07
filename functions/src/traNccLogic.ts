// Tiền trả nhà cung cấp (07/12/2026, theo Mia) — phép tính thuần, để test.
//
// Trước ngày này phiếu nhập chỉ cộng hàng / vỏ, không để lại dấu tiền nào:
// két vơi thật mà sổ quỹ không biết → mọi lần kiểm quỹ sau một đợt trả NCC
// báo THIẾU đúng bằng số đã trả, lẫn với thiếu hụt thật.
//
// Hai đường tiền ra:
//   - Trả NGAY lúc nhập: PhieuNhap.TraTienMat / TraChuyenKhoan.
//   - Trả SAU: collection TraNCC (app ghi, rules kiểm — Admin).
// CHỈ Admin ghi tiền (cùng luật với chi phí). Thủ kho nhập = ghi nợ hết.
// Công nợ NCC KHÔNG lưu: = nợ đầu kỳ + Σ tiền hàng nhập − Σ đã trả.

export interface TraTien { TraTienMat: number; TraChuyenKhoan: number }

const soTien = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 10_000_000_000;

/** Đọc tiền trả lúc nhập từ app. Thiếu = 0. Không phải Admin mà có tiền → lỗi. */
export function docTraTien(x: { TraTienMat?: unknown; TraChuyenKhoan?: unknown } | undefined, laAdmin: boolean): TraTien | string {
  const tm = x?.TraTienMat ?? 0, ck = x?.TraChuyenKhoan ?? 0;
  if (!soTien(tm) || !soTien(ck)) return "Số tiền trả NCC không hợp lệ.";
  if (!laAdmin && (tm as number) + (ck as number) > 0) return "Tài khoản này chưa được giao quyền trả tiền NCC.";
  return { TraTienMat: tm as number, TraChuyenKhoan: ck as number };
}

/** Huỷ phiếu đã ghi trả tiền: chặn — tiền đã ra khỏi két, huỷ phiếu là xoá mất khoản chi. */
export function loiHuyCoTien(cu: { TraTienMat?: number; TraChuyenKhoan?: number }): string | null {
  const da = (cu.TraTienMat ?? 0) + (cu.TraChuyenKhoan ?? 0);
  return da > 0 ? `Phiếu đã ghi trả NCC ${da.toLocaleString("vi-VN")}đ. Admin sửa số đã trả về 0 trước (hoặc ghi lại đúng), rồi mới huỷ.` : null;
}
