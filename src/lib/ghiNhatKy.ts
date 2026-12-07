// Ghi thao tác SỬA / XOÁ kèm một dòng NHẬT KÝ THAY ĐỔI trong CÙNG một batch.
// Logic thuần + lý do: functions/src/nhatKyLogic.ts.
//
// Cùng batch = cùng thành hoặc cùng hỏng; firestore.rules còn bắt buộc bản ghi
// sửa mang `NhatKyId` trỏ tới dòng nhật ký có mặt sau lần ghi (existsAfter),
// nên không có đường sửa nào từ app mà không để lại vết. Mất mạng: batch nằm
// chờ trong hàng đợi offline như mọi lần ghi khác.
import { collection, doc, serverTimestamp, writeBatch, type WriteBatch } from 'firebase/firestore'
import { auth } from './auth'
import { db } from './firebase'
import { dungDongNhatKy, maNhatKyXoa, soSanh, type DongThayDoi, type HanhDongNK } from '../../functions/src/nhatKyLogic'

export interface ThongTinNK {
  hanhDong: HanhDongNK
  /** Một câu ngắn: "Sửa khách hàng", "Ngưng sản phẩm"... */
  moTa: string
  ten?: string | null
  /** Bản ghi TRƯỚC khi sửa (từ listener đang có) — để biết đổi từ gì. */
  truoc?: object | null
  lyDo?: string | null
  /** Tự ghi danh sách thay đổi thay vì so `truoc` với dữ liệu ghi. */
  thayDoi?: DongThayDoi[]
}

/** Thêm dòng nhật ký vào batch có sẵn. Trả mã dòng (gắn vào `NhatKyId` của bản ghi sửa). */
export function themNhatKy(b: WriteBatch, boSuuTap: string, ma: string, duLieu: Record<string, unknown>, nk: ThongTinNK, toanBo = false, maCoDinh?: string): string {
  const vet = maCoDinh ? doc(db, 'NhatKyThayDoi', maCoDinh) : doc(collection(db, 'NhatKyThayDoi'))
  b.set(vet, {
    ...dungDongNhatKy({
      NguoiSua: auth.currentUser?.uid ?? '',
      HanhDong: nk.hanhDong,
      BoSuuTap: boSuuTap,
      MaDoiTuong: ma,
      TenDoiTuong: nk.ten,
      MoTa: nk.moTa,
      ThayDoi: nk.thayDoi ?? soSanh(nk.truoc as Record<string, unknown> | null | undefined, duLieu, toanBo),
      LyDo: nk.lyDo,
      Nguon: 'app',
    }),
    ThoiGian: serverTimestamp(),
  })
  return vet.id
}

/**
 * Thay cho updateDoc / setDoc ở mọi chỗ SỬA cái đã có.
 * kieu: 'update' (updateDoc) · 'set' (ghi đè cả bản ghi) · 'merge' (setDoc merge).
 */
export async function suaKemNhatKy(boSuuTap: string, ma: string, kieu: 'update' | 'set' | 'merge', duLieu: Record<string, unknown>, nk: ThongTinNK): Promise<void> {
  const b = writeBatch(db)
  const ref = doc(db, boSuuTap, ma)
  const vetId = themNhatKy(b, boSuuTap, ma, duLieu, nk, kieu === 'set')
  const d = { ...duLieu, NhatKyId: vetId }
  if (kieu === 'update') b.update(ref, d)
  else b.set(ref, d, kieu === 'merge' ? { merge: true } : {})
  await b.commit()
}

/** Xoá kèm nhật ký (mã cố định xoa-<BoSuuTap>-<id> — rules kiểm). Ghi lại toàn bộ bản ghi bị xoá. */
export async function xoaKemNhatKy(boSuuTap: string, ma: string, truoc: object, nk: Omit<ThongTinNK, 'hanhDong' | 'truoc' | 'thayDoi'>): Promise<void> {
  const b = writeBatch(db)
  themNhatKy(b, boSuuTap, ma, {}, { ...nk, hanhDong: 'xoa', thayDoi: soSanh(truoc as Record<string, unknown>, {}, true) }, true, maNhatKyXoa(boSuuTap, ma))
  b.delete(doc(db, boSuuTap, ma))
  await b.commit()
}
