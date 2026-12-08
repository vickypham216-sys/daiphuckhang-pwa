// QUY NỢ VỎ NCC RA TIỀN (08/12/2026, Vicky). Dùng chung app + máy chủ.
//
// Nhập 100 bình đầy, trả NCC 90 vỏ → nợ vỏ NCC 10. Cuối tháng KHÔNG trả vỏ mà
// trả TIỀN cho 10 vỏ đó; trả dư vỏ (nợ âm) thì NCC trả lại tiền. Giá mỗi vỏ
// NHẬP TAY mỗi lần (theo hoá đơn NCC). Quy HẾT số nợ vỏ đang có → nợ vỏ về 0.
//
// ĐỐI CHIẾU (08/12/2026): nhập thêm "số vỏ theo NCC" (có dấu, như nợ vỏ). Tiền
// tính theo SỐ NCC (là số thật phải trả / được nhận theo hoá đơn); số app và
// độ lệch được lưu lại để truy — lệch thường do quên sửa ô "vỏ trả" khi nhập.
//
// Tiền đi vào CÔNG NỢ NCC (không phải chi phí, không vào lãi lỗ — "vỏ chỉ đếm
// số"): TienVo > 0 = mình nợ NCC thêm; < 0 = trừ vào nợ NCC. Trả tiền thật vẫn
// qua phiếu Trả NCC → sổ quỹ.

export interface YeuCauQuyVo { NCCId: string; DonGia: number; SoVoNCC: number; Ngay: string; GhiChu: string }

export function docYeuCauQuyVo(x: unknown): YeuCauQuyVo | string {
  const d = (x ?? {}) as Record<string, unknown>
  if (typeof d.NCCId !== "string" || !d.NCCId) return "Chọn nhà cung cấp."
  const g = d.DonGia
  if (typeof g !== "number" || !Number.isInteger(g) || g <= 0 || g > 10_000_000) return "Nhập giá mỗi vỏ (theo hoá đơn NCC)."
  const v = d.SoVoNCC
  if (typeof v !== "number" || !Number.isInteger(v) || Math.abs(v) > 1_000_000) return "Nhập số vỏ theo NCC (thiếu hay dư bao nhiêu)."
  if (typeof d.Ngay !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.Ngay)) return "Ngày không hợp lệ."
  const GhiChu = typeof d.GhiChu === "string" ? d.GhiChu.trim().slice(0, 300) : ""
  return { NCCId: d.NCCId, DonGia: g, SoVoNCC: v, Ngay: d.Ngay, GhiChu }
}

/** Số vỏ app, số NCC, lệch (NCC − app) + tiền có dấu theo số NCC. */
export function tinhQuyVo(noVo: number, soVoNcc: number, donGia: number): { SoVo: number; SoVoNCC: number; Lech: number; TienVo: number } | string {
  if (!Number.isInteger(noVo) || !Number.isInteger(soVoNcc)) return "Số vỏ không hợp lệ."
  if (noVo === 0 && soVoNcc === 0) return "Cả app và NCC đều không còn nợ vỏ — không cần quy ra tiền."
  return { SoVo: noVo, SoVoNCC: soVoNcc, Lech: soVoNcc - noVo, TienVo: soVoNcc * donGia }
}
