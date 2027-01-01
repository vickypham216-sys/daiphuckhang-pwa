// Cloud Functions — Đại Phúc Khang.
//
// Chỉ những việc BẮT BUỘC chạy ở máy chủ:
//  - Tạo tài khoản cho người khác: tạo ở app sẽ đăng nhập luôn vào tài khoản
//    mới và đá Admin ra. Chỉ Admin SDK tạo được mà không đụng phiên hiện tại.
//  - Đặt lại mật khẩu, khoá tài khoản: chỉ Admin SDK làm được.
//
// Ngưng tài khoản đi qua hàm (không dùng trigger Firestore như MIA): trigger
// cần Eventarc, lần deploy đầu trên project mới hay vướng quyền. Hàm gọi trực
// tiếp thì khoá Auth và ghi hồ sơ trong cùng một lượt.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldPath, type DocumentSnapshot, type QuerySnapshot, getFirestore, FieldValue, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { setGlobalOptions } from "firebase-functions/v2";
import { onCall, HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { kiemTraNhanVienMoi, MAT_KHAU_TOI_THIEU } from "./nhanVienLogic";
import { docTraTien, loiHuyCoTien } from "./traNccLogic";
import { dungDongNhatKy, soSanh } from "./nhatKyLogic";
import { tinhQuyen } from "./quyenLogic";
import { docDongNhap, maNoVo, tinhNhap, tinhSuaNhap, tongTienNhap, type DongNhap, type Kho } from "./khoLogic";
import { apMuon, docDongQuy, docDongTra, gonHang, tinhQuyMuon, tinhTraMuon, type Hang } from "./muonLogic";
import { TEN_VO, VO, gopVo, tongVo, voMap } from "./vo";
import { docYeuCau, tinhTatToan } from "./tatToanVoLogic";
import { docYeuCauQuyVo, tinhQuyVo } from "./quyVoNccLogic";
import { apChinhXuat, chuyenNenTuHuy, congLenXe, docDongXuat, tinhXuat, tinhXuatTuDong, tongTheoSanPham, themVaoXuat, thieuHangDu, type DongXuat } from "./xuatLogic";
import { apDauKy, timKhach, type SoDauKy } from "./dauKyLogic";
import { apPhieuThu, docNgayThu, docPhanBo, kiemTraPhieuThu, tacDongChuyen, type CongNo, type PhieuThuSo } from "./thuNoLogic";
import { donGiaoLai, loiDonSangNgay } from "./giaoLaiLogic";
import { docPhieuHuy, tinhHuy, voDoiTuHuy } from "./huyLogic";
import { dongTheoTon, gopTheoTon, idTon, lapBangTon, type BangTon } from "./tonTheo";
import { apDong, docDongSua, tinhHuySauChot, tinhSuaSauChot, type PhieuSua, type SpMoi } from "./suaHoaDonLogic";
import { ghiDem, nhanTien } from "./nhanTienLogic";
import { boCoc, chenhCongNo, coTinhCoc } from "./boCocVoLogic";
import { NOI_CO_KHACH, dienKhach, gopCongNo, loiGopKhach } from "./gopKhachLogic";
import { chiaNopBu, type ChuyenThieu, type PhanBu } from "./nopBuLogic";
import { tinhSuaThu, type NopTien, type PhanBoThu } from "./suaThuLogic";
import { TEN_TAI_KHO, XE_KHO, chuanSoVAT, docBanKho, docCanVAT, docNgayBan, doiKhoKhiSua, idQuay, lapBanKho, nopTienQuay, tinhHuyBanKho, type SpBan } from "./banKhoLogic";
import { GIA_COC_MAC_DINH, coGiamGia, coGiaoThieu, coTangGia, kiemTraPhieuGiao, tienCoc, tienHang, type DongGiao, type VoGiao } from "./giaoLogic";
import { buXeAm, tinhDoHangXe, batBuocDem, chenhLech, cong, congNoTuPhieu, soPhaiCo, type PhieuTinh, type TheoSp } from "./ketThucLogic";

initializeApp();
/** Bảng tồn chung (tonTheo.ts): đọc cả danh mục sản phẩm (ít dòng) trong transaction. */
async function docBangTon(tx: Transaction): Promise<BangTon> {
  const s = await tx.get(db().collection("SanPham"));
  return lapBangTon(s.docs.map((d) => ({ id: d.id, TonTheo: d.data().TonTheo })));
}
const loiTonChung = (ten: string) => `${ten} dùng chung tồn với sản phẩm gốc — nhập / điều chỉnh / huỷ trên sản phẩm gốc.`;

setGlobalOptions({ region: "asia-southeast1", maxInstances: 5 });

const db = () => getFirestore();

/** Nhật ký thay đổi (xem nhatKyLogic.ts). Trong transaction nếu có — cùng thành / cùng hỏng. */
function ghiNhatKy(tx: Transaction | null, d: Omit<Parameters<typeof dungDongNhatKy>[0], "Nguon">) {
  const ref = db().collection("NhatKyThayDoi").doc();
  const v = { ...dungDongNhatKy({ ...d, Nguon: "maychu" }), ThoiGian: FieldValue.serverTimestamp() };
  return tx ? tx.set(ref, v) : ref.set(v);
}

/** Chỉ Admin đang hoạt động mới đi tiếp. Trả uid Admin. */
async function batBuocLaAdmin(req: CallableRequest): Promise<string> {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  if (hs?.VaiTro !== "Admin" || hs?.TrangThai === "Inactive") {
    throw new HttpsError("permission-denied", "Chỉ Admin mới làm được việc này.");
  }
  return uid;
}

/**
 * Người gọi phải đang hoạt động và có quyền `ma` (ba tầng — quyenLogic.ts).
 * Trả thêm `coQuyen` để hỏi các quyền khác trong cùng lần gọi.
 */
async function batBuocQuyen(req: CallableRequest, ma: string): Promise<{ uid: string; HoTen: string; VaiTro: string; coQuyen: (m: string) => boolean }> {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  const mau = hs?.VaiTro && hs.VaiTro !== "Admin" && !Array.isArray(hs.Quyen)
    ? (await db().collection("VaiTro").doc(String(hs.VaiTro)).get()).data()?.Quyen
    : null;
  const q = tinhQuyen(hs, mau);
  if (!q.ds.has(ma)) throw new HttpsError("permission-denied", "Tài khoản này chưa được giao việc này — nhờ Admin cấp quyền.");
  return { uid, HoTen: String(hs?.HoTen ?? ""), VaiTro: String(hs?.VaiTro ?? ""), coQuyen: (m) => q.ds.has(m) };
}

const laNgay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function layUid(v: unknown): string {
  if (typeof v !== "string" || !/^[A-Za-z0-9]{10,128}$/.test(v)) {
    throw new HttpsError("invalid-argument", "Mã nhân viên không hợp lệ.");
  }
  return v;
}

export const taoNhanVien = onCall(async (req) => {
  const uidAdmin = await batBuocLaAdmin(req);
  const nv = kiemTraNhanVienMoi(req.data);
  if (typeof nv === "string") throw new HttpsError("invalid-argument", nv);

  let uid: string;
  try {
    uid = (await getAuth().createUser({ email: nv.email, password: nv.matKhau, displayName: nv.HoTen })).uid;
  } catch (err) {
    const ma = (err as { code?: string }).code;
    if (ma === "auth/email-already-exists")
      throw new HttpsError("already-exists", `${nv.dangNhap} đã có tài khoản rồi.`);
    if (ma === "auth/invalid-email") throw new HttpsError("invalid-argument", `Không dùng được: ${nv.dangNhap}`);
    if (ma === "auth/invalid-password") throw new HttpsError("invalid-argument", "Mật khẩu không hợp lệ.");
    throw new HttpsError("internal", "Không tạo được tài khoản.");
  }

  // Hồ sơ PHẢI có ID = uid. Hỏng bước này thì xoá tài khoản vừa tạo, không
  // để tài khoản "mồ côi" (đăng nhập được mà app không nhận).
  try {
    await db().collection("NguoiDung").doc(uid).set({
      HoTen: nv.HoTen,
      VaiTro: nv.VaiTro,
      TrangThai: "Active",
      DangNhap: nv.email,
      SoDienThoai: nv.SoDienThoai,
      TaoLuc: FieldValue.serverTimestamp(),
      TaoBoi: uidAdmin,
    });
  } catch {
    await getAuth().deleteUser(uid).catch(() => {});
    throw new HttpsError("internal", "Không tạo được hồ sơ, đã huỷ tài khoản. Thử lại.");
  }
  return { uid };
});

export const datLaiMatKhau = onCall(async (req) => {
  const uidAdmin = await batBuocLaAdmin(req);
  const uid = layUid(req.data?.uid);
  const matKhau = req.data?.matKhau;
  if (typeof matKhau !== "string" || matKhau.length < MAT_KHAU_TOI_THIEU) {
    throw new HttpsError("invalid-argument", `Mật khẩu phải từ ${MAT_KHAU_TOI_THIEU} ký tự trở lên.`);
  }
  try {
    await getAuth().updateUser(uid, { password: matKhau });
  } catch {
    throw new HttpsError("not-found", "Không tìm thấy tài khoản đăng nhập của nhân viên này.");
  }
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  await ghiNhatKy(null, { NguoiSua: uidAdmin, HanhDong: "datlai", BoSuuTap: "NguoiDung", MaDoiTuong: uid, TenDoiTuong: String(hs?.HoTen ?? ""), MoTa: "Đặt lại mật khẩu" });
  return { ok: true };
});

export const doiTrangThaiNhanVien = onCall(async (req) => {
  const uidAdmin = await batBuocLaAdmin(req);
  const uid = layUid(req.data?.uid);
  const ngung = req.data?.ngung === true;
  if (uid === uidAdmin && ngung) {
    throw new HttpsError("failed-precondition", "Không tự ngưng tài khoản của chính mình được.");
  }
  const ref = db().collection("NguoiDung").doc(uid);
  const hs = await ref.get();
  if (!hs.exists) throw new HttpsError("not-found", "Không tìm thấy nhân viên.");

  // Khoá Auth TRƯỚC: lỡ ghi hồ sơ hỏng thì người đó vẫn đã bị chặn đăng nhập.
  try {
    await getAuth().updateUser(uid, { disabled: ngung });
    if (ngung) await getAuth().revokeRefreshTokens(uid);
  } catch {
    // Hồ sơ không có tài khoản Auth (nhập tay) — rules vẫn chặn theo TrangThai.
  }
  const tt = ngung ? "Inactive" : "Active";
  await ref.update({ TrangThai: tt });
  await ghiNhatKy(null, { NguoiSua: uidAdmin, HanhDong: "trangthai", BoSuuTap: "NguoiDung", MaDoiTuong: uid, TenDoiTuong: String(hs.data()?.HoTen ?? ""),
    MoTa: ngung ? "Ngưng tài khoản nhân viên" : "Mở lại tài khoản nhân viên", ThayDoi: soSanh(hs.data(), { TrangThai: tt }) });
  return { ok: true };
});

// ── KHO ──────────────────────────────────────────────────────────────────
// Tồn kho / vỏ / nợ vỏ NCC chỉ máy chủ ghi. Xem khoLogic.ts.

// ── VỎ CHUNG (07/12/2026, xem vo.ts) ─────────────────────────────────────
// Kho vỏ rỗng: TonKho/VO.VoRong. Dữ liệu cũ còn VoRong ở TonKho/{sp} → đọc
// thì cộng hết, ghi thì dồn về TonKho/VO và đặt các chỗ cũ về 0.
// Nợ vỏ NCC: NoVoNCC/{ncc}__VO. Tài liệu cũ {ncc}__{sp} → cộng dồn rồi xoá.
// (Phải ĐỌC hết trước khi GHI trong transaction.)

interface SoVoKho { tong: number; cu: DocumentReference[] }
async function docVoKho(tx: Transaction): Promise<SoVoKho> {
  const snap = await tx.get(db().collection("TonKho"));
  let tong = 0;
  const cu: DocumentReference[] = [];
  for (const d of snap.docs) {
    const v = Number(d.data().VoRong ?? 0);
    tong += v;
    if (d.id !== VO && v !== 0) cu.push(d.ref);
  }
  return { tong, cu };
}
function ghiVoKho(tx: Transaction, k: SoVoKho, so: number) {
  if (so === k.tong && k.cu.length === 0) return;
  tx.set(db().collection("TonKho").doc(VO), { SanPhamId: VO, Ten: TEN_VO, CoVo: true, VoRong: so, CapNhat: FieldValue.serverTimestamp() }, { merge: true });
  for (const r of k.cu) tx.set(r, { VoRong: 0 }, { merge: true });
}

interface SoNoVoNcc { tong: number; cu: DocumentReference[] }
async function docNoVoNcc(tx: Transaction, nccIds: string[]): Promise<Record<string, SoNoVoNcc>> {
  const kq: Record<string, SoNoVoNcc> = {};
  for (const id of new Set(nccIds)) {
    const snap = await tx.get(db().collection("NoVoNCC").where("NCCId", "==", id));
    kq[id] = { tong: snap.docs.reduce((s, d) => s + Number(d.data().SoVo ?? 0), 0), cu: snap.docs.filter((d) => d.id !== maNoVo(id)).map((d) => d.ref) };
  }
  return kq;
}
function ghiNoVoNcc(tx: Transaction, nccId: string, tenNcc: string, k: SoNoVoNcc, so: number) {
  if (so === k.tong && k.cu.length === 0) return;
  tx.set(db().collection("NoVoNCC").doc(maNoVo(nccId)), { NCCId: nccId, TenNCC: tenNcc, SanPhamId: VO, Ten: TEN_VO, SoVo: so, CapNhat: FieldValue.serverTimestamp() });
  for (const r of k.cu) tx.delete(r);
}

// Sổ hàng đang mượn NCC (muonLogic.ts). Ghi đè cả tài liệu để khoá về 0 mất hẳn.
async function docMuon(tx: Transaction, nccIds: string[]): Promise<Record<string, Hang>> {
  const ids = [...new Set(nccIds)];
  const s = await Promise.all(ids.map((id) => tx.get(db().collection("HangMuonNCC").doc(id))));
  return Object.fromEntries(ids.map((id, i) => [id, (s[i].data()?.Hang ?? {}) as Hang]));
}
function ghiMuon(tx: Transaction, nccId: string, tenNcc: string, cu: Hang, moi: Hang) {
  if (JSON.stringify(gonHang(cu)) === JSON.stringify(moi)) return;
  tx.set(db().collection("HangMuonNCC").doc(nccId), { NCCId: nccId, TenNCC: tenNcc, Hang: moi, CapNhat: FieldValue.serverTimestamp() });
}
/** Phiếu toàn hàng mượn thì không có tiền trả NCC. */
const chanTienMuon = (dong: DongNhap[], tra: { TraTienMat: number; TraChuyenKhoan: number }) => {
  if (dong.every((d) => d.Muon) && tra.TraTienMat + tra.TraChuyenKhoan > 0)
    throw new HttpsError("failed-precondition", "Phiếu chỉ có hàng mượn — không ghi tiền trả NCC. Đưa số đã trả về 0.");
};

/**
 * Nhập hàng từ nhà cung cấp. Một transaction: đọc tồn + nợ vỏ, kiểm tra đủ
 * vỏ rỗng để trả NCC, ghi phiếu + tồn mới + nợ vỏ mới. Hai thủ kho nhập cùng
 * lúc thì Firestore chạy lại transaction, không cộng sai.
 */
export const nhapHang = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhaphang");
  const nccId = req.data?.NCCId;
  if (typeof nccId !== "string" || !nccId) throw new HttpsError("invalid-argument", "Chưa chọn nhà cung cấp.");
  const ngay = req.data?.Ngay;
  if (!laNgay(ngay)) throw new HttpsError("invalid-argument", "Ngày nhập không hợp lệ.");
  const dong = docDongNhap(req.data?.Dong);
  if (typeof dong === "string") throw new HttpsError("invalid-argument", dong);
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  // Tiền trả NCC ngay lúc nhập (07/12/2026): chỉ Admin; Thủ kho = ghi nợ hết.
  const tra = docTraTien(req.data, nguoi.coQuyen("trancc"));
  if (typeof tra === "string") throw new HttpsError("invalid-argument", tra);
  chanTienMuon(dong, tra);

  const refPhieu = db().collection("PhieuNhap").doc();
  await db().runTransaction(async (tx) => {
    const ncc = await tx.get(db().collection("NhaCungCap").doc(nccId));
    if (!ncc.exists || ncc.data()?.TrangThai === "Inactive") throw new HttpsError("not-found", "Nhà cung cấp không tồn tại hoặc đã ngưng.");
    // Sản phẩm phải có thật; lấy CoVo từ danh mục, không tin app.
    const sp = await Promise.all(dong.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId))));
    sp.forEach((s, i) => {
      if (!s.exists) throw new HttpsError("not-found", `Không tìm thấy sản phẩm ${dong[i].Ten}.`);
      dong[i].CoVo = s.data()?.CoVo === true;
      dong[i].Ten = String(s.data()?.Ten ?? dong[i].Ten);
      if (s.data()?.TonTheo) throw new HttpsError("invalid-argument", loiTonChung(dong[i].Ten));
      if (!dong[i].CoVo && dong[i].VoTra > 0) throw new HttpsError("invalid-argument", `${dong[i].Ten} không có vỏ.`);
    });
    const refTon = dong.map((d) => db().collection("TonKho").doc(d.SanPhamId));
    const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
    const vo = await docVoKho(tx);
    const no = await docNoVoNcc(tx, [nccId]);
    const kho: Kho = { Day: Object.fromEntries(dong.map((d, i) => [d.SanPhamId, snapTon[i].data()?.Day ?? 0])), Vo: vo.tong, NoVo: { [nccId]: no[nccId].tong } };
    const kq = tinhNhap(dong, nccId, kho);
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    const muon = await docMuon(tx, [nccId]);
    const muonMoi = apMuon(muon, [{ NCCId: nccId, Dong: dong, dau: 1 }]);
    if (typeof muonMoi === "string") throw new HttpsError("failed-precondition", muonMoi);

    const tenNcc = String(ncc.data()?.Ten ?? "");
    const nyl=req.data?.NylId;
    if(nyl!==undefined){
      if(req.data.TongNyl!==undefined && (!Number.isSafeInteger(req.data.TongNyl)||req.data.TongNyl!==tongTienNhap(dong))) throw new HttpsError("invalid-argument","Tổng phiếu Zalo không khớp.");
      const draft=thBox().doc(thId(nyl));
      const so=String(req.data.SoPhieuNyl??"").trim().toUpperCase();
      const source=await tx.get(draft);
      if(!so||so.length>80||source.data()?.status!=="cho") throw new HttpsError("failed-precondition","Số phiếu trống hoặc nháp đã xử lý");
      const idx=db().collection("SoNhapTanHoa").doc(thHash(JSON.stringify([nccId,so])));
      if((await tx.get(idx)).exists) throw new HttpsError("already-exists","Trùng số phiếu Zalo của nhà cung cấp");
      if(req.data.QuyDoi!==undefined){
        let plans;
        try{plans=qdPlan(nccId,JSON.parse(source.get("rows")),req.data.QuyDoi,dong);}
        catch(e){throw new HttpsError("invalid-argument",e instanceof Error?e.message:"Kiểm tra quy đổi");}
        const entries=[...plans].map(([key,v])=>({...v,ref:qdBox().doc(thHash(key))}));
        const current=await Promise.all(entries.map(x=>tx.get(x.ref)));
        entries.forEach(({id,prev,row,ref},i)=>{
          const old=current[i].data();
          if(old?.product===id)return;
          if((old?.version??"")!==prev)throw new HttpsError("aborted","Quy đổi vừa thay đổi. Mở lại phiếu để đối chiếu.");
          const prod=sp.find(x=>x.id===id);
          if(!prod||prod.get("TrangThai")==="Inactive")throw new HttpsError("failed-precondition","Sản phẩm đã ngừng.");
          tx.set(ref,{ncc:nccId,supplier:tenNcc,name:row[0],unit:row[1],code:row[4]??"",product:id,title:prod.get("Ten")??id,version:refPhieu.id,uid:nguoi.uid,updated:Date.now()});
        });
      }
      tx.create(idx,{phieu:refPhieu.id});
      tx.update(draft,{status:"nhap",phieu:refPhieu.id,so});
    }
    tx.set(refPhieu, {
      ...(nyl ? {NylId:nyl,SoPhieuNyl:req.data.SoPhieuNyl}:{}),
      Ngay: ngay, NCCId: nccId, TenNCC: tenNcc, Dong: dong, TongTien: tongTienNhap(dong), ...tra,
      GhiChu: ghiChu || null, TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp(),
    });
    dong.forEach((d, i) => tx.set(refTon[i], { SanPhamId: d.SanPhamId, Ten: d.Ten, CoVo: d.CoVo, Day: kq.Day[d.SanPhamId], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    ghiVoKho(tx, vo, kq.Vo);
    ghiNoVoNcc(tx, nccId, tenNcc, no[nccId], kq.NoVo[nccId] ?? no[nccId].tong);
    ghiMuon(tx, nccId, tenNcc, muon[nccId], muonMoi[nccId]);
  });
  return { id: refPhieu.id };
});

/** Thủ kho sửa/huỷ phiếu mình nhập trong bao lâu (Admin: không giới hạn). */
const THU_KHO_SUA_TRONG_MS = 7 * 24 * 3600 * 1000;

/**
 * Sửa hoặc huỷ phiếu nhập nhập sai (Admin; Thủ kho trong 7 ngày kể từ lúc
 * tạo). Một transaction: đảo phiếu cũ rồi áp phiếu mới lên tồn + nợ vỏ NCC.
 * Bắt buộc lý do; bản cũ chép sang PhieuNhapSua để còn vết. Huỷ = xoá phiếu
 * (báo cáo XNT tự bỏ qua) + vết. Chặn nếu hàng của phiếu đã xuất đi.
 */
export const suaPhieuNhap = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhaphang");
  const phieuId = req.data?.PhieuId;
  if (typeof phieuId !== "string" || !phieuId) throw new HttpsError("invalid-argument", "Thiếu phiếu nhập.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do sửa / huỷ phiếu.");
  const huy = req.data?.Huy === true;
  let moi: { NCCId: string; Ngay: string; Dong: DongNhap[]; GhiChu: string } | null = null;
  if (!huy) {
    const nccId = req.data?.NCCId;
    if (typeof nccId !== "string" || !nccId) throw new HttpsError("invalid-argument", "Chưa chọn nhà cung cấp.");
    const ngay = req.data?.Ngay;
    if (!laNgay(ngay)) throw new HttpsError("invalid-argument", "Ngày nhập không hợp lệ.");
    const dong = docDongNhap(req.data?.Dong);
    if (typeof dong === "string") throw new HttpsError("invalid-argument", dong);
    moi = { NCCId: nccId, Ngay: ngay, Dong: dong, GhiChu: typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "" };
  }
  const laAdmin = nguoi.VaiTro === "Admin";
  // Tiền đã trả: người có quyền trả NCC gửi thì ghi theo số mới; người khác sửa thì GIỮ số cũ.
  const coTra = nguoi.coQuyen("trancc") && !huy && (req.data?.TraTienMat !== undefined || req.data?.TraChuyenKhoan !== undefined);
  const traMoi = coTra ? docTraTien(req.data, true) : null;
  if (typeof traMoi === "string") throw new HttpsError("invalid-argument", traMoi);

  await db().runTransaction(async (tx) => {
    const refPhieu = db().collection("PhieuNhap").doc(phieuId);
    const p = await tx.get(refPhieu);
    if (!p.exists) throw new HttpsError("not-found", "Phiếu nhập không còn (có thể đã huỷ).");
    const cu = p.data()!;
    if (huy) { const l = loiHuyCoTien(cu); if (l) throw new HttpsError("failed-precondition", l); }
    const tra = traMoi ?? { TraTienMat: cu.TraTienMat ?? 0, TraChuyenKhoan: cu.TraChuyenKhoan ?? 0 };
    if (!laAdmin) {
      // Phiếu cũ (trước khi có tính năng) không có TaoLuc → tính theo ngày nhập.
      const tao = cu.TaoLuc?.toMillis?.() ?? (laNgay(cu.Ngay) ? Date.parse(cu.Ngay + "T00:00:00+07:00") : 0);
      if (Date.now() - tao > THU_KHO_SUA_TRONG_MS) throw new HttpsError("permission-denied", "Phiếu đã quá 7 ngày — nhờ Admin sửa.");
    }
    let tenNcc = String(cu.TenNCC ?? "");
    if (moi) {
      const ncc = await tx.get(db().collection("NhaCungCap").doc(moi.NCCId));
      if (!ncc.exists) throw new HttpsError("not-found", "Nhà cung cấp không tồn tại.");
      if (ncc.data()?.TrangThai === "Inactive" && moi.NCCId !== cu.NCCId) throw new HttpsError("failed-precondition", "Nhà cung cấp đã ngưng.");
      tenNcc = String(ncc.data()?.Ten ?? "");
      const sp = await Promise.all(moi.Dong.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId))));
      sp.forEach((s, i) => {
        const d = moi!.Dong[i];
        if (!s.exists) throw new HttpsError("not-found", `Không tìm thấy sản phẩm ${d.Ten}.`);
        d.CoVo = s.data()?.CoVo === true;
        d.Ten = String(s.data()?.Ten ?? d.Ten);
        if (s.data()?.TonTheo && !((cu.Dong ?? []) as DongNhap[]).some((x) => x.SanPhamId === d.SanPhamId)) throw new HttpsError("invalid-argument", loiTonChung(d.Ten));
        if (!d.CoVo && d.VoTra > 0) throw new HttpsError("invalid-argument", `${d.Ten} không có vỏ.`);
      });
    }
    const dongCu = (cu.Dong ?? []) as DongNhap[];
    const spIds = [...new Set([...dongCu, ...(moi?.Dong ?? [])].map((d) => d.SanPhamId))];
    const nccIds = [...new Set([cu.NCCId as string, ...(moi ? [moi.NCCId] : [])])];
    const snapTon = await Promise.all(spIds.map((id) => tx.get(db().collection("TonKho").doc(id))));
    const vo = await docVoKho(tx);
    const no = await docNoVoNcc(tx, nccIds);
    const kho: Kho = {
      Day: Object.fromEntries(spIds.map((id, i) => [id, snapTon[i].data()?.Day ?? 0])),
      Vo: vo.tong, NoVo: Object.fromEntries(nccIds.map((id) => [id, no[id].tong])),
    };
    if (moi) chanTienMuon(moi.Dong, tra);
    const kq = tinhSuaNhap({ NCCId: cu.NCCId, Dong: dongCu }, moi && { NCCId: moi.NCCId, Dong: moi.Dong }, kho);
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    const muon = await docMuon(tx, nccIds);
    const muonMoi = apMuon(muon, [{ NCCId: cu.NCCId, Dong: dongCu, dau: -1 }, ...(moi ? [{ NCCId: moi.NCCId, Dong: moi.Dong, dau: 1 as const }] : [])]);
    if (typeof muonMoi === "string") throw new HttpsError("failed-precondition", muonMoi);

    for (const [id, n] of Object.entries(kq.Day))
      tx.set(db().collection("TonKho").doc(id), { Day: n, CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    ghiVoKho(tx, vo, kq.Vo);
    for (const id of nccIds) {
      const ten = id === moi?.NCCId ? tenNcc : String(cu.TenNCC ?? "");
      ghiNoVoNcc(tx, id, ten, no[id], kq.NoVo[id] ?? no[id].tong);
      ghiMuon(tx, id, ten, muon[id], muonMoi[id]);
    }
    tx.set(db().collection("PhieuNhapSua").doc(), {
      PhieuId: phieuId, Loai: huy ? "Huy" : "Sua", Truoc: cu,
      Sau: moi ? { NCCId: moi.NCCId, TenNCC: tenNcc, Ngay: moi.Ngay, Dong: moi.Dong, TongTien: tongTienNhap(moi.Dong), ...tra, GhiChu: moi.GhiChu || null } : null,
      LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
    });
    const sauNK = moi ? { NCCId: moi.NCCId, TenNCC: tenNcc, Ngay: moi.Ngay, Dong: moi.Dong, TongTien: tongTienNhap(moi.Dong), ...tra, GhiChu: moi.GhiChu || null } : {};
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: huy ? "huy" : "sua", BoSuuTap: "PhieuNhap", MaDoiTuong: phieuId,
      TenDoiTuong: `${String(cu.TenNCC ?? "")} · ${String(cu.Ngay ?? "")}`, MoTa: huy ? "Huỷ phiếu nhập" : "Sửa phiếu nhập",
      ThayDoi: soSanh(cu, sauNK, huy), LyDo: lyDo });
    if (moi)
      tx.update(refPhieu, {
        NCCId: moi.NCCId, TenNCC: tenNcc, Ngay: moi.Ngay, Dong: moi.Dong, TongTien: tongTienNhap(moi.Dong), ...tra, GhiChu: moi.GhiChu || null,
        SoLanSua: FieldValue.increment(1), SuaLuc: FieldValue.serverTimestamp(), TenNguoiSua: nguoi.HoTen, LyDoSua: lyDo,
      });
    else tx.delete(refPhieu);
  });
  return { ok: true };
});

/**
 * Đặt tồn đầu kỳ / điều chỉnh sau kiểm kho (Admin). Ghi vết từ số nào sang số
 * nào, ai, vì sao — không có vết thì sau này không truy được sai lệch.
 */
/**
 * Gộp tồn cũ của hàng tồn chung (17/12/2026): hàng KM trước đây có TonKho riêng
 * (nhập / đặt tồn riêng). Chuyển hết số đó sang sản phẩm gốc, KM về 0 — một
 * transaction, ghi DieuChinhTon cả hai dòng + nhật ký. Tổng hàng không đổi.
 */
export const gopTonChung = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "datton");
  const spId = req.data?.SanPhamId;
  if (typeof spId !== "string" || !spId) throw new HttpsError("invalid-argument", "Thiếu sản phẩm.");
  return db().runTransaction(async (tx) => {
    const bang = await docBangTon(tx);
    const gocId = bang[spId];
    if (!gocId) throw new HttpsError("failed-precondition", "Sản phẩm này chưa đặt \"Dùng chung tồn với\" sản phẩm gốc.");
    const refKm = db().collection("TonKho").doc(spId), refGoc = db().collection("TonKho").doc(gocId);
    const [km, goc, spKm, spGoc] = await Promise.all([tx.get(refKm), tx.get(refGoc),
      tx.get(db().collection("SanPham").doc(spId)), tx.get(db().collection("SanPham").doc(gocId))]);
    const n = Number(km.data()?.Day ?? 0);
    if (!n) return { gop: 0 };
    const tenKm = String(spKm.data()?.Ten ?? spId), tenGoc = String(spGoc.data()?.Ten ?? gocId);
    const truocGoc = Number(goc.data()?.Day ?? 0);
    const luc = FieldValue.serverTimestamp();
    const lyDo = `Gộp tồn ${tenKm} vào ${tenGoc} (tồn chung)`;
    tx.set(refKm, { Day: 0, CapNhat: luc }, { merge: true });
    tx.set(refGoc, { SanPhamId: gocId, Ten: tenGoc, CoVo: spGoc.data()?.CoVo === true, Day: truocGoc + n, CapNhat: luc }, { merge: true });
    for (const [id, ten, truoc, sau] of [[spId, tenKm, n, 0], [gocId, tenGoc, truocGoc, truocGoc + n]] as const) {
      tx.set(db().collection("DieuChinhTon").doc(), { SanPhamId: id, Ten: ten, Truoc: { Day: truoc, VoRong: 0 }, Sau: { Day: sau, VoRong: 0 },
        LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: id, TenDoiTuong: ten, MoTa: "Gộp tồn chung",
        ThayDoi: soSanh({ Day: truoc }, { Day: sau }), LyDo: lyDo });
    }
    return { gop: n };
  });
});

export const datTonKho = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "datton");
  const spId = req.data?.SanPhamId;
  const day = req.data?.Day;
  const voRong = req.data?.VoRong ?? 0;
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (typeof spId !== "string" || !spId) throw new HttpsError("invalid-argument", "Thiếu sản phẩm.");
  for (const [ten, v] of [["Số hàng đầy", day], ["Số vỏ rỗng", voRong]] as const)
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 1_000_000) throw new HttpsError("invalid-argument", `${ten} không hợp lệ.`);
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do (vd: tồn đầu kỳ, kiểm kho ngày…).");

  await db().runTransaction(async (tx) => {
    // Vỏ chung: SanPhamId = VO → đặt số vỏ rỗng trong kho (Day bỏ qua).
    if (spId === VO) {
      const vo = await docVoKho(tx);
      ghiVoKho(tx, { ...vo, tong: Number.NaN }, voRong);
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: VO, TenDoiTuong: TEN_VO, MoTa: "Đặt tồn vỏ rỗng",
        ThayDoi: soSanh({ VoRong: vo.tong }, { VoRong: voRong }), LyDo: lyDo });
      tx.set(db().collection("DieuChinhTon").doc(), {
        SanPhamId: VO, Ten: TEN_VO, Truoc: { Day: 0, VoRong: vo.tong }, Sau: { Day: 0, VoRong: voRong },
        LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
      });
      return;
    }
    const sp = await tx.get(db().collection("SanPham").doc(spId));
    if (!sp.exists) throw new HttpsError("not-found", "Không tìm thấy sản phẩm.");
    if (voRong > 0) throw new HttpsError("invalid-argument", "Vỏ rỗng giờ là số chung — điều chỉnh ở dòng \"Vỏ rỗng\".");
    if (sp.data()?.TonTheo) throw new HttpsError("invalid-argument", loiTonChung(String(sp.data()?.Ten ?? "")));
    const refTon = db().collection("TonKho").doc(spId);
    const cu = (await tx.get(refTon)).data();
    tx.set(refTon, { SanPhamId: spId, Ten: sp.data()?.Ten ?? "", CoVo: sp.data()?.CoVo === true, Day: day, CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: spId, TenDoiTuong: String(sp.data()?.Ten ?? ""), MoTa: "Đặt tồn hàng đầy",
      ThayDoi: soSanh({ Day: cu?.Day ?? 0 }, { Day: day }), LyDo: lyDo });
    tx.set(db().collection("DieuChinhTon").doc(), {
      SanPhamId: spId, Ten: sp.data()?.Ten ?? "",
      Truoc: { Day: cu?.Day ?? 0, VoRong: 0 }, Sau: { Day: day, VoRong: 0 },
      LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
    });
  });
  return { ok: true };
});

/**
 * ĐƯA TOÀN BỘ TỒN VỀ 0 (08/12/2026) — bắt đầu dùng thật sau thời gian thử.
 * CHỈ Admin. Hàng đầy mọi sản phẩm, vỏ rỗng trong kho, hàng + vỏ trên xe → 0.
 * Mỗi dòng đổi có DieuChinhTon (báo cáo XNT thấy) + Nhật ký thay đổi.
 * KHÔNG đụng công nợ khách / NCC, đơn, chuyến, phiếu cũ. Từ chối khi còn chuyến
 * đang chạy (đã xuất kho mà chưa kết thúc) — xoá hàng trên xe lúc đó làm lệch chốt chuyến.
 */
export const datTonVe0 = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "datton");
  if (nguoi.VaiTro !== "Admin") throw new HttpsError("permission-denied", "Chỉ Admin được đưa toàn bộ tồn về 0.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do.");
  const caNoVo = req.data?.NoVoNCC === true; // 10/12/2026: tuỳ chọn đưa cả nợ vỏ NCC về 0
  const dongChuyen = req.data?.DongChuyen === true; // 11/12/2026: đóng luôn chuyến thử còn treo
  let soDong = 0;
  await db().runTransaction(async (tx) => {
    const chay = await tx.get(db().collection("Chuyen").where("TrangThai", "in", ["DaXuatKho", "DangGiao", "VeKho"]));
    if (!chay.empty && !dongChuyen) {
      const ten = chay.docs.slice(0, 5).map((d) => `${d.data().BienSo ?? d.data().XeId ?? d.id} (${d.data().Ngay ?? ""})`).join(", ");
      throw new HttpsError("failed-precondition", `Còn ${chay.size} chuyến đang chạy: ${ten}. Kết thúc hoặc huỷ xuất kho các chuyến này trước — hoặc tick "Đóng luôn các chuyến đang chạy".`,
        { chuyenChay: chay.size });
    }
    const ton = await tx.get(db().collection("TonKho"));
    const xe = await tx.get(db().collection("TrenXe"));
    const noVo = caNoVo ? await tx.get(db().collection("NoVoNCC")) : null;
    const luc = FieldValue.serverTimestamp();
    const voTruoc = ton.docs.reduce((n, d) => n + Number(d.data().VoRong ?? 0), 0);
    for (const d of ton.docs) {
      const day = Number(d.data().Day ?? 0), vo = Number(d.data().VoRong ?? 0);
      if (day === 0 && vo === 0) continue;
      tx.set(d.ref, { Day: 0, VoRong: 0, CapNhat: luc }, { merge: true });
      if (d.id !== VO && day !== 0) {
        soDong++;
        tx.set(db().collection("DieuChinhTon").doc(), { SanPhamId: d.id, Ten: d.data().Ten ?? "", Truoc: { Day: day, VoRong: 0 }, Sau: { Day: 0, VoRong: 0 }, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
        ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "datlai", BoSuuTap: "TonKho", MaDoiTuong: d.id, TenDoiTuong: String(d.data().Ten ?? ""), MoTa: "Đưa tồn hàng đầy về 0",
          ThayDoi: soSanh({ Day: day }, { Day: 0 }), LyDo: lyDo });
      }
    }
    if (voTruoc !== 0) {
      soDong++;
      tx.set(db().collection("TonKho").doc(VO), { SanPhamId: VO, Ten: TEN_VO, CoVo: true, VoRong: 0, CapNhat: luc }, { merge: true });
      tx.set(db().collection("DieuChinhTon").doc(), { SanPhamId: VO, Ten: TEN_VO, Truoc: { Day: 0, VoRong: voTruoc }, Sau: { Day: 0, VoRong: 0 }, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "datlai", BoSuuTap: "TonKho", MaDoiTuong: VO, TenDoiTuong: TEN_VO, MoTa: "Đưa vỏ rỗng về 0",
        ThayDoi: soSanh({ VoRong: voTruoc }, { VoRong: 0 }), LyDo: lyDo });
    }
    for (const d of xe.docs) {
      const hang = d.data().Hang ?? {}, vo = d.data().VoRong ?? {};
      const co = Object.values(hang).some((v) => Number(v) !== 0) || Object.values(vo).some((v) => Number(v) !== 0);
      if (!co) continue;
      soDong++;
      tx.update(d.ref, { Hang: {}, VoRong: {} });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "datlai", BoSuuTap: "TrenXe", MaDoiTuong: d.id, TenDoiTuong: String(d.data().BienSo ?? d.id), MoTa: "Đưa hàng trên xe về 0",
        ThayDoi: soSanh({ Hang: hang, VoRong: vo }, { Hang: {}, VoRong: {} }), LyDo: lyDo });
    }
    // Chuyến còn treo (dữ liệu thử): đóng HoanThanh, KHÔNG đối soát, đánh dấu DongKhiVe0.
    for (const d of dongChuyen ? chay.docs : []) {
      soDong++;
      tx.update(d.ref, { TrangThai: "HoanThanh", DongKhiVe0: true, DongLyDo: lyDo, SuaLuc: luc, SuaBoi: nguoi.uid });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "trangthai", BoSuuTap: "Chuyen", MaDoiTuong: d.id,
        TenDoiTuong: `${String(d.data().BienSo ?? "")} · chuyến ${String(d.data().SoChuyen ?? "")} · ${String(d.data().Ngay ?? "")}`,
        MoTa: "Đóng chuyến khi đưa tồn về 0 (không đối soát)", ThayDoi: [{ Truong: "TrangThai", Cu: String(d.data().TrangThai ?? ""), Moi: "HoanThanh" }], LyDo: lyDo });
    }
    // Nợ vỏ NCC: gộp theo NCC, ghi NoVoNCC/{ncc}__VO = 0, xoá tài liệu cũ.
    const theoNcc = new Map<string, { ten: string; tong: number; refs: DocumentReference[] }>();
    for (const d of noVo?.docs ?? []) {
      const id = String(d.data().NCCId ?? "");
      if (!id) continue;
      const g = theoNcc.get(id) ?? { ten: String(d.data().TenNCC ?? ""), tong: 0, refs: [] };
      g.tong += Number(d.data().SoVo ?? 0);
      g.refs.push(d.ref);
      theoNcc.set(id, g);
    }
    for (const [id, g] of theoNcc) {
      if (g.tong === 0) continue;
      soDong++;
      for (const r of g.refs) if (r.id !== maNoVo(id)) tx.delete(r);
      tx.set(db().collection("NoVoNCC").doc(maNoVo(id)), { NCCId: id, TenNCC: g.ten, SanPhamId: VO, Ten: TEN_VO, SoVo: 0, CapNhat: luc });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "datlai", BoSuuTap: "NoVoNCC", MaDoiTuong: id, TenDoiTuong: g.ten, MoTa: "Đưa nợ vỏ NCC về 0",
        ThayDoi: soSanh({ SoVo: g.tong }, { SoVo: 0 }), LyDo: lyDo });
    }
  });
  return { soDong };
});

/**
 * NỢ VỎ NCC ĐẦU KỲ (10/12/2026) — Admin đặt số vỏ công ty đang nợ một NCC
 * (âm = NCC nợ mình), dùng khi bắt đầu dùng thật / chỉnh theo biên bản đối chiếu.
 * Ghi Nhật ký thay đổi kèm lý do. Không tạo phiếu, không đụng tiền.
 */
export const datNoVoNCC = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "trancc");
  if (nguoi.VaiTro !== "Admin") throw new HttpsError("permission-denied", "Chỉ Admin được đặt nợ vỏ NCC.");
  const nccId = typeof req.data?.NCCId === "string" ? req.data.NCCId : "";
  const so = req.data?.SoVo;
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!nccId || nccId.includes("/")) throw new HttpsError("invalid-argument", "Thiếu nhà cung cấp.");
  if (!Number.isInteger(so) || Math.abs(so) > 1_000_000) throw new HttpsError("invalid-argument", "Số vỏ phải là số nguyên.");
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do.");
  let truoc = 0;
  await db().runTransaction(async (tx) => {
    const ncc = await tx.get(db().collection("NhaCungCap").doc(nccId));
    if (!ncc.exists) throw new HttpsError("not-found", "Không tìm thấy nhà cung cấp.");
    const no = (await docNoVoNcc(tx, [nccId]))[nccId];
    truoc = no.tong;
    const ten = String(ncc.data()?.Ten ?? "");
    ghiNoVoNcc(tx, nccId, ten, no, so);
    if (no.tong !== so) ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "NoVoNCC", MaDoiTuong: nccId, TenDoiTuong: ten, MoTa: "Đặt nợ vỏ NCC",
      ThayDoi: soSanh({ SoVo: no.tong }, { SoVo: so }), LyDo: lyDo });
  });
  return { truoc, sau: so };
});

// ── TRẢ HÀNG MƯỢN NCC (26/12/2026) — trả bình đầy (nước + vỏ). Xem muonLogic.ts.
export const traHangMuon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhaphang");
  const nccId = req.data?.NCCId, ngay = req.data?.Ngay;
  if (typeof nccId !== "string" || !nccId) throw new HttpsError("invalid-argument", "Chưa chọn nhà cung cấp.");
  if (!laNgay(ngay) || ngay > new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)) throw new HttpsError("invalid-argument", "Ngày trả không hợp lệ.");
  const dong = docDongTra(req.data?.Dong);
  if (typeof dong === "string") throw new HttpsError("invalid-argument", dong);
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  const ref = db().collection("PhieuTraMuon").doc();
  await db().runTransaction(async (tx) => {
    const refTon = dong.map((d) => db().collection("TonKho").doc(d.SanPhamId));
    const [ncc, muon, sp, ton] = await Promise.all([tx.get(db().collection("NhaCungCap").doc(nccId)), docMuon(tx, [nccId]),
      Promise.all(dong.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId)))), Promise.all(refTon.map((r) => tx.get(r)))]);
    if (!ncc.exists) throw new HttpsError("not-found", "Không tìm thấy nhà cung cấp.");
    dong.forEach((d, i) => { d.Ten = String(sp[i].data()?.Ten ?? d.Ten); });
    const kq = tinhTraMuon(muon[nccId], Object.fromEntries(dong.map((d, i) => [d.SanPhamId, Number(ton[i].data()?.Day ?? 0)])), dong);
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    const ten = String(ncc.data()?.Ten ?? "");
    tx.set(ref, { Ngay: ngay, NCCId: nccId, TenNCC: ten, Dong: dong, GhiChu: ghiChu || null, TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp() });
    dong.forEach((d, i) => tx.set(refTon[i], { SanPhamId: d.SanPhamId, Day: kq.Day[d.SanPhamId], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    ghiMuon(tx, nccId, ten, muon[nccId], kq.Muon);
  });
  return { id: ref.id };
});

/** Huỷ phiếu trả ghi nhầm: bình về lại kho, số đang mượn tăng lại. Phiếu giữ để còn vết. */
export const huyTraMuon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhaphang");
  const id = req.data?.Id;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu phiếu.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do huỷ.");
  await db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuTraMuon").doc(id);
    const p = (await tx.get(ref)).data();
    if (!p) throw new HttpsError("not-found", "Không tìm thấy phiếu.");
    if (p.Huy === true) throw new HttpsError("failed-precondition", "Phiếu này đã huỷ rồi.");
    if (nguoi.VaiTro !== "Admin" && Date.now() - (p.TaoLuc?.toMillis?.() ?? 0) > THU_KHO_SUA_TRONG_MS) throw new HttpsError("permission-denied", "Phiếu đã quá 7 ngày — nhờ Admin huỷ.");
    const nccId = String(p.NCCId), dong = p.Dong as { SanPhamId: string; SoLuong: number }[];
    const muon = await docMuon(tx, [nccId]);
    const moi = { ...muon[nccId] };
    for (const d of dong) {
      moi[d.SanPhamId] = (moi[d.SanPhamId] ?? 0) + d.SoLuong;
      tx.set(db().collection("TonKho").doc(d.SanPhamId), { Day: FieldValue.increment(d.SoLuong), CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    }
    ghiMuon(tx, nccId, String(p.TenNCC ?? ""), muon[nccId], gonHang(moi));
    tx.update(ref, { Huy: true, LyDoHuy: lyDo, HuyBoi: nguoi.uid, TenNguoiHuy: nguoi.HoTen, HuyLuc: FieldValue.serverTimestamp() });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "huy", BoSuuTap: "PhieuTraMuon", MaDoiTuong: id, TenDoiTuong: `${String(p.TenNCC ?? "")} · ${String(p.Ngay ?? "")}`,
      MoTa: "Huỷ phiếu trả hàng mượn", ThayDoi: soSanh({ Dong: p.Dong }, {}, true), LyDo: lyDo });
  });
  return { ok: true };
});

/** Khai số đang mượn THẬT (trước khi có tính năng, hoặc theo biên bản đối chiếu). Không đụng tồn kho, tiền, vỏ. */
export const datHangMuon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhaphang");
  if (nguoi.VaiTro !== "Admin") throw new HttpsError("permission-denied", "Chỉ Admin khai số đang mượn.");
  const { NCCId: nccId, SanPhamId: spId, SoLuong: so } = (req.data ?? {}) as Record<string, unknown>;
  if (typeof nccId !== "string" || !nccId || typeof spId !== "string" || !spId) throw new HttpsError("invalid-argument", "Chọn nhà cung cấp và mặt hàng.");
  if (typeof so !== "number" || !Number.isInteger(so) || so < 0 || so > 100_000) throw new HttpsError("invalid-argument", "Số đang mượn phải là số nguyên không âm.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do.");
  await db().runTransaction(async (tx) => {
    const [ncc, sp, muon] = await Promise.all([tx.get(db().collection("NhaCungCap").doc(nccId)), tx.get(db().collection("SanPham").doc(spId)), docMuon(tx, [nccId])]);
    if (!ncc.exists || !sp.exists) throw new HttpsError("not-found", "Không tìm thấy nhà cung cấp hoặc mặt hàng.");
    const ten = String(ncc.data()?.Ten ?? ""), cu = muon[nccId][spId] ?? 0;
    if (cu === so) throw new HttpsError("failed-precondition", `Đang là ${so} sẵn rồi.`);
    ghiMuon(tx, nccId, ten, muon[nccId], gonHang({ ...muon[nccId], [spId]: so }));
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "HangMuonNCC", MaDoiTuong: nccId, TenDoiTuong: `${ten} · ${String(sp.data()?.Ten ?? "")}`,
      MoTa: "Khai số hàng đang mượn NCC", ThayDoi: soSanh({ SoLuong: cu }, { SoLuong: so }), LyDo: lyDo });
  });
  return { ok: true };
});

// ── XUẤT HUỶ / VỠ (Admin, 07/12/2026) ──────────────────────────────────
// Một transaction: trừ hàng đầy, cộng vỏ còn dùng được, trừ vỏ rỗng hỏng,
// ghi PhieuHuy (sổ gốc, không sửa). Xem huyLogic.ts.
export const xuatHuy = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "xuathuy");
  const ngay = req.data?.Ngay;
  if (!laNgay(ngay)) throw new HttpsError("invalid-argument", "Ngày huỷ không hợp lệ.");
  const p = docPhieuHuy(req.data);
  if (typeof p === "string") throw new HttpsError("invalid-argument", p);
  const ref = db().collection("PhieuHuy").doc();
  await db().runTransaction(async (tx) => {
    const sp = await Promise.all(p.Dong.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId))));
    sp.forEach((s, i) => {
      if (!s.exists) throw new HttpsError("not-found", `Không tìm thấy sản phẩm ${p.Dong[i].Ten}.`);
      // CoVo, tên lấy từ danh mục, không tin app.
      p.Dong[i].CoVo = s.data()?.CoVo === true;
      p.Dong[i].Ten = String(s.data()?.Ten ?? p.Dong[i].Ten);
      if (s.data()?.TonTheo) throw new HttpsError("invalid-argument", loiTonChung(p.Dong[i].Ten));
      if (!p.Dong[i].CoVo) p.Dong[i].GiuVo = false;
    });
    const refTon = p.Dong.map((d) => db().collection("TonKho").doc(d.SanPhamId));
    const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
    const vo = await docVoKho(tx);
    const kq = tinhHuy(p, { Day: Object.fromEntries(p.Dong.map((d, i) => [d.SanPhamId, Number(snapTon[i].data()?.Day ?? 0)])), Vo: vo.tong });
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    tx.set(ref, {
      Ngay: ngay, Dong: p.Dong, VoHong: p.VoHong, VoDoi: voDoiTuHuy(p), LyDo: p.LyDo, GhiChu: p.GhiChu || null,
      TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp(),
    });
    p.Dong.forEach((d, i) => tx.set(refTon[i], { SanPhamId: d.SanPhamId, Ten: d.Ten, CoVo: d.CoVo, Day: kq.Day[d.SanPhamId], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    ghiVoKho(tx, vo, kq.Vo);
  });
  return { id: ref.id };
});

// ── XUẤT KHO THEO CHUYẾN ─────────────────────────────────────────────────
// PhieuXuat/{chuyenId}: MỘT phiếu cho mỗi chuyến (id = mã chuyến → không thể
// xuất hai lần). TrenXe/{xeId}.Hang = hàng đầy đang trên xe theo sản phẩm.
// Chuyến: LapKeHoach → (xuatKho) DaXuatKho → (nhanHang, tài xế) DangGiao.

export const xuatKho = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "xuatkho");
  const chuyenId = req.data?.ChuyenId;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const vao = docDongXuat(req.data?.Dong);
  if (typeof vao === "string") throw new HttpsError("invalid-argument", vao);
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";

  await db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId);
    const refP = db().collection("PhieuXuat").doc(chuyenId);
    const [c, p] = await Promise.all([tx.get(refC), tx.get(refP)]);
    if (!c.exists) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
    const cd = c.data()!;
    if (cd.TrangThai !== "LapKeHoach" || p.exists) throw new HttpsError("failed-precondition", "Chuyến này đã xuất kho rồi (hoặc đã huỷ).");

    const donIds: string[] = cd.DonIds ?? [];
    const don = await Promise.all(donIds.map((id) => tx.get(db().collection("DonHang").doc(id))));
    const bang = await docBangTon(tx);
    // Hàng KM tồn chung → quy về mã gốc (phiếu xuất, trên xe chỉ có mã gốc).
    const theoDon = gopTheoTon(tongTheoSanPham(don.map((d) => d.data() as { TrangThai: string; Dong: { SanPhamId: string; SoLuong: number }[] })), bang);
    const gop: Record<string, number> = {};
    for (const d of vao) gop[idTon(bang, d.SanPhamId)] = (gop[idTon(bang, d.SanPhamId)] ?? 0) + d.SoLuong;
    const vaoTon = Object.entries(gop).map(([SanPhamId, SoLuong]) => ({ SanPhamId, SoLuong }));
    const sp = await Promise.all(vaoTon.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId))));
    const dong: DongXuat[] = vaoTon.map((d, i) => {
      if (!sp[i].exists) throw new HttpsError("not-found", "Có sản phẩm không còn trong danh mục.");
      const x = sp[i].data()!;
      return { SanPhamId: d.SanPhamId, Ten: String(x.Ten ?? ""), DonVi: String(x.DonVi ?? ""), CoVo: x.CoVo === true, SoLuong: d.SoLuong, TheoDon: theoDon[d.SanPhamId] ?? 0 };
    });
    // Xuất thiếu so với đơn: chặn — tài xế sẽ không đủ hàng giao.
    for (const [spId, can] of Object.entries(theoDon)) {
      const co = dong.find((d) => d.SanPhamId === spId)?.SoLuong ?? 0;
      if (co < can) {
        const ten = dong.find((d) => d.SanPhamId === spId)?.Ten ?? (await tx.get(db().collection("SanPham").doc(spId))).data()?.Ten ?? spId;
        throw new HttpsError("failed-precondition", `${ten}: đơn của chuyến cần ${can}, phiếu chỉ xuất ${co}. Bỏ bớt đơn ở màn Điều phối nếu kho không đủ.`);
      }
    }

    // Một xe chỉ chạy MỘT chuyến một lúc: hàng trên xe tính theo xe, hai
    // chuyến cùng mở thì không tách được hàng của chuyến nào.
    const dangChay = await tx.get(db().collection("Chuyen").where("XeId", "==", cd.XeId).where("TrangThai", "in", ["DaXuatKho", "DangGiao", "VeKho"]));
    const truoc = chuyenConMo(dangChay, chuyenId, String(cd.BienSo));

    const refTon = dong.map((d) => db().collection("TonKho").doc(d.SanPhamId));
    const refXe = db().collection("TrenXe").doc(String(cd.XeId));
    const [snapTon, xeSnap] = await Promise.all([Promise.all(refTon.map((r) => tx.get(r))), tx.get(refXe)]);
    const chuyen = truoc ? await docChuyenHang(tx, truoc, xeSnap.data() ?? {}) : null;
    const xe = { data: () => (chuyen ? { ...xeSnap.data(), Hang: chuyen.Hang, VoRong: chuyen.VoRong } : xeSnap.data()) };
    const tonDay: Record<string, number> = {};
    dong.forEach((d, i) => (tonDay[d.SanPhamId] = snapTon[i].data()?.Day ?? 0));
    const tonMoi = tinhXuat(dong, tonDay);
    if (typeof tonMoi === "string") throw new HttpsError("failed-precondition", tonMoi);

    dong.forEach((d, i) => tx.set(refTon[i], { Day: tonMoi[d.SanPhamId], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    tx.set(refXe, {
      XeId: cd.XeId, BienSo: cd.BienSo,
      Hang: congLenXe(xe.data()?.Hang ?? {}, dong),
      TenSanPham: { ...(xe.data()?.TenSanPham ?? {}), ...Object.fromEntries(dong.map((d) => [d.SanPhamId, d.Ten])) },
      ...(chuyen ? { VoRong: chuyen.VoRong } : {}),
      CapNhat: FieldValue.serverTimestamp(),
      // Chuyển hàng từ chuyến trước: THAY cả map Hang / VoRong (merge giữ khoá cũ).
    }, chuyen ? { mergeFields: ["XeId", "BienSo", "Hang", "TenSanPham", "VoRong", "CapNhat"] } : { merge: true });
    tx.set(refP, {
      ChuyenId: chuyenId, Ngay: cd.Ngay, XeId: cd.XeId, BienSo: cd.BienSo, SoChuyen: cd.SoChuyen,
      TaiXe: cd.TaiXe, PhuXe: cd.PhuXe ?? [], Dong: dong, GhiChu: ghiChu || null,
      // Hàng để lại trên xe từ chuyến trước — tài xế bán được cả phần này.
      DauChuyen: { Hang: xe.data()?.Hang ?? {}, VoRong: xe.data()?.VoRong ?? {} },
      TrangThai: "ChoNhan", TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp(),
    });
    // ToXeUids do MÁY CHỦ đặt lại từ TaiXe + PhuXe — luật PhieuGiao dựa vào nó.
    const toXe = [cd.TaiXe?.uid, ...((cd.PhuXe ?? []) as { uid: string }[]).map((x) => x.uid)].filter(Boolean);
    tx.update(refC, { TrangThai: "DaXuatKho", ToXeUids: toXe, SuaLuc: FieldValue.serverTimestamp(), SuaBoi: nguoi.uid });
    chuyen?.ghi(chuyenId, Number(cd.SoChuyen));
  });
  return { ok: true };
});

/**
 * Huỷ phiếu xuất khi thủ kho đếm sai — CHỈ khi tài xế CHƯA bấm nhận. Trả hàng
 * về kho, mở khoá chuyến cho điều phối. Phiếu không xoá mất: chép sang
 * PhieuXuatHuy để còn vết.
 */
export const huyXuatKho = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "xuatkho");
  const chuyenId = req.data?.ChuyenId;
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do huỷ.");
  await db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId);
    const refP = db().collection("PhieuXuat").doc(chuyenId);
    const [c, p] = await Promise.all([tx.get(refC), tx.get(refP)]);
    if (!p.exists) throw new HttpsError("not-found", "Chuyến này chưa có phiếu xuất.");
    if (p.data()!.TrangThai !== "ChoNhan" || c.data()?.TrangThai !== "DaXuatKho")
      throw new HttpsError("failed-precondition", "Tài xế đã nhận hàng — không huỷ phiếu xuất được nữa.");
    const dong = p.data()!.Dong as DongXuat[];
    const refTon = dong.map((d) => db().collection("TonKho").doc(d.SanPhamId));
    const refXe = db().collection("TrenXe").doc(String(c.data()!.XeId));
    const [snapTon, xe] = await Promise.all([Promise.all(refTon.map((r) => tx.get(r))), tx.get(refXe)]);
    dong.forEach((d, i) => tx.set(refTon[i], { Day: (snapTon[i].data()?.Day ?? 0) + d.SoLuong, CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    tx.set(refXe, { Hang: congLenXe(xe.data()?.Hang ?? {}, dong, -1), CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(db().collection("PhieuXuatHuy").doc(), { ...p.data(), LyDoHuy: lyDo, HuyBoi: nguoi.uid, TenNguoiHuy: nguoi.HoTen, HuyLuc: FieldValue.serverTimestamp() });
    tx.delete(refP);
    tx.update(refC, { TrangThai: "LapKeHoach", SuaLuc: FieldValue.serverTimestamp(), SuaBoi: nguoi.uid });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "huy", BoSuuTap: "Chuyen", MaDoiTuong: chuyenId,
      TenDoiTuong: `${String(c.data()?.BienSo ?? "")} · chuyến ${String(c.data()?.SoChuyen ?? "")} · ${String(c.data()?.Ngay ?? "")}`,
      MoTa: "Huỷ phiếu xuất kho (hàng về lại kho)", ThayDoi: dong.map((d) => ({ Truong: d.Ten, Cu: String(d.SoLuong), Moi: "" })), LyDo: lyDo });
  });
  return { ok: true };
});

/** Tài xế của chuyến bấm "Đã nhận đủ hàng". Admin bấm thay được (ghi rõ ai bấm). */
export const nhanHang = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const chuyenId = req.data?.ChuyenId;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  if (!hs || hs.TrangThai === "Inactive") throw new HttpsError("permission-denied", "Tài khoản không hoạt động.");
  await db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId);
    const refP = db().collection("PhieuXuat").doc(chuyenId);
    const [c, p] = await Promise.all([tx.get(refC), tx.get(refP)]);
    if (!c.exists || !p.exists) throw new HttpsError("not-found", "Chuyến chưa xuất kho.");
    if (c.data()!.TaiXe?.uid !== uid && hs.VaiTro !== "Admin")
      throw new HttpsError("permission-denied", "Chỉ tài xế của chuyến này mới xác nhận nhận hàng được.");
    if (p.data()!.TrangThai !== "ChoNhan") throw new HttpsError("failed-precondition", "Chuyến này đã xác nhận nhận hàng rồi.");
    tx.update(refP, { TrangThai: "DaNhan", NhanBoi: uid, TenNguoiNhan: String(hs.HoTen ?? ""), NhanLuc: FieldValue.serverTimestamp() });
    tx.update(refC, { TrangThai: "DangGiao", SuaLuc: FieldValue.serverTimestamp(), SuaBoi: uid });
  });
  return { ok: true };
});

/**
 * BỎ BƯỚC XUẤT KHO + NHẬN HÀNG (Vicky 10/12/2026). Tài xế bấm Giao / Đơn tại
 * chỗ / Thu nợ lần đầu → máy chủ tự lập phiếu xuất = tổng theo đơn của chuyến,
 * trừ tồn kho (cho âm, kèm cảnh báo), cộng hàng lên xe, chuyến sang DangGiao.
 * Hàng thực lên xe được chỉnh lại theo số kho đếm lúc chốt chuyến (ketThucChuyen).
 * Chuyến đã xuất kho tay (DaXuatKho, ChoNhan) → nhận luôn như nhanHang.
 */
// ── CHUYỂN HÀNG SANG CHUYẾN SAU (Vicky 17/12/2026) ─────────────────────────
// Bỏ luật "chuyến trước chưa được kho chốt thì xe không chạy chuyến sau".
// Hàng trên xe tính THEO XE, nên khi chuyến sau bắt đầu mà chuyến trước còn
// VeKho: chốt phần HÀNG của chuyến trước ngay lúc đó — hàng phải còn trên xe
// (= trên xe − đã giao + vỏ thu) thành hàng đầu chuyến sau, không đếm. Thủ kho
// chốt chuyến trước sau đó chỉ còn tiền mặt / công nợ (ketThucChuyen).
// Mọi lệch hàng dồn vào lần đếm kế tiếp của xe.
async function docChuyenHang(tx: Transaction, khac: FirebaseFirestore.QueryDocumentSnapshot, xe: { Hang?: TheoSp; VoRong?: TheoSp }) {
  const k = khac.data();
  const phieuSnap = await tx.get(db().collection("PhieuGiao").where("ChuyenId", "==", khac.id));
  const phieu = phieuSnap.docs.map((x) => x.data() as PhieuTinh & { DonId: string | null });
  const coPhieu = new Set(phieu.map((p) => p.DonId).filter(Boolean));
  const don = await Promise.all(((k.DonIds ?? []) as string[]).map((id) => tx.get(db().collection("DonHang").doc(id))));
  const thieu = don.filter((d) => d.data()?.TrangThai !== "Huy" && !coPhieu.has(d.id)).length;
  if (thieu) throw new HttpsError("failed-precondition", `Chuyến ${k.SoChuyen} còn ${thieu} đơn chưa có phiếu giao trên máy chủ (máy tài xế chưa gửi). Mở app khi có mạng rồi thử lại.`);
  const thu = await tx.get(db().collection("PhieuThu").where("ChuyenId", "==", khac.id));
  const bang = await docBangTon(tx);
  const pc = soPhaiCo({ ...xe, Hang: gopTheoTon(xe.Hang, bang) }, phieu.map((p) => ({ ...p, Dong: dongTheoTon(p.Dong, bang) })));
  for (const t of thu.docs) if (t.data().DaGhiSo !== true) pc.VoRong = cong(pc.VoRong, tacDongChuyen(t.data() as PhieuThuSo).VoRong);
  const Hang = Object.fromEntries(Object.entries(pc.Day).filter(([, n]) => n !== 0));
  return {
    Hang, VoRong: pc.VoRong,
    ghi: (chuyenSau: string, soChuyenSau: number) => tx.update(khac.ref, {
      HangDaChuyen: true, ChuyenSau: chuyenSau, SoChuyenSau: soChuyenSau,
      HangKhiChuyen: { Day: Hang, VoRong: pc.VoRong }, SuaLuc: FieldValue.serverTimestamp(),
    }),
  };
}

const ngayVNngan = (n: unknown) => String(n ?? "").split("-").reverse().slice(0, 2).join("/");
/**
 * Chuyến cũ của xe đã giao xong hết đơn mà quên bấm "Xong giao, về kho" (22/12/2026): tự kết
 * thúc khi bắt đầu chuyến mới. Chỉ khi chuyến cũ là ngày trước, hoặc người bấm thuộc tổ xe
 * chuyến cũ (máy họ đã gửi hết phiếu) — cùng ngày mà khác tổ thì máy kia có thể còn phiếu
 * thu nợ chưa gửi, đóng chuyến là mất. Còn đơn chưa có phiếu → báo rõ đơn nào.
 */
async function ketThucChuyenQuen(cd: FirebaseFirestore.DocumentData, chuyenId: string, nguoi: { uid: string; HoTen: string }) {
  const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const mo = (await db().collection("Chuyen").where("XeId", "==", cd.XeId).where("TrangThai", "==", "DangGiao").get()).docs
    .filter((x) => x.id !== chuyenId && x.data().HangDaChuyen !== true)
    .sort((a, b) => String(a.data().Ngay).localeCompare(String(b.data().Ngay)) || a.data().SoChuyen - b.data().SoChuyen);
  for (const x of mo) {
    const k = x.data();
    const to: string[] = k.ToXeUids ?? [k.TaiXe?.uid, ...((k.PhuXe ?? []) as { uid: string }[]).map((p) => p.uid)];
    if (!(k.Ngay < homNay || to.includes(nguoi.uid))) continue;
    const [don, phieu] = await Promise.all([
      Promise.all(((k.DonIds ?? []) as string[]).map((id) => db().collection("DonHang").doc(id).get())),
      db().collection("PhieuGiao").where("ChuyenId", "==", x.id).get(),
    ]);
    const coPhieu = new Set(phieu.docs.map((p) => p.data().DonId));
    const thieu = don.filter((d) => !coPhieu.has(d.id) && d.data()?.TrangThai !== "Huy");
    if (thieu.length) throw new HttpsError("failed-precondition",
      `Xe ${cd.BienSo} còn chuyến ${k.SoChuyen} ngày ${ngayVNngan(k.Ngay)} (tài xế ${String(k.TaiXe?.HoTen ?? "?")}) chưa ghi giao ${thieu.length} đơn: ${thieu.slice(0, 5).map((d) => String(d.data()?.TenKhach ?? d.id)).join(", ")}${thieu.length > 5 ? "…" : ""}. Tổ xe đó mở app ghi phiếu, hoặc nhờ điều phối đổi xe / huỷ đơn.`);
    try {
      await chotChuyen(nguoi, { ChuyenId: x.id, GhiChu: `Tự kết thúc khi ${nguoi.HoTen} bắt đầu chuyến mới của xe (tổ xe quên bấm về kho, không đếm)` }, true, true);
    } catch (e) {
      // Người khác vừa kết thúc cùng lúc → coi như xong.
      if ((await x.ref.get()).data()?.TrangThai !== "HoanThanh") throw e;
    }
  }
}

/** Chuyến khác của xe còn mở: VeKho chưa chuyển hàng → chuyển; còn đang chạy → chặn. */
function chuyenConMo(dangChay: FirebaseFirestore.QuerySnapshot, chuyenId: string, bienSo: string) {
  const khac = dangChay.docs.filter((x) => x.id !== chuyenId && x.data().HangDaChuyen !== true);
  const chay = khac.find((x) => x.data().TrangThai !== "VeKho");
  const nhan = chay ? `chuyến ${chay.data().SoChuyen} ngày ${ngayVNngan(chay.data().Ngay)} (tài xế ${String(chay.data().TaiXe?.HoTen ?? "?")})` : "";
  if (chay) throw new HttpsError("failed-precondition", chay.data().TrangThai === "DaXuatKho"
    ? `Xe ${bienSo} còn ${nhan} đã xuất kho mà chưa nhận hàng. Huỷ phiếu xuất hoặc giao chuyến đó trước.`
    : `Xe ${bienSo} còn ${nhan} đang giao. Tổ xe đó bấm "Xong giao, về kho" trước, hoặc nhờ kho / điều phối kết thúc chuyến.`);
  return khac[0] ?? null;
}

export const batDauGiao = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const chuyenId = req.data?.ChuyenId;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  if (!hs || hs.TrangThai === "Inactive") throw new HttpsError("permission-denied", "Tài khoản không hoạt động.");
  const ten = String(hs.HoTen ?? "");
  const truocKhi = (await db().collection("Chuyen").doc(chuyenId).get()).data();
  if (truocKhi?.TrangThai === "LapKeHoach") {
    const to = [truocKhi.TaiXe?.uid, ...((truocKhi.PhuXe ?? []) as { uid: string }[]).map((x) => x.uid)];
    if (to.includes(uid) || ["Admin", "DieuPhoi"].includes(String(hs.VaiTro))) await ketThucChuyenQuen(truocKhi, chuyenId, { uid, HoTen: ten });
  }

  return db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId);
    const refP = db().collection("PhieuXuat").doc(chuyenId);
    const [c, p] = await Promise.all([tx.get(refC), tx.get(refP)]);
    if (!c.exists) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
    const cd = c.data()!;
    const toXe = [cd.TaiXe?.uid, ...((cd.PhuXe ?? []) as { uid: string }[]).map((x) => x.uid)].filter(Boolean) as string[];
    if (!toXe.includes(uid) && !["Admin", "DieuPhoi"].includes(String(hs.VaiTro)))
      throw new HttpsError("permission-denied", "Chỉ tổ xe của chuyến này mới bắt đầu giao được.");
    if (cd.TrangThai === "DangGiao") return { ok: true, canhBao: [] as string[] };
    if (cd.TrangThai === "DaXuatKho" && p.exists && p.data()!.TrangThai === "ChoNhan") {
      tx.update(refP, { TrangThai: "DaNhan", NhanBoi: uid, TenNguoiNhan: ten, NhanLuc: FieldValue.serverTimestamp() });
      tx.update(refC, { TrangThai: "DangGiao", SuaLuc: FieldValue.serverTimestamp(), SuaBoi: uid });
      return { ok: true, canhBao: [] as string[] };
    }
    if (cd.TrangThai !== "LapKeHoach" || p.exists)
      throw new HttpsError("failed-precondition", "Chuyến này đã kết thúc hoặc đã huỷ.");

    const dangChay = await tx.get(db().collection("Chuyen").where("XeId", "==", cd.XeId).where("TrangThai", "in", ["DaXuatKho", "DangGiao", "VeKho"]));
    const truoc = chuyenConMo(dangChay, chuyenId, String(cd.BienSo));

    const donIds: string[] = cd.DonIds ?? [];
    const don = await Promise.all(donIds.map((id) => tx.get(db().collection("DonHang").doc(id))));
    const bang = await docBangTon(tx);
    const theoDon = gopTheoTon(tongTheoSanPham(don.filter((d) => d.exists).map((d) => d.data() as { TrangThai: string; Dong: { SanPhamId: string; SoLuong: number }[] })), bang);
    const ids = Object.keys(theoDon).filter((k) => theoDon[k] > 0);
    const refXe = db().collection("TrenXe").doc(String(cd.XeId));
    const [sp, snapTon, xeSnap] = await Promise.all([
      Promise.all(ids.map((id) => tx.get(db().collection("SanPham").doc(id)))),
      Promise.all(ids.map((id) => tx.get(db().collection("TonKho").doc(id)))),
      tx.get(refXe),
    ]);
    const chuyen = truoc ? await docChuyenHang(tx, truoc, xeSnap.data() ?? {}) : null;
    const xe = { data: () => (chuyen ? { ...xeSnap.data(), Hang: chuyen.Hang, VoRong: chuyen.VoRong } : xeSnap.data()) };
    const dong: DongXuat[] = ids.map((id, i) => {
      const x = sp[i].data() ?? {};
      return { SanPhamId: id, Ten: String(x.Ten ?? id), DonVi: String(x.DonVi ?? ""), CoVo: x.CoVo === true, SoLuong: theoDon[id], TheoDon: theoDon[id] };
    });
    const tonDay: Record<string, number> = {};
    ids.forEach((id, i) => (tonDay[id] = snapTon[i].data()?.Day ?? 0));
    const { ton, canhBao } = tinhXuatTuDong(dong, tonDay);

    dong.forEach((d, i) => tx.set(snapTon[i].ref, { SanPhamId: d.SanPhamId, Ten: d.Ten, CoVo: d.CoVo, Day: ton[d.SanPhamId], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
    tx.set(refXe, {
      XeId: cd.XeId, BienSo: cd.BienSo,
      Hang: congLenXe(xe.data()?.Hang ?? {}, dong),
      TenSanPham: { ...(xe.data()?.TenSanPham ?? {}), ...Object.fromEntries(dong.map((d) => [d.SanPhamId, d.Ten])) },
      ...(chuyen ? { VoRong: chuyen.VoRong } : {}),
      CapNhat: FieldValue.serverTimestamp(),
      // Chuyển hàng từ chuyến trước: THAY cả map Hang / VoRong (merge giữ khoá cũ).
    }, chuyen ? { mergeFields: ["XeId", "BienSo", "Hang", "TenSanPham", "VoRong", "CapNhat"] } : { merge: true });
    tx.set(refP, {
      ChuyenId: chuyenId, Ngay: cd.Ngay, XeId: cd.XeId, BienSo: cd.BienSo, SoChuyen: cd.SoChuyen,
      TaiXe: cd.TaiXe, PhuXe: cd.PhuXe ?? [], Dong: dong, GhiChu: null,
      DauChuyen: { Hang: xe.data()?.Hang ?? {}, VoRong: xe.data()?.VoRong ?? {} },
      TrangThai: "DaNhan", TuDong: true, CanhBaoTon: canhBao,
      TaoBoi: uid, TenNguoiTao: `${ten} (tự động)`, TaoLuc: FieldValue.serverTimestamp(),
      NhanBoi: uid, TenNguoiNhan: ten, NhanLuc: FieldValue.serverTimestamp(),
    });
    tx.update(refC, { TrangThai: "DangGiao", ToXeUids: toXe, SuaLuc: FieldValue.serverTimestamp(), SuaBoi: uid });
    chuyen?.ghi(chuyenId, Number(cd.SoChuyen));
    return { ok: true, canhBao, chuyenHangTu: truoc ? Number(truoc.data().SoChuyen) : null };
  });
});

/**
 * Gọi sau khi huỷ đơn: chuyến chưa bắt đầu mà MỌI đơn đã huỷ → chuyến "Huy".
 * Điều kiện hoàn toàn theo dữ liệu nên nhân viên nào gọi cũng được.
 */
export const tuHuyChuyen = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const ids = req.data?.ChuyenIds;
  if (!Array.isArray(ids) || ids.length > 30 || ids.some((x) => typeof x !== "string" || !x)) throw new HttpsError("invalid-argument", "Danh sách chuyến không hợp lệ.");
  const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
  if (!hs || hs.TrangThai === "Inactive") throw new HttpsError("permission-denied", "Tài khoản không hoạt động.");
  const daHuy: string[] = [];
  for (const id of new Set(ids as string[])) {
    const huy = await db().runTransaction(async (tx) => {
      const ref = db().collection("Chuyen").doc(id);
      const c = await tx.get(ref);
      if (!c.exists) return false;
      const cd = c.data()!;
      const donIds: string[] = cd.DonIds ?? [];
      const [don, pg] = await Promise.all([
        Promise.all(donIds.map((d) => tx.get(db().collection("DonHang").doc(d)))),
        tx.get(db().collection("PhieuGiao").where("ChuyenId", "==", id).limit(1)),
      ]);
      if (!chuyenNenTuHuy(String(cd.TrangThai), don.map((d) => d.data()?.TrangThai), pg.size)) return false;
      tx.update(ref, { TrangThai: "Huy", LyDoHuy: "Tự huỷ: mọi đơn của chuyến đã huỷ", SuaLuc: FieldValue.serverTimestamp(), SuaBoi: uid });
      ghiNhatKy(tx, { NguoiSua: uid, HanhDong: "huy", BoSuuTap: "Chuyen", MaDoiTuong: id,
        TenDoiTuong: `${String(cd.BienSo ?? "")} · chuyến ${String(cd.SoChuyen ?? "")} · ${String(cd.Ngay ?? "")}`,
        MoTa: "Tự huỷ chuyến (mọi đơn đã huỷ)", ThayDoi: [{ Truong: "Trạng thái", Cu: "Lập kế hoạch", Moi: "Đã huỷ" }], LyDo: "Mọi đơn của chuyến đã huỷ" });
      return true;
    });
    if (huy) daHuy.push(id);
  }
  return { daHuy };
});

// ── KẾT THÚC CHUYẾN ─────────────────────────────────────────────────────
// Tài xế bấm "Xong giao, về kho" (ghi từ máy tài xế — Firestore gửi theo
// đúng thứ tự, nên khi lệnh này tới máy chủ thì mọi phiếu giao ghi trước nó
// cũng đã tới). Thủ kho đếm (KHÔNG thấy số phải có — đếm mù) → hàm này tính
// chênh lệch, trả kho hoặc để lại trên xe, cộng công nợ khách, chốt chuyến.

/** Cộng công nợ khách từ phiếu giao + phiếu thu của chuyến; đánh dấu phiếu thu đã vào sổ. */
function ghiCongNoChuyen(tx: Transaction, cn: ReturnType<typeof congNoTuPhieu>, refCn: DocumentReference[],
  snapCn: FirebaseFirestore.DocumentSnapshot[], phieuThu: FirebaseFirestore.QueryDocumentSnapshot[]) {
  Object.entries(cn).forEach(([id, them], i) => {
    const cu = snapCn[i].data() ?? {};
    let moi: CongNo = {
      NoTien: (cu.NoTien ?? 0) + them.NoTien,
      NoVo: gopVo(cong(cu.NoVo, them.NoVo)),
      CocVo: gopVo(cong(cu.CocVo, them.CocVo)),
      TienCoc: (cu.TienCoc ?? 0) + them.TienCoc,
    };
    for (const t of phieuThu) if (t.data().KhachHangId === id) moi = apPhieuThu(moi, t.data() as PhieuThuSo);
    tx.set(refCn[i], { ...cu, KhachHangId: id, TenKhach: them.TenKhach || cu.TenKhach, ...moi, CapNhat: FieldValue.serverTimestamp() });
  });
  for (const t of phieuThu) tx.update(t.ref, { DaGhiSo: true, GhiSoLuc: FieldValue.serverTimestamp() });
}

export const ketThucChuyen = onCall(async (req) => chotChuyen(await batBuocQuyen(req, "xuatkho"), req.data, false));

// TỰ CHỐT khi tài xế bấm "Xong giao, về kho" (19/12/2026, Vicky bỏ bước chốt
// cuối ngày): không đếm — công nợ khách vào sổ, hàng / vỏ còn lại (máy tính
// theo phiếu) để lại trên xe cho chuyến sau, chuyến → HoanThanh. Người gọi:
// tổ xe của chuyến hoặc người có quyền xuất kho. App tài xế gọi lại khi có mạng.
export const tuChotChuyen = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const chuyenId = req.data?.ChuyenId;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const c = (await db().collection("Chuyen").doc(chuyenId).get()).data();
  if (!c) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
  if (c.TrangThai === "HoanThanh") return { DaChot: true };
  // Tài xế quên bấm "Xong giao, về kho": kho / Admin kết thúc thay khi mọi đơn đã có phiếu (22/12/2026).
  const thay = req.data?.KetThucThay === true && c.TrangThai === "DangGiao";
  if (thay) await batBuocQuyen(req, "xuatkho");
  const to: string[] = c.ToXeUids ?? [c.TaiXe?.uid, ...((c.PhuXe ?? []) as { uid: string }[]).map((x) => x.uid)].filter(Boolean);
  let nguoi: { uid: string; HoTen: string };
  if (to.includes(uid)) {
    const hs = (await db().collection("NguoiDung").doc(uid).get()).data();
    if (!hs || hs.TrangThai === "Inactive") throw new HttpsError("permission-denied", "Tài khoản đã ngưng.");
    nguoi = { uid, HoTen: String(hs.HoTen ?? "") };
  } else nguoi = await batBuocQuyen(req, "xuatkho");
  try {
    return await chotChuyen(nguoi, { ChuyenId: chuyenId, DeLai: true, GhiChu: thay ? `${nguoi.HoTen} kết thúc chuyến thay tài xế (không đếm)` : "Tự chốt khi tài xế bấm xong giao (không đếm)" }, true, thay);
  } catch (e) {
    // Kho vừa chốt tay cùng lúc → coi như xong.
    if ((await db().collection("Chuyen").doc(chuyenId).get()).data()?.TrangThai === "HoanThanh") return { DaChot: true };
    throw e;
  }
});

/** Chốt chuyến. `khongDem` = không đếm, để lại hàng trên xe (tuChotChuyen). */
async function chotChuyen(nguoi: { uid: string; HoTen: string }, data: Record<string, unknown> | undefined, khongDem: boolean, thay = false) {
  const req = { data };
  const chuyenId = req.data?.ChuyenId;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const deLai = khongDem || req.data?.DeLai === true;
  const docTheoSp = (v: unknown, ten: string): TheoSp | null => {
    if (v == null) return null;
    if (typeof v !== "object") throw new HttpsError("invalid-argument", `${ten} không hợp lệ.`);
    const kq: TheoSp = {};
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 100000) throw new HttpsError("invalid-argument", `${ten}: số đếm không hợp lệ.`);
      kq[k] = n;
    }
    return kq;
  };
  const demDay = khongDem ? null : docTheoSp(req.data?.DemDay, "Hàng đầy");
  const demVo = khongDem ? null : docTheoSp(req.data?.DemVoRong, "Vỏ rỗng");
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";

  const kq = await db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId);
    const c = await tx.get(refC);
    if (!c.exists) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
    const cd = c.data()!;
    if (cd.TrangThai !== "VeKho" && !(thay && cd.TrangThai === "DangGiao")) throw new HttpsError("failed-precondition", "Tài xế chưa bấm \"Xong giao, về kho\".");
    const toNay: string[] = cd.ToXeUids ?? [];

    // Chuyến kế tiếp của xe trong ngày (nếu đã có) — để biết có bắt buộc đếm không.
    const sau = (await tx.get(db().collection("Chuyen").where("XeId", "==", cd.XeId).where("Ngay", "==", cd.Ngay))).docs
      .map((x) => x.data())
      .filter((x) => x.SoChuyen > cd.SoChuyen && x.TrangThai !== "Huy")
      .sort((a, b) => a.SoChuyen - b.SoChuyen)[0];
    const toSau: string[] | null = sau ? [sau.TaiXe?.uid, ...((sau.PhuXe ?? []) as { uid: string }[]).map((x) => x.uid)].filter(Boolean) : null;
    // Hàng đã chuyển sang chuyến sau (docChuyenHang): chỉ chốt tiền / công nợ; số đếm
    // (nếu nhập) = hàng ĐÃ DỠ về kho từ xe, trừ khỏi hàng trên xe của chuyến đang chạy.
    const daChuyen = cd.HangDaChuyen === true;
    const phaiDem = daChuyen || khongDem ? false : batBuocDem(deLai, toNay, toSau);
    if (phaiDem && (!demDay || !demVo)) throw new HttpsError("invalid-argument", deLai ? "Chuyến sau khác tổ xe (hoặc chưa có) — bắt buộc đếm hàng và vỏ trên xe." : "Trả hàng về kho — cần nhập số đếm.");

    const phieuSnap = await tx.get(db().collection("PhieuGiao").where("ChuyenId", "==", chuyenId));
    const phieu = phieuSnap.docs.map((x) => x.data() as PhieuTinh & { DonId: string | null });
    const coPhieu = new Set(phieu.map((p) => p.DonId).filter(Boolean));
    // Đơn Admin đã huỷ (kẹt, chưa giao) không cần phiếu — hàng của nó còn trên xe, đếm về kho như hàng chưa giao.
    const donChuyen = await Promise.all(((cd.DonIds ?? []) as string[]).map((id) => tx.get(db().collection("DonHang").doc(id))));
    const daHuy = new Set(donChuyen.filter((d) => d.data()?.TrangThai === "Huy").map((d) => d.id));
    const thieuPhieu = ((cd.DonIds ?? []) as string[]).filter((id) => !coPhieu.has(id) && !daHuy.has(id));
    if (thieuPhieu.length) throw new HttpsError("failed-precondition", `Còn ${thieuPhieu.length} đơn chưa có phiếu giao trên máy chủ (có thể máy tài xế chưa gửi). Nhờ tài xế mở app khi có mạng.`);

    // Phiếu thu nợ tài xế thu trên chuyến: tiền mặt (trừ hoàn cọc) vào số phải
    // nộp, vỏ khách trả vào số vỏ phải có trên xe, áp vào công nợ.
    const thuSnap = await tx.get(db().collection("PhieuThu").where("ChuyenId", "==", chuyenId));
    const phieuThu = thuSnap.docs.filter((x) => x.data().DaGhiSo !== true);

    const refXe = db().collection("TrenXe").doc(String(cd.XeId));
    const xe = (await tx.get(refXe)).data() ?? {};
    // Tồn chung (tonTheo.ts): hàng KM trên phiếu giao / trên xe (dữ liệu cũ) / số đếm → mã gốc.
    const bang = await docBangTon(tx);
    const pc = soPhaiCo({ ...xe, Hang: gopTheoTon(xe.Hang, bang) }, phieu.map((p) => ({ ...p, Dong: dongTheoTon(p.Dong, bang) })));
    const demDayTon = demDay ? gopTheoTon(demDay, bang) : null;
    for (const t of phieuThu) {
      const td = tacDongChuyen(t.data() as PhieuThuSo);
      pc.TienMat += td.TienMat;
      pc.VoRong = cong(pc.VoRong, td.VoRong);
    }
    if (daChuyen) {
      // Dỡ về kho chỉ khi xe còn chuyến đang chạy (hàng trên xe đang là của chuỗi chuyến này).
      const conChay = (await tx.get(db().collection("Chuyen").where("XeId", "==", cd.XeId).where("TrangThai", "in", ["DaXuatKho", "DangGiao", "VeKho"])))
        .docs.some((x) => x.id !== chuyenId && x.data().HangDaChuyen !== true);
      const coDo = Object.values(demDayTon ?? {}).some((n) => n > 0) || tongVo(demVo ?? {}) > 0;
      if (coDo && !conChay) throw new HttpsError("failed-precondition", "Chuyến sau của xe đã chốt — hàng dỡ về kho đã nằm trong số đếm chuyến đó. Để trống phần dỡ hàng.");
      const doDay = Object.fromEntries(Object.entries(demDayTon ?? {}).filter(([, n]) => n > 0));
      const doVo = tongVo(demVo ?? {});
      const xeHang = gopTheoTon(xe.Hang, bang);
      for (const [k, n] of Object.entries(doDay)) if (n > (xeHang[k] ?? 0)) throw new HttpsError("failed-precondition", `Dỡ ${n} mà trên xe chỉ còn ${xeHang[k] ?? 0} (${k}).`);
      if (doVo > tongVo(xe.VoRong)) throw new HttpsError("failed-precondition", `Dỡ ${doVo} vỏ mà trên xe chỉ còn ${tongVo(xe.VoRong)}.`);
      const ids = Object.keys(doDay);
      const refTon = ids.map((id) => db().collection("TonKho").doc(id));
      const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
      const cn = congNoTuPhieu(phieu);
      for (const t of phieuThu) cn[String(t.data().KhachHangId)] ??= { TenKhach: String(t.data().TenKhach ?? ""), NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 };
      const refCn = Object.keys(cn).map((id) => db().collection("CongNoKhach").doc(id));
      const snapCn = await Promise.all(refCn.map((r) => tx.get(r)));
      const voKho = doVo ? await docVoKho(tx) : null;
      // ── ghi ──
      if (ids.length || doVo) {
        const hangMoi = { ...xeHang };
        for (const [k, n] of Object.entries(doDay)) hangMoi[k] = (hangMoi[k] ?? 0) - n;
        tx.set(refXe, { Hang: hangMoi, VoRong: voMap(tongVo(xe.VoRong) - doVo), CapNhat: FieldValue.serverTimestamp() }, { mergeFields: ["Hang", "VoRong", "CapNhat"] });
        ids.forEach((id, i) => tx.set(refTon[i], { Day: (snapTon[i].data()?.Day ?? 0) + doDay[id], CapNhat: FieldValue.serverTimestamp() }, { merge: true }));
        if (voKho) ghiVoKho(tx, voKho, voKho.tong + doVo);
      }
      ghiCongNoChuyen(tx, cn, refCn, snapCn, phieuThu);
      tx.set(db().collection("DoiSoatChuyen").doc(chuyenId), {
        ChuyenId: chuyenId, Ngay: cd.Ngay, BienSo: cd.BienSo, SoChuyen: cd.SoChuyen, TaiXe: cd.TaiXe, PhuXe: cd.PhuXe ?? [],
        PhaiCo: cd.HangKhiChuyen ?? { Day: {}, VoRong: {} }, Dem: null, ChenhLech: { Day: {}, VoRong: {} }, DeLai: true, CoDem: false, ChinhXuatTuDong: null,
        HangChuyenSang: { ChuyenId: cd.ChuyenSau ?? null, SoChuyen: cd.SoChuyenSau ?? null }, DoVeKho: { Day: doDay, VoRong: voMap(doVo) },
        TienMatPhaiNop: pc.TienMat, GhiChu: ghiChu || null, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
      });
      tx.update(refC, {
        TrangThai: "HoanThanh",
        NopTien: { TrangThai: pc.TienMat > 0 ? "ChoNop" : "KhongCo", PhaiNop: pc.TienMat },
        SuaLuc: FieldValue.serverTimestamp(), SuaBoi: nguoi.uid,
      });
      return { ChenhLech: { Day: {}, VoRong: {} }, TienMatPhaiNop: pc.TienMat, DaChuyen: true };
    }
    const dDay = demDayTon ?? pc.Day, dVo = demVo ? gopVo(demVo) : pc.VoRong;
    // Phiếu xuất TỰ ĐỘNG (không ai đếm lúc lên xe): phần đếm lệch là số lên xe
    // thực khác số tự tính → chỉnh phiếu xuất + tồn kho, không tính hao hụt.
    const refPx = db().collection("PhieuXuat").doc(chuyenId);
    const px = await tx.get(refPx);
    const tuDong = px.data()?.TuDong === true && !!demDayTon;
    const chinh: TheoSp = tuDong ? Object.fromEntries(Object.entries(chenhLech(pc.Day, dDay)).filter(([, n]) => n))
      : khongDem && px.exists ? buXeAm(pc.Day) : {}; // không đếm mà xe âm → trừ bù ở kho (22/12/2026)
    const coChinh = tuDong || Object.keys(chinh).length > 0;
    for (const [k, n] of Object.entries(chinh)) pc.Day[k] = (pc.Day[k] ?? 0) + n;
    const clDay = chenhLech(pc.Day, dDay), clVo = chenhLech(pc.VoRong, dVo);

    const cn = congNoTuPhieu(phieu);
    const khThu = phieuThu.map((t) => String(t.data().KhachHangId));
    for (const [i, id] of khThu.entries())
      cn[id] ??= { TenKhach: String(phieuThu[i].data().TenKhach ?? ""), NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0 };
    const refCn = Object.keys(cn).map((id) => db().collection("CongNoKhach").doc(id));
    const snapCn = await Promise.all(refCn.map((r) => tx.get(r)));
    const spIds = [...new Set([...(deLai ? [] : Object.keys(dDay).filter((k) => (dDay[k] ?? 0) > 0)), ...Object.keys(chinh)])];
    const refTon = spIds.map((id) => db().collection("TonKho").doc(id));
    const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
    const tenSp: Record<string, { Ten: string; DonVi: string; CoVo: boolean }> = {};
    if (coChinh) {
      const can = Object.keys(chinh).filter((k) => !(px.data()!.Dong as DongXuat[]).some((d) => d.SanPhamId === k));
      const snapSp = await Promise.all(can.map((id) => tx.get(db().collection("SanPham").doc(id))));
      can.forEach((id, i) => (tenSp[id] = { Ten: String(snapSp[i].data()?.Ten ?? id), DonVi: String(snapSp[i].data()?.DonVi ?? ""), CoVo: snapSp[i].data()?.CoVo === true }));
    }
    const voKho = deLai ? null : await docVoKho(tx);

    // ── ghi ──
    if (deLai) {
      // mergeFields: THAY CẢ map (merge thường giữ lại khoá cũ không có trong số đếm).
      tx.set(refXe, { Hang: dDay, VoRong: dVo, CapNhat: FieldValue.serverTimestamp() }, { mergeFields: ["Hang", "VoRong", "CapNhat"] });
    } else {
      ghiVoKho(tx, voKho!, voKho!.tong + tongVo(dVo));
      // Ghi đè (không merge): map Hang/VoRong phải về rỗng, merge sẽ giữ khoá cũ.
      tx.set(refXe, { XeId: cd.XeId, BienSo: cd.BienSo, Hang: {}, VoRong: {}, CapNhat: FieldValue.serverTimestamp() });
    }
    // Tồn kho: + hàng đếm trả về (khi không để lại trên xe), − phần lên xe thực nhiều hơn số tự tính.
    spIds.forEach((id, i) => {
      const t = snapTon[i].data() ?? {};
      tx.set(refTon[i], { Day: (t.Day ?? 0) + (deLai ? 0 : Math.max(0, dDay[id] ?? 0)) - (chinh[id] ?? 0), CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    });
    if (Object.keys(chinh).length)
      tx.update(refPx, { Dong: apChinhXuat(px.data()!.Dong as DongXuat[], chinh, (id) => tenSp[id]), ChinhKhiChot: chinh });
    ghiCongNoChuyen(tx, cn, refCn, snapCn, phieuThu);
    const doiSoat = {
      ChuyenId: chuyenId, Ngay: cd.Ngay, BienSo: cd.BienSo, SoChuyen: cd.SoChuyen, TaiXe: cd.TaiXe, PhuXe: cd.PhuXe ?? [],
      PhaiCo: { Day: pc.Day, VoRong: pc.VoRong }, Dem: phaiDem || demDay ? { Day: dDay, VoRong: dVo } : null,
      ChenhLech: { Day: clDay, VoRong: clVo }, DeLai: deLai, CoDem: !!demDay, ChinhXuatTuDong: coChinh ? chinh : null,
      TienMatPhaiNop: pc.TienMat, GhiChu: ghiChu || null,
      Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
    };
    tx.set(db().collection("DoiSoatChuyen").doc(chuyenId), doiSoat);
    tx.update(refC, {
      TrangThai: "HoanThanh",
      NopTien: { TrangThai: pc.TienMat > 0 ? "ChoNop" : "KhongCo", PhaiNop: pc.TienMat },
      SuaLuc: FieldValue.serverTimestamp(), SuaBoi: nguoi.uid,
    });
    return { ChenhLech: { Day: clDay, VoRong: clVo }, TienMatPhaiNop: pc.TienMat };
  });
  return kq;
}

// ── NHẬN HÀNG TRÊN XE VỀ KHO (22/12/2026) ───────────────────────────────
// Từ khi tự chốt (không đếm), hàng không giao được / khách bớt nằm lại trên xe, mà chuyến
// sau lại xuất đủ theo đơn → số trên xe treo mãi. Kho nhận về (hoặc trừ bù khi xe âm).
// Tổng kho + xe không đổi. Ghi DieuChinhTon nên báo cáo Xuất nhập tồn vẫn khớp.
export const nhanHangTuXe = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "xuatkho");
  const { XeId: xeId, SanPhamId: spId, SoLuong: soLuong, DangCo: thay } = (req.data ?? {}) as Record<string, unknown>;
  if (typeof xeId !== "string" || !xeId || typeof spId !== "string" || !spId || spId === VO) throw new HttpsError("invalid-argument", "Thiếu xe hoặc sản phẩm.");
  return db().runTransaction(async (tx) => {
    const refXe = db().collection("TrenXe").doc(xeId);
    const refTon = db().collection("TonKho").doc(spId);
    const [xe, ton, sp, chay] = await Promise.all([tx.get(refXe), tx.get(refTon), tx.get(db().collection("SanPham").doc(spId)),
      tx.get(db().collection("Chuyen").where("XeId", "==", xeId).where("TrangThai", "in", ["DaXuatKho", "DangGiao", "VeKho"]))]);
    const bang = await docBangTon(tx);
    if (!xe.exists || !sp.exists) throw new HttpsError("not-found", "Không tìm thấy xe hoặc sản phẩm.");
    const bienSo = String(xe.data()!.BienSo ?? xeId), ten = String(sp.data()!.Ten ?? "");
    const mo = chay.docs.find((d) => d.data().HangDaChuyen !== true);
    if (mo) throw new HttpsError("failed-precondition", `Xe ${bienSo} còn chuyến ${mo.data().SoChuyen} chưa xong — kết thúc chuyến đó trước rồi mới nhận hàng về kho.`);
    const hang = gopTheoTon(xe.data()!.Hang ?? {}, bang);
    const dangCo = hang[spId] ?? 0;
    if (dangCo !== thay) throw new HttpsError("failed-precondition", `Số trên xe vừa đổi (${dangCo}) — xem lại rồi bấm lần nữa.`);
    const n = tinhDoHangXe(dangCo, soLuong);
    if (typeof n === "string") throw new HttpsError("invalid-argument", n);
    const day = Number(ton.data()?.Day ?? 0), luc = FieldValue.serverTimestamp();
    const lyDo = n > 0 ? `Nhận hàng còn trên xe ${bienSo} về kho` : `Trừ bù kho cho xe ${bienSo} (giao nhiều hơn số đã xuất)`;
    tx.set(refXe, { Hang: { ...hang, [spId]: dangCo - n }, CapNhat: luc }, { mergeFields: ["Hang", "CapNhat"] });
    tx.set(refTon, { SanPhamId: spId, Ten: ten, Day: day + n, CapNhat: luc }, { merge: true });
    tx.set(db().collection("DieuChinhTon").doc(), { SanPhamId: spId, Ten: ten, Truoc: { Day: day, VoRong: 0 }, Sau: { Day: day + n, VoRong: 0 },
      LyDo: lyDo, XeId: xeId, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: spId, TenDoiTuong: ten, MoTa: lyDo,
      ThayDoi: [...soSanh({ Day: day }, { Day: day + n }), { Truong: `Trên xe ${bienSo}`, Cu: String(dangCo), Moi: String(dangCo - n) }], LyDo: lyDo });
    return { SoLuong: n, ConTrenXe: dangCo - n };
  });
});

// ── CÔNG NỢ ĐẦU KỲ ───────────────────────────────────────────────────────
// Admin dán bảng từ Excel (app đã đọc thành dòng). Mỗi dòng: tìm khách (SĐT,
// rồi tên duy nhất); không có thì TẠO khách mới. Đầu kỳ lưu riêng ở
// CongNoKhach.DauKy và cộng vào tổng — sửa lại đầu kỳ không đè phần đã phát
// sinh qua chuyến. Mỗi lần ghi để lại vết DieuChinhCongNo.

export const nhapCongNoDauKy = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "dauky");
  const vao = req.data?.Dong;
  if (!Array.isArray(vao) || vao.length === 0) throw new HttpsError("invalid-argument", "Không có dòng nào.");
  if (vao.length > 300) throw new HttpsError("invalid-argument", "Tối đa 300 dòng mỗi lần.");

  const so = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 1e12;
  // Vỏ chung: chỉ nhận khoá VO.
  const theoSp = (m: unknown): Record<string, number> => {
    const kq: Record<string, number> = {};
    for (const [k, v] of Object.entries((m ?? {}) as Record<string, unknown>)) {
      if (k !== VO) throw new HttpsError("invalid-argument", "Bảng đầu kỳ cũ (nợ vỏ theo từng sản phẩm) — tải lại app rồi dán lại.");
      if (!so(v)) throw new HttpsError("invalid-argument", "Số vỏ không hợp lệ.");
      if (v) kq[k] = v as number;
    }
    return kq;
  };

  const khSnap = await db().collection("KhachHang").get();
  const dsKh: { id: string; Ten: string; SoDienThoai: string | null; GopVao?: string | null }[] = khSnap.docs.map((d) => ({ id: d.id, Ten: String(d.data().Ten ?? ""), SoDienThoai: (d.data().SoDienThoai as string) ?? null, GopVao: (d.data().GopVao as string) ?? null }));
  const kq = { capNhat: 0, taoMoi: 0, loi: [] as { dong: number; loi: string }[] };
  const daGhi = new Set<string>(); // một khách hai dòng → dòng sau đọc số chưa ghi của dòng trước

  for (let i = 0; i < vao.length; i += 100) {
    const lo = vao.slice(i, i + 100) as Record<string, unknown>[];
    const batch = db().batch();
    for (const [j, x] of lo.entries()) {
      const stt = i + j + 1;
      const Ten = typeof x.Ten === "string" ? x.Ten.trim().slice(0, 120) : "";
      const sdt = typeof x.SoDienThoai === "string" && /^0\d{9}$/.test(x.SoDienThoai) ? x.SoDienThoai : null;
      if (!Ten) { kq.loi.push({ dong: stt, loi: "Thiếu tên." }); continue; }
      if (!so(x.NoTien)) { kq.loi.push({ dong: stt, loi: "Số tiền không hợp lệ." }); continue; }
      const moi: SoDauKy = { NoTien: x.NoTien as number, NoVo: theoSp(x.NoVo), CocVo: {}, TienCoc: 0 };

      const tim = timKhach({ Ten, SoDienThoai: sdt }, dsKh);
      if (tim && "nhieu" in tim) { kq.loi.push({ dong: stt, loi: `Có nhiều khách tên "${Ten}" — thêm SĐT để phân biệt.` }); continue; }
      let khId: string;
      if (tim) khId = tim.id;
      else {
        const ref = db().collection("KhachHang").doc();
        khId = ref.id;
        batch.set(ref, {
          Ten, SoDienThoai: sdt, DiaChi: typeof x.DiaChi === "string" && x.DiaChi.trim() ? x.DiaChi.trim().slice(0, 300) : "(chưa có địa chỉ)",
          GhiChu: null, TrangThai: "Active", TaoLuc: FieldValue.serverTimestamp(), TaoBoi: nguoi.uid, TaoTu: "NhapDauKy",
        });
        dsKh.push({ id: khId, Ten, SoDienThoai: sdt });
        kq.taoMoi++;
      }
      if (daGhi.has(khId)) { kq.loi.push({ dong: stt, loi: `"${Ten}" bị lặp — gộp lại một dòng.` }); continue; }
      daGhi.add(khId);
      const refCn = db().collection("CongNoKhach").doc(khId);
      const cu = (await refCn.get()).data();
      const tong = apDauKy(cu, cu?.DauKy, moi);
      batch.set(refCn, { KhachHangId: khId, TenKhach: Ten, ...tong, DauKy: moi, CapNhat: FieldValue.serverTimestamp() });
      batch.set(db().collection("DieuChinhCongNo").doc(), {
        KhachHangId: khId, TenKhach: Ten, Loai: "DauKy", Truoc: cu?.DauKy ?? null, Sau: moi,
        Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp(),
      });
      kq.capNhat++;
    }
    await batch.commit();
  }
  return kq;
});

// ── THU NỢ ───────────────────────────────────────────────────────────────

/** Kế toán / Admin thu nợ tại văn phòng — áp vào công nợ ngay. */
export const thuNoVanPhong = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "thuno");
  const khId = req.data?.KhachHangId;
  if (typeof khId !== "string" || !khId) throw new HttpsError("invalid-argument", "Thiếu khách.");
  const p: PhieuThuSo = {
    TienMat: req.data?.TienMat ?? 0, ChuyenKhoan: req.data?.ChuyenKhoan ?? 0,
    TraVo: req.data?.TraVo ?? {}, HoanCocVo: req.data?.HoanCocVo ?? {}, TienHoanCoc: req.data?.TienHoanCoc ?? 0,
  };
  for (const m of [p.TraVo, p.HoanCocVo])
    if (typeof m !== "object" || m === null || Object.values(m).some((v) => typeof v !== "number")) throw new HttpsError("invalid-argument", "Số vỏ không hợp lệ.");
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  const phanBo = docPhanBo(req.data?.PhanBo, (Number(p.TienMat) || 0) + (Number(p.ChuyenKhoan) || 0));
  if (typeof phanBo === "string") throw new HttpsError("invalid-argument", phanBo);
  // Ngày khách trả tiền (24/12/2026): kế toán nhập sau vài ngày vẫn ghi đúng ngày. TaoLuc giữ giờ nhập.
  const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const ngay = docNgayThu(req.data?.Ngay, homNay, homNay);
  if ("loi" in ngay) throw new HttpsError("invalid-argument", ngay.loi);
  const ref = db().collection("PhieuThu").doc();
  await db().runTransaction(async (tx) => {
    const refCn = db().collection("CongNoKhach").doc(khId);
    const [cn, sp] = await Promise.all([tx.get(refCn), tx.get(db().collection("SanPham"))]);
    const giaCoc = Object.fromEntries(sp.docs.map((d) => [d.id, Number(d.data().GiaCocVo ?? 0)]));
    const no = cn.data() as CongNo | undefined;
    // Vỏ khách mang tới văn phòng → vào kho (07/12/2026). Đọc trước khi ghi.
    const voVao = tongVo(tacDongChuyen(p).VoRong);
    const voKho = voVao > 0 ? await docVoKho(tx) : null;
    const loi = kiemTraPhieuThu(p, no ?? null, giaCoc);
    if (loi) throw new HttpsError("failed-precondition", loi);
    if (voKho) ghiVoKho(tx, voKho, voKho.tong + voVao);
    tx.set(ref, {
      // Ngay (giờ VN) + VoVaoKho: báo cáo XNT đọc để cộng vỏ vào kho đúng ngày.
      VoVaoKho: voVao, Ngay: ngay.ngay,
      ...p, KhachHangId: khId, TenKhach: cn.data()?.TenKhach ?? "", Nguon: "VanPhong", ChuyenId: null,
      // Kế toán nhận CK tại văn phòng là đã thấy tiền.
      CK: p.ChuyenKhoan > 0 ? { TrangThai: "DaXacNhan", Boi: nguoi.uid } : null,
      DaGhiSo: true, GhiChu: ghiChu || null, PhanBo: phanBo.length ? phanBo : null,
      TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp(),
    });
    // Ghi đè cả document (giữ DauKy, tên…): map NoVo/CocVo phải mất khoá về 0.
    tx.set(refCn, { ...(cn.data() ?? {}), KhachHangId: khId, ...apPhieuThu(no, p), CapNhat: FieldValue.serverTimestamp() });
  });
  return { id: ref.id };
});

/**
 * Kế toán xác nhận một khoản chuyển khoản (phiếu giao hoặc phiếu thu).
 * "Không thấy" → cộng lại số đó vào nợ của khách (khách vẫn còn nợ). Khách lẻ
 * (không có trong danh sách) → chỉ đánh dấu, Admin xử lý.
 */
export const xacNhanCK = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "thuno");
  const loai = req.data?.Loai;
  const id = req.data?.Id;
  const thay = req.data?.Thay === true;
  if (!["PhieuGiao", "PhieuThu"].includes(loai) || typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu phiếu.");
  await db().runTransaction(async (tx) => {
    const ref = db().collection(loai).doc(id);
    const p = await tx.get(ref);
    if (!p.exists) throw new HttpsError("not-found", "Không tìm thấy phiếu.");
    const d = p.data()!;
    if (d.CK?.TrangThai !== "ChoXacNhan") throw new HttpsError("failed-precondition", "Khoản này đã được xác nhận rồi.");
    const soTien: number = loai === "PhieuGiao" ? d.TT?.ChuyenKhoan ?? 0 : d.ChuyenKhoan ?? 0;
    const khId: string | null = d.KhachHangId ?? null;
    const refCn = khId ? db().collection("CongNoKhach").doc(khId) : null;
    const cn = refCn && !thay ? await tx.get(refCn) : null;
    tx.update(ref, { CK: { ...d.CK, TrangThai: thay ? "DaXacNhan" : "KhongThay", Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp() } });
    if (!thay && refCn) {
      tx.set(refCn, { KhachHangId: khId, TenKhach: cn?.data()?.TenKhach ?? d.TenKhach ?? "", NoTien: (cn?.data()?.NoTien ?? 0) + soTien, CapNhat: FieldValue.serverTimestamp() }, { merge: true });
    }
  });
  return { ok: true };
});

// ── QUY NỢ VỎ NCC RA TIỀN (08/12/2026) — cuối tháng trả tiền cho vỏ thiếu
// (hoặc NCC trả lại cho vỏ dư). Một transaction: đọc nợ vỏ, ghi phiếu QuyVoNCC
// (tiền vào công nợ NCC), nợ vỏ về 0. Xem quyVoNccLogic.ts.
export const quyVoNCC = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "trancc");
  const y = docYeuCauQuyVo(req.data);
  if (typeof y === "string") throw new HttpsError("invalid-argument", y);
  if (y.Ngay > new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)) throw new HttpsError("invalid-argument", "Không ghi ngày tương lai.");
  const ref = db().collection("QuyVoNCC").doc();
  let kq: { SoVo: number; SoVoNCC: number; Lech: number; TienVo: number } | null = null;
  await db().runTransaction(async (tx) => {
    const ncc = await tx.get(db().collection("NhaCungCap").doc(y.NCCId));
    if (!ncc.exists) throw new HttpsError("not-found", "Không tìm thấy nhà cung cấp.");
    const no = (await docNoVoNcc(tx, [y.NCCId]))[y.NCCId];
    const k = tinhQuyVo(no.tong, y.SoVoNCC, y.DonGia);
    if (typeof k === "string") throw new HttpsError("failed-precondition", k);
    const ten = String(ncc.data()?.Ten ?? "");
    tx.set(ref, { Ngay: y.Ngay, NCCId: y.NCCId, TenNCC: ten, SoVo: k.SoVo, SoVoNCC: k.SoVoNCC, Lech: k.Lech, DonGia: y.DonGia, TienVo: k.TienVo, GhiChu: y.GhiChu || null,
      TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp() });
    ghiNoVoNcc(tx, y.NCCId, ten, no, 0);
    kq = k;
  });
  return { id: ref.id, ...kq! };
});

// ── QUY HÀNG MƯỢN RA TIỀN (26/12/2026, Vicky) — cuối tháng không có bình trả thì
// trả tiền: sổ mượn giảm, tiền vào công nợ NCC, tồn kho giữ nguyên. Xem muonLogic.ts.
export const quyMuonNCC = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "trancc");
  const nccId = req.data?.NCCId, ngay = req.data?.Ngay;
  if (typeof nccId !== "string" || !nccId) throw new HttpsError("invalid-argument", "Chưa chọn nhà cung cấp.");
  if (!laNgay(ngay) || ngay > new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)) throw new HttpsError("invalid-argument", "Ngày không hợp lệ (không ghi ngày tương lai).");
  const dong = docDongQuy(req.data?.Dong);
  if (typeof dong === "string") throw new HttpsError("invalid-argument", dong);
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  const ref = db().collection("QuyMuonNCC").doc();
  await db().runTransaction(async (tx) => {
    const [ncc, muon, sp] = await Promise.all([tx.get(db().collection("NhaCungCap").doc(nccId)), docMuon(tx, [nccId]),
      Promise.all(dong.map((d) => tx.get(db().collection("SanPham").doc(d.SanPhamId))))]);
    if (!ncc.exists) throw new HttpsError("not-found", "Không tìm thấy nhà cung cấp.");
    dong.forEach((d, i) => { d.Ten = String(sp[i].data()?.Ten ?? d.Ten); });
    const kq = tinhQuyMuon(muon[nccId], dong);
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    const ten = String(ncc.data()?.Ten ?? "");
    tx.set(ref, { Ngay: ngay, NCCId: nccId, TenNCC: ten, Dong: dong, Tien: kq.Tien, GhiChu: ghiChu || null, TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp() });
    ghiMuon(tx, nccId, ten, muon[nccId], kq.Muon);
  });
  return { id: ref.id };
});

/** Huỷ phiếu quy ghi nhầm: số đang mượn tăng lại, nợ tiền NCC bớt đi. */
export const huyQuyMuon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "trancc");
  const id = req.data?.Id;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu phiếu.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do huỷ.");
  await db().runTransaction(async (tx) => {
    const ref = db().collection("QuyMuonNCC").doc(id);
    const p = (await tx.get(ref)).data();
    if (!p) throw new HttpsError("not-found", "Không tìm thấy phiếu.");
    if (p.Huy === true) throw new HttpsError("failed-precondition", "Phiếu này đã huỷ rồi.");
    const nccId = String(p.NCCId), muon = await docMuon(tx, [nccId]), moi = { ...muon[nccId] };
    for (const d of p.Dong as { SanPhamId: string; SoLuong: number }[]) moi[d.SanPhamId] = (moi[d.SanPhamId] ?? 0) + d.SoLuong;
    ghiMuon(tx, nccId, String(p.TenNCC ?? ""), muon[nccId], gonHang(moi));
    tx.update(ref, { Huy: true, LyDoHuy: lyDo, HuyBoi: nguoi.uid, TenNguoiHuy: nguoi.HoTen, HuyLuc: FieldValue.serverTimestamp() });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "huy", BoSuuTap: "QuyMuonNCC", MaDoiTuong: id, TenDoiTuong: `${String(p.TenNCC ?? "")} · ${String(p.Ngay ?? "")}`,
      MoTa: "Huỷ phiếu quy hàng mượn ra tiền", ThayDoi: soSanh({ Dong: p.Dong, SoTien: p.Tien }, {}, true), LyDo: lyDo });
  });
  return { ok: true };
});

// ── TẤT TOÁN VỎ (07/12/2026) — khách nghỉ: thu vỏ về kho, phần mất đền hoặc
// xoá nợ. Một transaction: đọc nợ + kho, ghi phiếu, nợ vỏ về 0, nợ tiền +đền,
// kho vỏ +số trả. Xem tatToanVoLogic.ts.
export const tatToanVo = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "tattoanvo");
  const y = docYeuCau(req.data);
  if (typeof y === "string") throw new HttpsError("invalid-argument", y);
  const ref = db().collection("PhieuTatToanVo").doc();
  let kq: { VoTra: number; VoMat: number; TienDen: number } | null = null;
  await db().runTransaction(async (tx) => {
    const refCn = db().collection("CongNoKhach").doc(y.KhachHangId);
    const refKh = db().collection("KhachHang").doc(y.KhachHangId);
    const [cn, kh] = await Promise.all([tx.get(refCn), tx.get(refKh)]);
    if (!cn.exists) throw new HttpsError("not-found", "Khách không có sổ công nợ.");
    const no = cn.data()!;
    const noVo = tongVo(no.NoVo);
    const t = tinhTatToan(noVo, y);
    if (typeof t === "string") throw new HttpsError("failed-precondition", t);
    const voKho = t.VoTra > 0 ? await docVoKho(tx) : null;
    const tenKhach = String(kh.data()?.Ten ?? no.TenKhach ?? "");
    const noTien = Number(no.NoTien ?? 0);
    tx.set(ref, {
      Ngay: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10),
      KhachHangId: y.KhachHangId, TenKhach: tenKhach, NoVoTruoc: noVo, ...t,
      XuLy: y.XuLy, DonGiaDen: y.DonGiaDen, NoTienTruoc: noTien, NoTienSau: noTien + t.TienDen,
      CocCu: Number(no.TienCoc ?? 0), NgungKhach: y.NgungKhach && kh.exists, GhiChu: y.GhiChu || null,
      TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp(),
    });
    // Ghi đè cả document: map NoVo phải mất mọi khoá (vỏ chung, dữ liệu cũ theo sản phẩm).
    tx.set(refCn, { ...no, NoVo: voMap(0), NoTien: noTien + t.TienDen, CapNhat: FieldValue.serverTimestamp() });
    if (voKho) ghiVoKho(tx, voKho, voKho.tong + t.VoTra);
    if (y.NgungKhach && kh.exists && kh.data()?.TrangThai !== "Inactive") {
      tx.update(refKh, { TrangThai: "Inactive", SuaLuc: FieldValue.serverTimestamp(), SuaBoi: nguoi.uid });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "trangthai", BoSuuTap: "KhachHang", MaDoiTuong: y.KhachHangId, TenDoiTuong: tenKhach,
        MoTa: "Ngưng khách (tất toán vỏ)", ThayDoi: [{ Truong: "TrangThai", Cu: "Active", Moi: "Inactive" }] });
    }
    kq = t;
  });
  return { id: ref.id, ...kq! };
});

// ── SỬA / HUỶ HOÁ ĐƠN (phiếu giao) — 17/12/2026 ──────────────────────────
// Quy tắc: functions/src/suaHoaDonLogic.ts. Chưa chốt chuyến (DangGiao /
// VeKho) = sửa phiếu, chốt tính theo phiếu mới. Đã chốt (HoanThanh) = điều
// chỉnh công nợ (+ kho khi hàng trả về). Bản cũ chép sang PhieuGiaoSua.

// ── BÁN TẠI KHO (22/12/2026, Vicky) — xem banKhoLogic.ts ────────────────
// App gửi mã phiếu tự sinh: gửi lại do rớt mạng / bấm hai lần không tạo hoá đơn thứ hai.
export const banTaiKho = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "xuatkho");
  const id = req.data?.PhieuId;
  if (typeof id !== "string" || !/^[A-Za-z0-9]{15,40}$/.test(id)) throw new HttpsError("invalid-argument", "Thiếu mã phiếu.");
  const v = docBanKho(req.data);
  if (typeof v === "string") throw new HttpsError("invalid-argument", v);
  const khId = typeof req.data?.KhachHangId === "string" && req.data.KhachHangId ? req.data.KhachHangId : null;
  const tenLe = typeof req.data?.TenKhach === "string" ? req.data.TenKhach.trim().toLocaleUpperCase("vi").slice(0, 120) : "";
  if (!khId && !tenLe) throw new HttpsError("invalid-argument", "Chưa chọn khách.");
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  const ky = req.data?.ChuKy;
  if (ky != null && (typeof ky !== "string" || !ky.startsWith("data:image/png;base64,") || ky.length > 150000)) throw new HttpsError("invalid-argument", "Ảnh chữ ký không hợp lệ.");
  // Lùi ngày (31/12/2026, Vicky): doanh thu, công nợ, quầy tiền theo ngày bán; tồn kho trừ ngay lúc ghi.
  const ngay = docNgayBan(req.data?.Ngay, new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10));
  if (!ngay) throw new HttpsError("invalid-argument", "Ngày bán không hợp lệ (không sau hôm nay, lùi tối đa 31 ngày).");

  return db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuGiao").doc(id);
    const daCo = await tx.get(ref);
    if (daCo.exists) {
      if (daCo.data()?.TaiKho !== true || daCo.data()?.TaoBoi !== nguoi.uid) throw new HttpsError("already-exists", "Mã phiếu đã dùng — mở lại form.");
      return { id, MaHD: daCo.data()?.MaHD as string };
    }
    const spSnap = await tx.get(db().collection("SanPham"));
    const bang = lapBangTon(spSnap.docs.map((d) => ({ id: d.id, TonTheo: d.data().TonTheo })));
    const sp: Record<string, SpBan> = {};
    for (const d of spSnap.docs) {
      const x = d.data();
      if (x.TrangThai !== "Inactive") sp[d.id] = { Ten: String(x.Ten ?? "").slice(0, 120), DonVi: String(x.DonVi ?? ""), CoVo: x.CoVo === true, GiaBan: Number.isInteger(x.GiaBan) && x.GiaBan >= 0 ? x.GiaBan : 0 };
    }
    const kh = khId ? await tx.get(db().collection("KhachHang").doc(khId)) : null;
    if (kh && (!kh.exists || kh.data()?.TrangThai === "Inactive")) throw new HttpsError("not-found", "Khách không còn trong danh sách (hoặc đã ngưng).");
    if (kh?.data()?.BatBuocKy === true && !ky) throw new HttpsError("invalid-argument", "Khách này bắt buộc ký nhận.");
    const tenKhach = kh ? String(kh.data()?.Ten ?? "") : tenLe;
    const refCn = khId ? db().collection("CongNoKhach").doc(khId) : null;
    const snapCn = refCn ? await tx.get(refCn) : null;
    const giaCoc = kh?.data()?.KhongCocVo === true ? 0 : Number((await tx.get(db().collection("CaiDat").doc("Vo"))).data()?.GiaCocVo ?? GIA_COC_MAC_DINH);
    const p = lapBanKho(v, { sp, khachId: khId, dangNoVo: tongVo(snapCn?.data()?.NoVo), giaCoc, duocTangGia: nguoi.coQuyen("doigia") });
    if (typeof p === "string") throw new HttpsError("invalid-argument", p);

    const xuat = gopTheoTon(Object.fromEntries(p.Dong.map((d) => [d.SanPhamId, d.SoLuong])), bang);
    const refTon = Object.keys(xuat).map((k) => db().collection("TonKho").doc(k));
    const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
    // Kho trên sổ không đủ: app hỏi lại, thủ kho xác nhận thì vẫn ra hoá đơn (hàng thật khách đã cầm) — tồn âm để kiểm kho.
    const thieu = Object.keys(xuat).filter((k, i) => xuat[k] > Number(snapTon[i].data()?.Day ?? 0));
    if (thieu.length && req.data?.ChoAm !== true)
      throw new HttpsError("failed-precondition", `Sổ kho không đủ: ${thieu.map((k) => `${sp[k]?.Ten ?? k} còn ${Number(snapTon[refTon.findIndex((r) => r.id === k)].data()?.Day ?? 0)}`).join(", ")}.`);
    const voThu = p.Vo.reduce((n, x) => n + x.VoThu, 0);
    const voKho = voThu ? await docVoKho(tx) : null;
    // Quầy của người bán trong ngày bán: quầy đã nộp tiền thì mở số kế tiếp.
    let so = 1;
    let quay = await tx.get(db().collection("Chuyen").doc(idQuay(ngay, nguoi.uid, so)));
    while (quay.exists && quay.data()?.NopTien?.TrangThai === "DaNop") quay = await tx.get(db().collection("Chuyen").doc(idQuay(ngay, nguoi.uid, ++so)));
    const refDem = db().collection("BoDem").doc("DonHang");
    const soMa = Number((await tx.get(refDem)).data()?.So ?? 0) + 1;
    const MaHD = "HD" + String(soMa).padStart(6, "0");

    // ── ghi ──
    const luc = FieldValue.serverTimestamp();
    tx.set(refDem, { So: soMa });
    const phaiNop = Number(quay.data()?.NopTien?.PhaiNop ?? 0) + p.TT.TienMat;
    if (quay.exists) tx.update(quay.ref, { NopTien: nopTienQuay(phaiNop), SuaLuc: luc, SuaBoi: nguoi.uid });
    else tx.set(quay.ref, { Ngay: ngay, XeId: XE_KHO, BienSo: TEN_TAI_KHO, SoChuyen: so, TaiXe: { uid: nguoi.uid, HoTen: nguoi.HoTen }, PhuXe: [], ToXeUids: [], DonIds: [],
      TrangThai: "HoanThanh", GhiChu: null, NopTien: nopTienQuay(phaiNop), TaoBoi: nguoi.uid, TaoLuc: luc });
    tx.set(ref, {
      ...p, ChuyenId: quay.ref.id, Ngay: ngay, XeId: XE_KHO, BienSo: TEN_TAI_KHO, SoChuyen: so, DonId: null, TaiCho: true, TaiKho: true, MaHD,
      KhachHangId: khId, TenKhach: tenKhach, DiaChi: String(kh?.data()?.DiaChi ?? ""), DiemGiao: null,
      KhongGiao: false, KhachBaoSai: false, KhachNoiDaDat: null, CoGiaoThieu: false, LyDoGiaoThieu: null,
      CK: p.TT.ChuyenKhoan > 0 ? { TrangThai: "ChoXacNhan", NoiDung: typeof req.data?.NoiDungCK === "string" ? req.data.NoiDungCK.slice(0, 100) : `DPK ${MaHD}` } : null,
      KyNhan: !!ky, GhiChuGiao: ghiChu || null, ...docCanVAT(req.data?.CanVAT, req.data?.TTVat), TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: luc, GioMay: Date.now(),
    });
    if (ky) tx.set(db().collection("ChuKy").doc(id), { Anh: ky, TaoBoi: nguoi.uid, Luc: luc });
    Object.keys(xuat).forEach((k, i) => tx.set(refTon[i], { SanPhamId: k, Ten: sp[k]?.Ten ?? snapTon[i].data()?.Ten ?? k, CoVo: sp[k]?.CoVo ?? snapTon[i].data()?.CoVo ?? false,
      Day: Number(snapTon[i].data()?.Day ?? 0) - xuat[k], CapNhat: luc }, { merge: true }));
    if (voKho) ghiVoKho(tx, voKho, voKho.tong + voThu);
    if (refCn && snapCn) ghiCongNoChuyen(tx, congNoTuPhieu([{ ...p, KhachHangId: khId, TenKhach: tenKhach }]), [refCn], [snapCn], []);
    return { id, MaHD };
  });
});

// Số hoá đơn VAT kế toán đã xuất bên phần mềm HĐĐT (22/12/2026) — app chỉ ghi lại để tra cứu.
export const ghiHoaDonVAT = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "ketoan");
  const id = req.data?.PhieuId;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu hoá đơn.");
  const so = chuanSoVAT(req.data?.So);
  if (so === null) throw new HttpsError("invalid-argument", "Số hoá đơn VAT chỉ gồm chữ, số, dấu / - . (tối đa 30 ký tự).");
  const ngay = req.data?.Ngay;
  if (so && !laNgay(ngay)) throw new HttpsError("invalid-argument", "Ngày hoá đơn VAT không hợp lệ.");
  await db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuGiao").doc(id);
    const s = await tx.get(ref);
    if (!s.exists) throw new HttpsError("not-found", "Hoá đơn không còn (có thể đã huỷ).");
    const cu = s.data()!;
    if (cu.KhongGiao === true) throw new HttpsError("failed-precondition", "Phiếu không giao được — không có gì để xuất VAT.");
    tx.update(ref, { HDVat: so ? { So: so, Ngay: ngay, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp() } : null });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "PhieuGiao", MaDoiTuong: id, TenDoiTuong: `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`,
      MoTa: so ? "Ghi số hoá đơn VAT" : "Xoá số hoá đơn VAT", ThayDoi: [{ Truong: "Hoá đơn VAT", Cu: String(cu.HDVat?.So ?? ""), Moi: so }], LyDo: "" });
  });
  return { ok: true };
});

// Đánh dấu "khách cần lấy VAT" sau khi đã ra hoá đơn (22/12/2026): kế toán mọi hoá đơn,
// người bán tại kho chỉ hoá đơn bán tại kho. Đã có số VAT thì khoá.
export const danhDauVAT = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Chưa đăng nhập.");
  const id = req.data?.PhieuId;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu hoá đơn.");
  const taiKho = (await db().collection("PhieuGiao").doc(id).get()).data()?.TaiKho === true;
  const nguoi = await batBuocQuyen(req, "ketoan").catch((e) => { if (taiKho) return batBuocQuyen(req, "xuatkho"); throw e; });
  const moi = docCanVAT(req.data?.CanVAT, req.data?.TTVat);
  await db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuGiao").doc(id);
    const s = await tx.get(ref);
    if (!s.exists) throw new HttpsError("not-found", "Hoá đơn không còn (có thể đã huỷ).");
    const cu = s.data()!;
    if (cu.KhongGiao === true) throw new HttpsError("failed-precondition", "Phiếu không giao được — không có gì để xuất VAT.");
    if (cu.HDVat) throw new HttpsError("failed-precondition", "Hoá đơn này đã xuất VAT rồi.");
    tx.update(ref, moi);
    const chu = (x: { CanVAT?: boolean; TTVat?: string | null }) => (x.CanVAT ? `Cần VAT${x.TTVat ? `: ${x.TTVat}` : ""}` : "Không");
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "PhieuGiao", MaDoiTuong: id, TenDoiTuong: `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`,
      MoTa: moi.CanVAT ? "Đánh dấu khách cần VAT" : "Bỏ dấu khách cần VAT", ThayDoi: [{ Truong: "Khách cần VAT", Cu: chu(cu), Moi: chu(moi) }], LyDo: "" });
  });
  return { ok: true };
});

const CHUA_CHOT = ["DangGiao", "VeKho"];
const docVoSua = (v: unknown): VoGiao[] | string => {
  if (!Array.isArray(v) || v.length > 5) return "Vỏ không hợp lệ.";
  const n = (x: unknown) => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 100000;
  const kq: VoGiao[] = [];
  for (const x of v as Record<string, unknown>[]) {
    if (typeof x?.SanPhamId !== "string" || ![x.VoThu, x.NoVo, x.CocVo, x.TraNoVo ?? 0, x.HoanCocVo ?? 0].every(n)) return "Số vỏ phải là số nguyên không âm.";
    kq.push({ SanPhamId: x.SanPhamId, Ten: String(x.Ten ?? TEN_VO).slice(0, 60), VoThu: x.VoThu as number, NoVo: x.NoVo as number, CocVo: x.CocVo as number,
      GiaCocVo: typeof x.GiaCocVo === "number" && x.GiaCocVo >= 0 ? x.GiaCocVo : 0, TraNoVo: (x.TraNoVo as number) ?? 0, HoanCocVo: (x.HoanCocVo as number) ?? 0 });
  }
  return kq;
};

export const suaHoaDon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "suahd");
  const id = req.data?.PhieuId;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu hoá đơn.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do sửa.");
  const dongSua = docDongSua(req.data?.Dong);
  if (typeof dongSua === "string") throw new HttpsError("invalid-argument", dongSua);
  const traVeKho = req.data?.TraVeKho === true;

  return db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuGiao").doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Hoá đơn không còn (có thể đã huỷ).");
    const cu = snap.data()!;
    if (cu.KhongGiao === true) throw new HttpsError("failed-precondition", "Phiếu \"không giao được\" — huỷ phiếu để giao lại thay vì sửa.");
    // Sản phẩm THÊM vào hoá đơn (19/12/2026): đọc danh mục — tên, đơn vị, có vỏ, giá bán; không tin app.
    const daCo = new Set(((cu.Dong ?? []) as DongGiao[]).map((d) => d.SanPhamId));
    const idMoi = dongSua.filter((d) => !daCo.has(d.SanPhamId) && d.SoLuong > 0).map((d) => d.SanPhamId);
    const spMoi: Record<string, SpMoi> = {};
    for (const s of await Promise.all(idMoi.map((x) => tx.get(db().collection("SanPham").doc(x))))) {
      const d = s.data();
      if (s.exists && d && d.TrangThai !== "Inactive")
        spMoi[s.id] = { Ten: String(d.Ten ?? "").slice(0, 120), DonVi: String(d.DonVi ?? ""), CoVo: d.CoVo === true, GiaBan: Number.isInteger(d.GiaBan) && d.GiaBan >= 0 ? d.GiaBan : 0 };
    }
    const c = await tx.get(db().collection("Chuyen").doc(String(cu.ChuyenId)));
    const tt = String(c.data()?.TrangThai ?? "");
    const daChot = tt === "HoanThanh";
    if (!daChot && !CHUA_CHOT.includes(tt)) throw new HttpsError("failed-precondition", "Chuyến của hoá đơn này không ở trạng thái sửa được.");
    const luc = FieldValue.serverTimestamp();
    const ten = `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`;
    let sau: Record<string, unknown>;
    let ketQua: { daChot: boolean; noTienThem?: number; noVoThem?: number; traKho?: number };

    if (daChot) {
      const kq = tinhSuaSauChot(cu as PhieuSua, dongSua, spMoi);
      if (typeof kq === "string") throw new HttpsError("invalid-argument", kq);
      const khId: string | null = cu.KhachHangId ?? null;
      const refCn = khId ? db().collection("CongNoKhach").doc(khId) : null;
      const cn = refCn ? (await tx.get(refCn)).data() ?? {} : {};
      // Bán tại kho: kho luôn theo số trên hoá đơn (bớt → về kho, thêm → trừ kho).
      const doiKho = cu.TaiKho === true ? doiKhoKhiSua(cu.Dong as DongGiao[], kq.Dong) : traVeKho ? kq.Giam : {};
      const bang = Object.keys(doiKho).length ? await docBangTon(tx) : {};
      const traKho = gopTheoTon(doiKho, bang);
      const refTon = Object.keys(traKho).map((sp) => db().collection("TonKho").doc(sp));
      const snapTon = await Promise.all(refTon.map((r) => tx.get(r)));
      // ── ghi ──
      sau = { Dong: kq.Dong, Vo: kq.Vo, TT: kq.TT, TienHang: kq.TienHang, PhaiThu: kq.PhaiThu,
        CoGiamGia: coGiamGia(kq.Dong), CoTangGia: coTangGia(kq.Dong), CoGiaoThieu: !cu.TaiCho && coGiaoThieu(kq.Dong) };
      tx.update(ref, { ...sau, DaSuaSauChot: true, SuaLuc: luc, SuaBoi: nguoi.uid, TenNguoiSua: nguoi.HoTen, SoLanSua: FieldValue.increment(1) });
      if (refCn && (kq.NoTienThem || kq.NoVoThem))
        tx.set(refCn, { KhachHangId: khId, TenKhach: cn.TenKhach ?? cu.TenKhach ?? "", NoTien: (cn.NoTien ?? 0) + kq.NoTienThem,
          NoVo: voMap(tongVo(cn.NoVo) + kq.NoVoThem), CapNhat: luc }, { merge: true });
      Object.entries(traKho).forEach(([sp, n], i) => tx.set(refTon[i], { Day: (snapTon[i].data()?.Day ?? 0) + n, CapNhat: luc }, { merge: true }));
      ketQua = { daChot: true, noTienThem: kq.NoTienThem, noVoThem: kq.NoVoThem, traKho: Object.values(traKho).reduce((s, n) => s + n, 0) };
    } else {
      const dong = apDong(cu.Dong as DongGiao[], dongSua, spMoi);
      if (typeof dong === "string") throw new HttpsError("invalid-argument", dong);
      const vo = req.data?.Vo === undefined ? (cu.Vo as VoGiao[]) : docVoSua(req.data.Vo);
      if (typeof vo === "string") throw new HttpsError("invalid-argument", vo);
      // Giá cọc không đổi qua sửa hoá đơn.
      // Hàng của chuyến đã chuyển sang chuyến sau: đổi số giao / vỏ thu sẽ lệch hàng trên xe
      // của chuyến đang chạy → chỉ cho sửa giá, tiền. Đổi số: chốt chuyến rồi sửa (chênh vào công nợ).
      if (c.data()?.HangDaChuyen === true) {
        const sl = (d: { SanPhamId: string; SoLuong: number }[]) => d.map((x) => `${x.SanPhamId}:${x.SoLuong}`).sort().join(",");
        const vt = (v: VoGiao[] | undefined) => (v ?? []).reduce((n, x) => n + x.VoThu, 0);
        if (sl(dong) !== sl(cu.Dong as DongGiao[]) || vt(vo) !== vt(cu.Vo as VoGiao[]))
          throw new HttpsError("failed-precondition", "Hàng chuyến này đã chuyển sang chuyến sau của xe — chưa chốt thì chỉ sửa được giá và tiền. Muốn đổi số lượng / vỏ: thủ kho chốt chuyến trước, rồi sửa (chênh lệch vào công nợ).");
      }
      const giaCoc = (cu.Vo as VoGiao[] | undefined)?.[0]?.GiaCocVo;
      for (const v of vo) if (giaCoc !== undefined) v.GiaCocVo = giaCoc;
      const t = req.data?.TT ?? cu.TT;
      const TT = { TienMat: Number(t?.TienMat), ChuyenKhoan: Number(t?.ChuyenKhoan), GhiNo: Number(t?.GhiNo) };
      if (![TT.TienMat, TT.ChuyenKhoan, TT.GhiNo].every(Number.isInteger)) throw new HttpsError("invalid-argument", "Số tiền không hợp lệ.");
      if (!cu.KhachHangId && TT.GhiNo !== 0) throw new HttpsError("invalid-argument", "Khách lẻ không ghi nợ được.");
      const ck = cu.CK as { TrangThai: string } | null | undefined;
      if (ck && ck.TrangThai !== "ChoXacNhan" && TT.ChuyenKhoan !== cu.TT.ChuyenKhoan)
        throw new HttpsError("failed-precondition", "Chuyển khoản của hoá đơn đã được kế toán xác nhận — không đổi số tiền CK được.");
      const lyDoGiam = typeof req.data?.LyDoGiamGia === "string" && req.data.LyDoGiamGia.trim() ? req.data.LyDoGiamGia.trim().slice(0, 200) : cu.LyDoGiamGia ?? null;
      const lyDoThieu = typeof req.data?.LyDoGiaoThieu === "string" && req.data.LyDoGiaoThieu.trim() ? req.data.LyDoGiaoThieu.trim().slice(0, 200) : cu.LyDoGiaoThieu ?? null;
      const loi = kiemTraPhieuGiao({ Dong: dong, Vo: vo, TT, LyDoGiaoThieu: lyDoThieu, LyDoGiamGia: lyDoGiam, KhongGiao: false,
        taiCho: cu.TaiCho === true, duocTangGia: nguoi.coQuyen("doigia") });
      if (loi) throw new HttpsError("invalid-argument", loi);
      const CK = TT.ChuyenKhoan > 0
        ? (ck && ck.TrangThai !== "ChoXacNhan" ? ck : { ...(ck ?? {}), TrangThai: "ChoXacNhan", NoiDung: (ck as { NoiDung?: string } | null)?.NoiDung ?? `DPK HD ${id.slice(0, 8)}` })
        : null;
      const th = tienHang(dong), coc = tienCoc(vo);
      sau = { Dong: dong, Vo: vo, TT, TienHang: th, TienCoc: coc, PhaiThu: th + coc, CK,
        CoGiamGia: coGiamGia(dong), CoTangGia: coTangGia(dong), LyDoGiamGia: coGiamGia(dong) || coTangGia(dong) ? lyDoGiam : null,
        CoGiaoThieu: !cu.TaiCho && coGiaoThieu(dong), LyDoGiaoThieu: !cu.TaiCho && coGiaoThieu(dong) ? lyDoThieu : null };
      tx.update(ref, { ...sau, SuaLuc: luc, SuaBoi: nguoi.uid, TenNguoiSua: nguoi.HoTen, SoLanSua: FieldValue.increment(1) });
      ketQua = { daChot: false };
    }
    tx.set(db().collection("PhieuGiaoSua").doc(), { PhieuId: id, Loai: "Sua", DaChot: daChot, ChoSoat: daChot, TraVeKho: daChot && traVeKho,
      Truoc: cu, Sau: sau, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "PhieuGiao", MaDoiTuong: id, TenDoiTuong: ten,
      MoTa: daChot ? "Sửa hoá đơn đã chốt (chênh lệch vào công nợ)" : "Sửa hoá đơn (chưa chốt chuyến)",
      ThayDoi: soSanh({ Dong: cu.Dong, TT: cu.TT, Vo: cu.Vo }, { Dong: sau.Dong, TT: sau.TT, Vo: sau.Vo }), LyDo: lyDo });
    return ketQua;
  });
});

/**
 * Kế toán nhận tiền tài xế (23/12/2026, Vicky): Buoc "dem" = ghi số đếm được rồi mới trả
 * số phải nộp; Buoc "nhan" = nhận theo số đếm gần nhất. Xem nhanTienLogic.ts.
 */
export const nhanTienNop = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhantien");
  const id = req.data?.ChuyenId;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  return db().runTransaction(async (tx) => {
    const ref = db().collection("Chuyen").doc(id);
    const c = (await tx.get(ref)).data();
    if (!c) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
    const nt = c.NopTien as NopTien | undefined;
    if (req.data?.Buoc === "dem") {
      const dem = ghiDem(nt, req.data?.SoDem);
      if (typeof dem === "string") throw new HttpsError("failed-precondition", dem);
      tx.update(ref, { "NopTien.Dem": { ...dem, Boi: nguoi.uid, TenNguoi: nguoi.HoTen } });
      return { PhaiNop: nt!.PhaiNop };
    }
    const kq = nhanTien(nt, req.data?.PhaiNop, lyDo);
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
    tx.update(ref, { NopTien: { ...nt, ...kq, TrangThai: "DaNop", Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: FieldValue.serverTimestamp() } });
    const dem = nt!.Dem as { LanDau: number; SoLan: number };
    if (kq.ChenhLech || dem.LanDau !== kq.SoNhan)
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "Chuyen", MaDoiTuong: id, TenDoiTuong: `${String(c.BienSo ?? "")} C${String(c.SoChuyen ?? "")} · ${String(c.Ngay ?? "")}`,
        MoTa: `Nhận tiền tài xế${kq.ChenhLech ? (kq.ChenhLech < 0 ? " — THIẾU" : " — DƯ") : " — khớp sau khi đếm lại"}`,
        ThayDoi: soSanh({}, { "Phải nộp": nt!.PhaiNop, "Đếm lần đầu": dem.LanDau, "Đã nhận": kq.SoNhan, "Chênh lệch": kq.ChenhLech }), LyDo: lyDo });
    return { ChenhLech: kq.ChenhLech };
  });
});

/**
 * Gộp khách trùng (30/12/2026, Vicky): chỉ Admin. Dồn đơn, hoá đơn, phiếu thu, tất toán, công nợ của
 * BoId vào GiuId; BoId ngưng dùng, ghi GopVao. Chứng từ giữ dấu khách cũ ở KhachCu. XemTruoc: chỉ đếm.
 * Gọi lại với cùng cặp = gộp nốt chứng từ về muộn (máy tài xế mất sóng). Quy tắc: gopKhachLogic.ts.
 */
export const gopKhach = onCall({ timeoutSeconds: 120, memory: "512MiB" }, async (req) => {
  const uid = await batBuocLaAdmin(req);
  const { GiuId: giuId, BoId: boId } = (req.data ?? {}) as Record<string, unknown>;
  const xem = req.data?.XemTruoc === true;
  if (typeof giuId !== "string" || !giuId || typeof boId !== "string" || !boId) throw new HttpsError("invalid-argument", "Chưa chọn đủ hai khách.");
  const C = (t: string) => db().collection(t);
  return db().runTransaction(async (tx) => {
    const [giu, bo, cnGiu, cnBo] = await Promise.all([tx.get(C("KhachHang").doc(giuId)), tx.get(C("KhachHang").doc(boId)), tx.get(C("CongNoKhach").doc(giuId)), tx.get(C("CongNoKhach").doc(boId))]);
    const g = giu.data(), b = bo.data();
    const loi = loiGopKhach(giuId, g, boId, b);
    if (loi) throw new HttpsError("failed-precondition", loi);
    const ct = await Promise.all(NOI_CO_KHACH.map((t) => tx.get(C(t).where("KhachHangId", "==", boId))));
    const [don, hd, thu] = ct;
    if (ct.reduce((s, x) => s + x.size, 0) > 3000) throw new HttpsError("failed-precondition", "Khách có hơn 3.000 chứng từ, chưa gộp được trong một lần.");
    // Đơn đang trên xe: tài xế có thể đang mất sóng, phiếu giao gửi lên sau sẽ mang mã khách cũ.
    const chIds = [...new Set(don.docs.filter((d) => d.data().TrangThai === "DaGan").map((d) => String(d.data().ChuyenId ?? "")).filter(Boolean))];
    for (const c of await Promise.all(chIds.map((id) => tx.get(C("Chuyen").doc(id)))))
      if (["DaXuatKho", "DangGiao"].includes(c.data()?.TrangThai)) throw new HttpsError("failed-precondition", `${String(b!.Ten)} còn đơn đang trên xe ${c.data()!.BienSo} · C${c.data()!.SoChuyen}. Giao xong rồi gộp.`);
    const [vt, anh, diemVT, diemAnh, daGop] = await Promise.all([
      Promise.all([giuId, boId].map((id) => tx.get(C("ViTriKhach").doc(id)))),
      Promise.all([giuId, boId].map((id) => tx.get(C("AnhNhaKhach").doc(id)))),
      ...["ViTriKhach", "AnhNhaKhach"].map((t) => tx.get(C(t).orderBy(FieldPath.documentId()).startAt(`${boId}__`).endAt(`${boId}__~`))),
      tx.get(C("KhachHang").where("GopVao", "==", boId)),
    ] as const) as [DocumentSnapshot[], DocumentSnapshot[], QuerySnapshot, QuerySnapshot, QuerySnapshot];
    const diemGiu = await Promise.all([diemVT, diemAnh].map((s) => Promise.all(s.docs.map((d) => tx.get(d.ref.parent.doc(giuId + d.id.slice(boId.length)))))));
    const no = gopCongNo(cnGiu.data(), cnBo.data());
    const kq = { Don: don.size, HoaDon: hd.size, PhieuThu: thu.size, NoGiu: Number(cnGiu.data()?.NoTien ?? 0), NoBo: Number(cnBo.data()?.NoTien ?? 0), NoTien: no.NoTien,
      VoGiu: tongVo(cnGiu.data()?.NoVo), VoBo: tongVo(cnBo.data()?.NoVo), NoVo: tongVo(no.NoVo) };
    if (xem) return kq;

    const luc = FieldValue.serverTimestamp(), ten = String(g!.Ten ?? ""), tenBo = String(b!.Ten ?? "");
    for (const s of ct) for (const d of s.docs) tx.update(d.ref, { KhachHangId: giuId, TenKhach: ten, KhachCu: { id: boId, Ten: String(d.data().TenKhach ?? tenBo) } });
    if (cnBo.exists) {
      tx.set(cnGiu.ref, { ...(cnGiu.data() ?? {}), KhachHangId: giuId, TenKhach: ten, ...no, CapNhat: luc });
      tx.set(cnBo.ref, { KhachHangId: boId, TenKhach: tenBo, NoTien: 0, NoVo: {}, CocVo: {}, TienCoc: 0, GopVao: giuId, CapNhat: luc });
    }
    const chep = (nguon: DocumentSnapshot, dich: DocumentSnapshot, khoa: string) => {
      const v = nguon.data();
      if (v && v[khoa] != null && dich.data()?.[khoa] == null) { const { NhatKyId: _, ...x } = v; tx.set(dich.ref, x); }
    };
    chep(vt[1], vt[0], "Lat"); chep(anh[1], anh[0], "Anh");
    diemVT.docs.forEach((d, i) => chep(d, diemGiu[0][i], "Lat")); diemAnh.docs.forEach((d, i) => chep(d, diemGiu[1][i], "Anh"));
    const dien = dienKhach(g!, b!);
    tx.update(giu.ref, { ...dien, SuaLuc: luc, SuaBoi: uid });
    tx.update(bo.ref, { TrangThai: "Inactive", GopVao: giuId, SuaLuc: luc, SuaBoi: uid });
    for (const d of daGop.docs) tx.update(d.ref, { GopVao: giuId });
    const ma = (k: Record<string, unknown>) => `${k.MaKH ? `${String(k.MaKH)} ` : ""}${String(k.Ten ?? "")}`;
    const dem = `${don.size} đơn, ${hd.size} hoá đơn, ${thu.size} phiếu thu`;
    ghiNhatKy(tx, { NguoiSua: uid, HanhDong: "sua", BoSuuTap: "KhachHang", MaDoiTuong: giuId, TenDoiTuong: ten, MoTa: `Nhận gộp từ ${ma(b!)}: ${dem}`,
      ThayDoi: [{ Truong: "NoTien", Cu: String(kq.NoGiu), Moi: String(kq.NoTien) }, ...Object.entries(dien).map(([k, v]) => ({ Truong: k, Cu: "", Moi: String(v) }))] });
    ghiNhatKy(tx, { NguoiSua: uid, HanhDong: "trangthai", BoSuuTap: "KhachHang", MaDoiTuong: boId, TenDoiTuong: tenBo, MoTa: `Gộp vào ${ma(g!)}: ${dem}`,
      ThayDoi: [{ Truong: "GopVao", Cu: "", Moi: ma(g!) }, { Truong: "NoTien", Cu: String(kq.NoBo), Moi: "0" }] });
    return kq;
  });
});

/** Hoá đơn cũ của khách "theo dõi vỏ, không tính cọc": bỏ tiền cọc, chuyển sang sổ vỏ (23/12/2026) — boCocVoLogic.ts. */
export const boCocVoHoaDon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "suahd");
  const khId = req.data?.KhachHangId;
  const ids = req.data?.PhieuIds;
  if (typeof khId !== "string" || !khId) throw new HttpsError("invalid-argument", "Thiếu khách.");
  if (!Array.isArray(ids) || !ids.length || ids.length > 50 || ids.some((x) => typeof x !== "string" || !x) || new Set(ids).size !== ids.length)
    throw new HttpsError("invalid-argument", "Chọn từ 1 đến 50 hoá đơn.");
  return db().runTransaction(async (tx) => {
    const kh = (await tx.get(db().collection("KhachHang").doc(khId))).data();
    if (kh?.KhongCocVo !== true) throw new HttpsError("failed-precondition", "Khách này chưa tick \"Theo dõi vỏ, không tính cọc\".");
    const phieu = await Promise.all((ids as string[]).map((x) => tx.get(db().collection("PhieuGiao").doc(x))));
    const chuyen = new Map<string, string>();
    for (const s of phieu) {
      const d = s.data();
      if (!d || d.KhachHangId !== khId) throw new HttpsError("not-found", "Có hoá đơn không còn, hoặc không phải của khách này.");
      if (!coTinhCoc(d)) throw new HttpsError("failed-precondition", "Có hoá đơn đã chuyển rồi — tải lại trang.");
      chuyen.set(String(d.ChuyenId), "");
    }
    for (const s of await Promise.all([...chuyen.keys()].map((x) => tx.get(db().collection("Chuyen").doc(x))))) {
      const tt = String(s.data()?.TrangThai ?? "");
      if (tt !== "HoanThanh" && !CHUA_CHOT.includes(tt)) throw new HttpsError("failed-precondition", "Có hoá đơn thuộc chuyến không sửa được.");
      chuyen.set(s.id, tt);
    }
    const refCn = db().collection("CongNoKhach").doc(khId);
    const cn = (await tx.get(refCn)).data() ?? {};
    const tong = { NoTien: 0, NoVo: 0, CocVo: 0, TienCoc: 0 };
    const luc = FieldValue.serverTimestamp();
    const lyDo = "Khách theo dõi vỏ, không tính cọc";
    for (const s of phieu) {
      const cu = s.data()!;
      const daChot = chuyen.get(String(cu.ChuyenId)) === "HoanThanh";
      const sau = boCoc({ Vo: cu.Vo as VoGiao[], TT: cu.TT, TienHang: tienHang(cu.Dong as DongGiao[]) });
      if (daChot) {
        const c = chenhCongNo(cu as unknown as PhieuTinh, { ...cu, ...sau } as unknown as PhieuTinh);
        for (const k of Object.keys(tong) as (keyof typeof tong)[]) tong[k] += c[k];
      }
      tx.update(s.ref, { ...sau, ...(daChot ? { DaSuaSauChot: true } : {}), SuaLuc: luc, SuaBoi: nguoi.uid, TenNguoiSua: nguoi.HoTen, SoLanSua: FieldValue.increment(1) });
      tx.set(db().collection("PhieuGiaoSua").doc(), { PhieuId: s.id, Loai: "Sua", DaChot: daChot, ChoSoat: daChot, TraVeKho: false,
        Truoc: cu, Sau: { ...sau, Dong: cu.Dong }, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "PhieuGiao", MaDoiTuong: s.id, TenDoiTuong: `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`,
        MoTa: "Bỏ tiền cọc vỏ, chuyển sang sổ vỏ", ThayDoi: soSanh({ TT: cu.TT, Vo: cu.Vo }, { TT: sau.TT, Vo: sau.Vo }), LyDo: lyDo });
    }
    if (Object.values(tong).some((n) => n !== 0))
      tx.set(refCn, { ...cn, KhachHangId: khId, TenKhach: cn.TenKhach ?? kh.Ten ?? "", NoTien: (cn.NoTien ?? 0) + tong.NoTien, NoVo: voMap(tongVo(cn.NoVo) + tong.NoVo),
        CocVo: voMap(tongVo(cn.CocVo) + tong.CocVo), TienCoc: (cn.TienCoc ?? 0) + tong.TienCoc, CapNhat: luc });
    return { so: phieu.length, noTien: tong.NoTien, noVo: tong.NoVo };
  });
});

/** Tài xế nộp bù tiền còn thiếu (23/12/2026, Vicky) — xem nopBuLogic.ts. Tiền vào sổ quỹ ngày nộp. */
export const nopBuTaiXe = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhantien");
  const uid = req.data?.TaiXeUid;
  if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Thiếu tài xế.");
  const ghiChu = typeof req.data?.GhiChu === "string" ? req.data.GhiChu.trim().slice(0, 300) : "";
  const ref = db().collection("NopBu").doc();
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(db().collection("Chuyen").where("NopTien.ChenhLech", "<", 0));
    const cua = snap.docs.filter((x) => x.data().TaiXe?.uid === uid);
    const phan = chiaNopBu(cua.map((x) => ({ ...(x.data() as Omit<ChuyenThieu, "id">), id: x.id })), req.data?.SoTien, req.data?.ThayThieu);
    if (typeof phan === "string") throw new HttpsError("failed-precondition", phan);
    for (const p of phan) tx.update(db().collection("Chuyen").doc(p.ChuyenId), { "NopTien.DaBu": FieldValue.increment(p.SoTien) });
    const hoTen = String(cua[0].data().TaiXe.HoTen ?? "");
    tx.set(ref, { TaiXeUid: uid, HoTen: hoTen, SoTien: req.data.SoTien, PhanBo: phan, GhiChu: ghiChu || null,
      Ngay: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), TaoBoi: nguoi.uid, TenNguoiTao: nguoi.HoTen, TaoLuc: FieldValue.serverTimestamp() });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "NopBu", MaDoiTuong: ref.id, TenDoiTuong: hoTen, MoTa: "Tài xế nộp bù tiền thiếu",
      ThayDoi: soSanh({}, { SoTien: req.data.SoTien }), LyDo: ghiChu });
  });
  return { id: ref.id };
});

/** Huỷ phiếu nộp bù ghi nhầm: khoản thiếu hiện lại, sổ quỹ bỏ dòng thu. */
export const huyNopBu = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "nhantien");
  const id = req.data?.Id;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu phiếu.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do huỷ.");
  await db().runTransaction(async (tx) => {
    const ref = db().collection("NopBu").doc(id);
    const p = (await tx.get(ref)).data();
    if (!p) throw new HttpsError("not-found", "Không tìm thấy phiếu.");
    if (p.Huy === true) throw new HttpsError("failed-precondition", "Phiếu này đã huỷ rồi.");
    for (const x of p.PhanBo as PhanBu[]) tx.update(db().collection("Chuyen").doc(x.ChuyenId), { "NopTien.DaBu": FieldValue.increment(-x.SoTien) });
    tx.update(ref, { Huy: true, LyDoHuy: lyDo, HuyBoi: nguoi.uid, TenNguoiHuy: nguoi.HoTen, HuyLuc: FieldValue.serverTimestamp() });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "huy", BoSuuTap: "NopBu", MaDoiTuong: id, TenDoiTuong: String(p.HoTen ?? ""), MoTa: "Huỷ phiếu nộp bù",
      ThayDoi: soSanh({ SoTien: p.SoTien }, {}), LyDo: lyDo });
  });
  return { ok: true };
});

/**
 * Sửa TIỀN ĐÃ THU gõ sai (23/12/2026, Vicky) — xem suaThuLogic.ts. Loai PhieuGiao =
 * tiền thu khi giao (TTHD…, quyền suahd); PhieuThu = phiếu thu nợ (PT-…, quyền thuno).
 * Một transaction: phiếu + nợ khách + tiền tài xế phải nộp + bản soát + nhật ký.
 */
export const suaTienThu = onCall(async (req) => {
  const loai = req.data?.Loai;
  if (loai !== "PhieuGiao" && loai !== "PhieuThu") throw new HttpsError("invalid-argument", "Thiếu loại phiếu.");
  const nguoi = await batBuocQuyen(req, loai === "PhieuGiao" ? "suahd" : "thuno");
  const id = req.data?.Id;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu phiếu.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do sửa.");
  const moi = { TienMat: req.data?.TienMat, ChuyenKhoan: req.data?.ChuyenKhoan, DoiSoNhan: req.data?.DoiSoNhan === true };

  return db().runTransaction(async (tx) => {
    const ref = db().collection(loai).doc(id);
    const cu = (await tx.get(ref)).data();
    if (!cu) throw new HttpsError("not-found", "Phiếu không còn (có thể đã huỷ).");
    const giao = loai === "PhieuGiao";
    if (giao && cu.KhongGiao === true) throw new HttpsError("failed-precondition", "Phiếu \"không giao được\" — không có tiền để sửa.");
    const vanPhong = !giao && cu.Nguon === "VanPhong";
    const c = cu.ChuyenId ? await tx.get(db().collection("Chuyen").doc(String(cu.ChuyenId))) : null;
    const tt = String(c?.data()?.TrangThai ?? "");
    if (giao && tt !== "HoanThanh" && !CHUA_CHOT.includes(tt)) throw new HttpsError("failed-precondition", "Chuyến của hoá đơn này không ở trạng thái sửa được.");
    const daGhiSo = giao ? tt === "HoanThanh" : cu.DaGhiSo === true;
    const khId: string | null = cu.KhachHangId ?? null;
    const refCn = khId ? db().collection("CongNoKhach").doc(khId) : null;
    const cn = refCn ? (await tx.get(refCn)).data() ?? {} : {};
    const tien = giao ? cu.TT : cu;
    // Người sửa có thể mở form từ lâu — phiếu đã đổi thì phải xem lại, không ghi đè.
    if (Number(req.data?.CuTienMat) !== tien.TienMat || Number(req.data?.CuChuyenKhoan) !== tien.ChuyenKhoan)
      throw new HttpsError("failed-precondition", "Phiếu vừa được người khác sửa — mở lại để xem số mới.");
    const ck = cu.CK as { TrangThai: string; NoiDung?: string } | null | undefined;
    // Ngày thanh toán chỉ đổi được ở phiếu văn phòng; tài xế thu thì theo ngày chuyến.
    const ngayCu = String(cu.Ngay ?? "");
    const ngay = docNgayThu(vanPhong ? req.data?.Ngay : undefined, new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), ngayCu);
    if ("loi" in ngay) throw new HttpsError("invalid-argument", ngay.loi);
    const doiNgay = ngay.ngay !== ngayCu;
    const kq = tinhSuaThu({
      loai, KhachHangId: khId, TienMat: tien.TienMat, ChuyenKhoan: tien.ChuyenKhoan, GhiNo: giao ? cu.TT.GhiNo : 0, ttCK: ck?.TrangThai ?? null,
      daGhiSo, vanPhong, NoTien: cn.NoTien ?? 0, PhanBo: (cu.PhanBo ?? []) as PhanBoThu[],
      nopTien: daGhiSo && !vanPhong && tt === "HoanThanh" ? ((c!.data()!.NopTien as NopTien | undefined) ?? null) : null,
    }, { ...moi, DoiNgay: doiNgay }, { xacNhanCK: nguoi.coQuyen("thuno"), nhanTien: nguoi.coQuyen("nhantien") });
    if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);

    const luc = FieldValue.serverTimestamp();
    const CK = kq.ck === "giu" ? ck ?? null : kq.ck === "bo" ? null
      : { NoiDung: ck?.NoiDung ?? `DPK ${giao ? "HD" : "NO"} ${id.slice(0, 8)}`, TrangThai: kq.ck === "thay" ? "DaXacNhan" : "ChoXacNhan", ...(kq.ck === "thay" ? { Boi: nguoi.uid } : {}) };
    const TT = { TienMat: moi.TienMat, ChuyenKhoan: moi.ChuyenKhoan, GhiNo: kq.GhiNo };
    const dau = { SuaLuc: luc, SuaBoi: nguoi.uid, TenNguoiSua: nguoi.HoTen, SoLanSua: FieldValue.increment(1) };
    tx.update(ref, giao ? { TT, CK, ...dau, ...(daGhiSo ? { DaSuaSauChot: true } : {}) }
      : { TienMat: TT.TienMat, ChuyenKhoan: TT.ChuyenKhoan, CK, PhanBo: kq.PhanBo.length ? kq.PhanBo : null, ...(doiNgay ? { Ngay: ngay.ngay } : {}), ...dau });
    if (refCn && kq.NoTienThem)
      tx.set(refCn, { KhachHangId: khId, TenKhach: cn.TenKhach ?? cu.TenKhach ?? "", NoTien: (cn.NoTien ?? 0) + kq.NoTienThem, CapNhat: luc }, { merge: true });
    if (kq.nopTien) tx.update(c!.ref, { NopTien: kq.nopTien, SuaLuc: luc, SuaBoi: nguoi.uid });
    // Bản soát: người khác xem lại ở Kế toán (sửa bớt tiền đã thu là đường dễ thất thoát).
    const TTcu = { TienMat: tien.TienMat, ChuyenKhoan: tien.ChuyenKhoan, GhiNo: giao ? cu.TT.GhiNo : 0 };
    tx.set(db().collection("PhieuGiaoSua").doc(), { PhieuId: id, Loai: "Sua", LaTienThu: true, LaPhieuThu: !giao, DaChot: daGhiSo, ChoSoat: daGhiSo, TraVeKho: false,
      Truoc: giao ? cu : { ...cu, Dong: [], TT: TTcu }, Sau: { Dong: giao ? cu.Dong : [], ...(giao ? { Vo: cu.Vo ?? [], PhaiThu: cu.PhaiThu } : {}), ...(doiNgay ? { Ngay: ngay.ngay } : {}), TT },
      NoTienThem: kq.NoTienThem, NopTien: kq.nopTien, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: loai, MaDoiTuong: id, TenDoiTuong: `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`,
      MoTa: (giao ? "Sửa tiền thu khi giao hàng" : "Sửa phiếu thu nợ") + (moi.DoiSoNhan && kq.nopTien ? " (đổi cả số kế toán đã nhận)" : ""),
      ThayDoi: soSanh({ TT: TTcu, Ngay: ngayCu }, { TT, ...(doiNgay ? { Ngay: ngay.ngay } : {}) }), LyDo: lyDo });
    return { NoTien: khId && daGhiSo ? (cn.NoTien ?? 0) + kq.NoTienThem : null, ChoXacNhanCK: kq.ck === "cho", nopTien: kq.nopTien ? { PhaiNop: kq.nopTien.PhaiNop, TrangThai: kq.nopTien.TrangThai } : null };
  });
});

export const huyHoaDon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "huyhd");
  const id = req.data?.PhieuId;
  if (typeof id !== "string" || !id) throw new HttpsError("invalid-argument", "Thiếu hoá đơn.");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do huỷ.");

  return db().runTransaction(async (tx) => {
    const ref = db().collection("PhieuGiao").doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Hoá đơn không còn (có thể đã huỷ).");
    const cu = snap.data()!;
    const c = await tx.get(db().collection("Chuyen").doc(String(cu.ChuyenId)));
    const tt = String(c.data()?.TrangThai ?? "");
    const daChot = tt === "HoanThanh";
    if (!daChot && !CHUA_CHOT.includes(tt)) throw new HttpsError("failed-precondition", "Chuyến của hoá đơn này không ở trạng thái huỷ được.");
    if (!daChot && c.data()?.HangDaChuyen === true)
      throw new HttpsError("failed-precondition", "Hàng chuyến này đã chuyển sang chuyến sau của xe — không huỷ để giao lại được. Thủ kho chốt chuyến trước, rồi huỷ (= khách trả hàng, hàng về kho).");
    const khId: string | null = cu.KhachHangId ?? null;
    const refCn = khId ? db().collection("CongNoKhach").doc(khId) : null;
    const cn = refCn ? (await tx.get(refCn)).data() ?? {} : {};
    const refDon = cu.DonId ? db().collection("DonHang").doc(String(cu.DonId)) : null;
    const don = refDon ? await tx.get(refDon) : null;
    if (don?.data()?.GiaoLaiDon) throw new HttpsError("failed-precondition", "Đơn này đã được lên đơn giao lại — huỷ phiếu thì khách có hai đơn. Sửa / huỷ ở đơn giao lại.");
    const anhPhieu = await tx.get(db().collection("AnhPhieuGiao").where("PhieuId", "==", id).select());
    const luc = FieldValue.serverTimestamp();
    const ck = cu.CK as { TrangThai: string } | null | undefined;
    const ckDaXuLy = !!ck && ck.TrangThai !== "ChoXacNhan" && (cu.TT?.ChuyenKhoan ?? 0) > 0;

    let traKho: Record<string, number> = {};
    let snapTon: FirebaseFirestore.DocumentSnapshot[] = [];
    let dNo: { NoTien: number; NoVo: number; CocVo: number; TienCoc: number } = { NoTien: 0, NoVo: 0, CocVo: 0, TienCoc: 0 };
    const taiKho = cu.TaiKho === true;
    let traTienMat = 0, voTra = 0;
    let voKho: SoVoKho | null = null;
    if (taiKho) {
      const kq = tinhHuyBanKho(cu as Parameters<typeof tinhHuyBanKho>[0], c.data()?.NopTien?.TrangThai === "DaNop");
      if (typeof kq === "string") throw new HttpsError("failed-precondition", kq);
      dNo = { NoTien: kq.NoTien, NoVo: kq.NoVo, CocVo: kq.CocVo, TienCoc: kq.TienCoc };
      traTienMat = kq.TraTienMat; voTra = kq.VoTra;
      traKho = gopTheoTon(kq.TraKho, await docBangTon(tx));
      snapTon = await Promise.all(Object.keys(traKho).map((sp) => tx.get(db().collection("TonKho").doc(sp))));
      if (voTra) voKho = await docVoKho(tx);
    } else if (daChot) {
      const kq = tinhHuySauChot(cu as PhieuTinh);
      if (!khId && (cu.TT?.GhiNo ?? 0) === 0 && (cu.TT?.TienMat ?? 0) + (cu.TT?.ChuyenKhoan ?? 0) > 0)
        throw new HttpsError("failed-precondition", "Khách lẻ: không ghi được khoản trả lại tiền vào công nợ — hoàn tiền trực tiếp rồi ghi chi phí / sổ quỹ.");
      dNo = kq;
      traKho = gopTheoTon(kq.TraKho, await docBangTon(tx));
      snapTon = await Promise.all(Object.keys(traKho).map((sp) => tx.get(db().collection("TonKho").doc(sp))));
    } else if (ckDaXuLy) {
      // CK đã xác nhận (tiền đã vào) hoặc "không thấy" (đã cộng vào nợ) → đảo về.
      if (!khId) throw new HttpsError("failed-precondition", "Khách lẻ đã có chuyển khoản được xác nhận — không huỷ được, dùng sửa hoá đơn.");
      dNo.NoTien = 0 - cu.TT.ChuyenKhoan;
    }

    // ── ghi ──
    tx.set(db().collection("PhieuGiaoSua").doc(), { PhieuId: id, Loai: "Huy", DaChot: daChot, ChoSoat: daChot, Truoc: cu, Sau: null,
      CongNo: dNo, TraKho: traKho, LyDo: lyDo, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc });
    tx.delete(ref);
    tx.delete(db().collection("ChuKy").doc(id));
    for (const a of anhPhieu.docs) tx.delete(a.ref);
    if (traTienMat) tx.update(c.ref, { NopTien: nopTienQuay(Number(c.data()?.NopTien?.PhaiNop ?? 0) - traTienMat), SuaLuc: luc, SuaBoi: nguoi.uid });
    if (voKho) ghiVoKho(tx, voKho, voKho.tong - voTra);
    if (refCn && (dNo.NoTien || dNo.NoVo || dNo.CocVo || dNo.TienCoc))
      tx.set(refCn, { KhachHangId: khId, TenKhach: cn.TenKhach ?? cu.TenKhach ?? "", NoTien: (cn.NoTien ?? 0) + dNo.NoTien,
        NoVo: voMap(tongVo(cn.NoVo) + dNo.NoVo), CocVo: voMap(tongVo(cn.CocVo) + dNo.CocVo), TienCoc: (cn.TienCoc ?? 0) + dNo.TienCoc, CapNhat: luc }, { merge: true });
    Object.entries(traKho).forEach(([, n], i) => tx.set(snapTon[i].ref, { Day: (snapTon[i].data()?.Day ?? 0) + n, CapNhat: luc }, { merge: true }));
    if (refDon && don?.exists) {
      if (daChot) tx.update(refDon, { TrangThai: "Huy", LyDoHuy: `Huỷ hoá đơn (khách trả hàng): ${lyDo}`, SuaLuc: luc, SuaBoi: nguoi.uid });
      else tx.update(refDon, { TrangThai: "DaGan", PhieuGiaoId: FieldValue.delete(), SuaLuc: luc, SuaBoi: nguoi.uid });
    }
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "huy", BoSuuTap: "PhieuGiao", MaDoiTuong: id, TenDoiTuong: `${String(cu.TenKhach ?? "")} · ${String(cu.Ngay ?? "")}`,
      MoTa: taiKho ? "Huỷ hoá đơn bán tại kho" : daChot ? "Huỷ hoá đơn đã chốt (khách trả hàng)" : "Huỷ hoá đơn (chưa chốt — đơn chờ giao lại)",
      ThayDoi: [{ Truong: "Phải thu", Cu: String(cu.PhaiThu ?? ""), Moi: "" }], LyDo: lyDo });
    return { daChot, noTien: dNo.NoTien, traKho: Object.values(traKho).reduce((s, n) => s + n, 0), chuyenVeKho: tt === "VeKho", taiKho, traTienMat, voTra };
  });
});

// ── Đổi xe cho đơn đã gán (21/12/2026, Vicky) ──────────────────────────
// Đơn xếp nhầm xe, kể cả khi chuyến đã xuất kho / đang giao. Chỉ khi đơn chưa có phiếu giao.
// • Sang chuyến CHƯA xuất kho / trả về chờ gán: hàng của đơn (nếu đã lên xe cũ) nằm lại
//   xe cũ (hàng còn trên xe khi chốt); chuyến mới xuất kho theo đơn như thường.
// • Sang chuyến ĐANG CHẠY của xe khác (22/12/2026): chuyển luôn HÀNG của đơn từ xe cũ sang
//   xe mới trên sổ (TrenXe + PhieuXuat hai xe) — hai xe gặp nhau sang hàng, hoặc xe mới
//   dùng hàng dư của nó. Xe cũ phải còn đủ hàng (đã trừ phần đã giao).
// Luật PhieuGiao kiểm DonHang.ChuyenId → tài xế xe cũ (kể cả mất sóng) không ghi giao đơn này nữa.
export const doiChuyenDon = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "dieuphoi");
  const donId = req.data?.DonId;
  const moiId = req.data?.ChuyenMoi ?? null;
  if (typeof donId !== "string" || !donId) throw new HttpsError("invalid-argument", "Thiếu đơn.");
  if (moiId !== null && (typeof moiId !== "string" || !moiId)) throw new HttpsError("invalid-argument", "Chuyến mới không hợp lệ.");
  const CHAY = ["LapKeHoach", "DaXuatKho", "DangGiao"];
  return db().runTransaction(async (tx) => {
    const refD = db().collection("DonHang").doc(donId);
    const d = (await tx.get(refD)).data();
    if (!d) throw new HttpsError("not-found", "Không tìm thấy đơn.");
    if (d.TrangThai !== "DaGan" || typeof d.ChuyenId !== "string") throw new HttpsError("failed-precondition", "Đơn không còn ở trạng thái đã gán xe.");
    if ((await tx.get(db().collection("PhieuGiao").doc(donId))).exists) throw new HttpsError("failed-precondition", "Tài xế đã ghi giao đơn này — sửa qua hoá đơn.");
    if (moiId === d.ChuyenId) throw new HttpsError("failed-precondition", "Đơn đang ở chuyến này rồi.");
    const refCu = db().collection("Chuyen").doc(d.ChuyenId);
    const cu = (await tx.get(refCu)).data();
    if (!cu || !CHAY.includes(cu.TrangThai)) throw new HttpsError("failed-precondition", "Chuyến cũ đã kết thúc — không đổi xe được.");
    const refMoi = moiId ? db().collection("Chuyen").doc(moiId) : null;
    const moi = refMoi ? (await tx.get(refMoi)).data() : null;
    if (refMoi && !moi) throw new HttpsError("not-found", "Không tìm thấy chuyến mới.");
    if (moi && !CHAY.includes(moi.TrangThai)) throw new HttpsError("failed-precondition", "Chuyến mới đã kết thúc / huỷ.");
    const cuChay = cu.TrangThai !== "LapKeHoach";
    const moiChay = !!moi && moi.TrangThai !== "LapKeHoach";
    if (moiChay && !cuChay) throw new HttpsError("failed-precondition", "Chuyến cũ chưa xuất kho — hàng của đơn chưa lên xe nào, không chuyển sang xe đã đi được. Tạo chuyến sau cho xe đó rồi chuyển vào.");
    // Chuyển hàng giữa hai xe khác nhau (cùng xe: hàng vẫn trên xe, không cần).
    const chuyenHang = moiChay && moi!.XeId !== cu.XeId;
    let ghiHang: (() => void) | null = null;
    if (chuyenHang) {
      if (cu.HangDaChuyen === true || moi!.HangDaChuyen === true)
        throw new HttpsError("failed-precondition", "Hàng trên xe đã chuyển sang chuyến sau — chuyển đơn vào chuyến đang chạy mới nhất của xe.");
      const bang = await docBangTon(tx);
      const can = gopTheoTon(Object.fromEntries(Object.entries(((d.Dong ?? []) as { SanPhamId: string; SoLuong: number }[])
        .reduce((m, x) => ({ ...m, [x.SanPhamId]: (m[x.SanPhamId] ?? 0) + Number(x.SoLuong ?? 0) }), {} as Record<string, number>))), bang);
      const ids = Object.keys(can).filter((k) => can[k] > 0);
      const refXeCu = db().collection("TrenXe").doc(String(cu.XeId));
      const refXeMoi = db().collection("TrenXe").doc(String(moi!.XeId));
      const refPxCu = db().collection("PhieuXuat").doc(d.ChuyenId);
      const refPxMoi = db().collection("PhieuXuat").doc(moiId!);
      const [xeCu, xeMoi, pxCu, pxMoi, giaoCu, ...sp] = await Promise.all([
        tx.get(refXeCu), tx.get(refXeMoi), tx.get(refPxCu), tx.get(refPxMoi),
        tx.get(db().collection("PhieuGiao").where("ChuyenId", "==", d.ChuyenId)),
        ...ids.map((id) => tx.get(db().collection("SanPham").doc(id))),
      ]) as [FirebaseFirestore.DocumentSnapshot, FirebaseFirestore.DocumentSnapshot, FirebaseFirestore.DocumentSnapshot, FirebaseFirestore.DocumentSnapshot, FirebaseFirestore.QuerySnapshot, ...FirebaseFirestore.DocumentSnapshot[]];
      const hangCu = gopTheoTon(xeCu.data()?.Hang ?? {}, bang);
      const conCu = soPhaiCo({ Hang: hangCu }, giaoCu.docs.map((x) => { const p = x.data() as PhieuTinh; return { ...p, Dong: dongTheoTon(p.Dong, bang), Vo: [], TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 0 } }; })).Day;
      ids.forEach((id, i) => {
        if ((conCu[id] ?? 0) < can[id]) throw new HttpsError("failed-precondition",
          `Xe ${cu.BienSo} chỉ còn ${conCu[id] ?? 0} ${String(sp[i].data()?.Ten ?? id)} (đơn cần ${can[id]}) — không chuyển hàng được. Chọn "Trả về chờ gán" hoặc chuyến chưa xuất kho.`);
      });
      const hangMoi = gopTheoTon(xeMoi.data()?.Hang ?? {}, bang);
      const sua = (dong: DongXuat[], dau: 1 | -1) => {
        const kq = dong.map((x) => ({ ...x }));
        ids.forEach((id, i) => {
          const o = kq.find((x) => x.SanPhamId === id);
          if (o) { o.SoLuong += dau * can[id]; o.TheoDon = Math.max(0, (o.TheoDon ?? 0) + dau * can[id]); }
          else if (dau > 0) { const x = sp[i].data() ?? {}; kq.push({ SanPhamId: id, Ten: String(x.Ten ?? ""), DonVi: String(x.DonVi ?? ""), CoVo: x.CoVo === true, SoLuong: can[id], TheoDon: can[id] }); }
        });
        return kq.filter((x) => x.SoLuong > 0);
      };
      ghiHang = () => {
        const luc = FieldValue.serverTimestamp();
        const hc = { ...hangCu }, hm = { ...hangMoi };
        for (const id of ids) { hc[id] = (hc[id] ?? 0) - can[id]; hm[id] = (hm[id] ?? 0) + can[id]; }
        tx.set(refXeCu, { Hang: hc, CapNhat: luc }, { mergeFields: ["Hang", "CapNhat"] });
        tx.set(refXeMoi, { XeId: moi!.XeId, BienSo: moi!.BienSo, Hang: hm, CapNhat: luc }, { mergeFields: ["XeId", "BienSo", "Hang", "CapNhat"] });
        if (pxCu.exists) tx.update(refPxCu, { Dong: sua(pxCu.data()!.Dong ?? [], -1) });
        if (pxMoi.exists) tx.update(refPxMoi, { Dong: sua(pxMoi.data()!.Dong ?? [], 1) });
      };
    }
    // ── ghi ──
    const tenCu = `${cu.BienSo} · C${cu.SoChuyen}`;
    const tenMoi = moi ? `${moi.BienSo} · C${moi.SoChuyen}` : null;
    const luc = FieldValue.serverTimestamp();
    tx.update(refCu, { DonIds: (cu.DonIds as string[]).filter((x) => x !== donId), SuaLuc: luc, SuaBoi: nguoi.uid });
    if (refMoi && moi) {
      tx.update(refMoi, { DonIds: [...(moi.DonIds as string[]).filter((x) => x !== donId), donId], SuaLuc: luc, SuaBoi: nguoi.uid });
      tx.update(refD, { ChuyenId: moiId, XeGan: tenMoi, XeDuKien: null, SuaLuc: luc, SuaBoi: nguoi.uid });
    } else {
      tx.update(refD, { ChuyenId: null, TrangThai: "Moi", XeGan: null, XeDuKien: null, SuaLuc: luc, SuaBoi: nguoi.uid });
    }
    if (ghiHang) ghiHang();
    ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "DonHang", MaDoiTuong: donId, TenDoiTuong: String(d.TenKhach ?? ""),
      MoTa: tenMoi ? `Đổi xe: ${tenCu} → ${tenMoi}${chuyenHang ? " (chuyển cả hàng)" : ""}` : `Bỏ khỏi ${tenCu}, trả về chờ gán`,
      ThayDoi: [{ Truong: "XeGan", Cu: tenCu, Moi: tenMoi ?? "" }] });
    return { TenCu: tenCu, TenMoi: tenMoi, ChuyenHang: chuyenHang };
  });
});

// ── Đơn ngày trước chưa giao được → ngày của chuyến mới (31/12/2026, Vicky) ──
// Gọi ngay TRƯỚC khi gán. Đơn còn chờ: đổi ngày giao. Đơn "không giao được": phiếu cũ giữ nguyên làm
// lịch sử, tạo đơn mới cùng nội dung (phiếu giao mang id của đơn nên đơn cũ không giao lại được).
// Trả id đơn để gán, đúng thứ tự gửi lên. Bo = true: khách không lấy nữa, thôi hiện đơn "không giao được".
export const donSangNgay = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "dieuphoi");
  const chuyenId = req.data?.ChuyenId, donIds = req.data?.DonIds, bo = req.data?.Bo === true;
  if (!Array.isArray(donIds) || !donIds.length || donIds.length > 50 || new Set(donIds).size !== donIds.length || donIds.some((x) => typeof x !== "string" || !x))
    throw new HttpsError("invalid-argument", "Chưa chọn đơn.");
  if (!bo && (typeof chuyenId !== "string" || !chuyenId)) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  return db().runTransaction(async (tx) => {
    const luc = FieldValue.serverTimestamp();
    const ds = await Promise.all((donIds as string[]).map((id) => tx.get(db().collection("DonHang").doc(id))));
    const ghi = (s: FirebaseFirestore.DocumentSnapshot, id: string, moTa: string, thayDoi: { Truong: string; Cu: string; Moi: string }[]) =>
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "DonHang", MaDoiTuong: id, TenDoiTuong: String(s.data()!.TenKhach ?? ""), MoTa: moTa, ThayDoi: thayDoi });
    if (bo) {
      for (const s of ds) if (s.data()?.TrangThai !== "KhongGiao" || s.data()?.GiaoLaiDon) throw new HttpsError("failed-precondition", "Chỉ bỏ được đơn tài xế báo không giao được. Đơn còn chờ thì huỷ ở Đặt hàng.");
      for (const s of ds) { tx.update(s.ref, { KhongGiaoLai: true, SuaLuc: luc, SuaBoi: nguoi.uid }); ghi(s, s.id, "Khách không lấy nữa, không giao lại", []); }
      return { Ids: [] };
    }
    const c = (await tx.get(db().collection("Chuyen").doc(chuyenId))).data();
    if (!c || !["LapKeHoach", "DaXuatKho", "DangGiao"].includes(c.TrangThai)) throw new HttpsError("failed-precondition", "Chuyến này đã kết thúc hoặc đã huỷ.");
    const ngay = String(c.Ngay);
    for (const s of ds) { if (s.data()?.GiaoLaiDon) throw new HttpsError("failed-precondition", `Đơn của ${String(s.data()?.TenKhach)} đã được lên giao lại. Tải lại rồi thử lại.`); const l = loiDonSangNgay(s.data(), ngay); if (l) throw new HttpsError("failed-precondition", l); }
    const refDem = db().collection("BoDem").doc("DonHang");
    const canMa = ds.some((s) => s.data()!.TrangThai === "KhongGiao");
    let so = canMa ? Number((await tx.get(refDem)).data()?.So ?? 0) : 0;
    // ── ghi ──
    const ids = ds.map((s) => {
      const d = s.data()!;
      const doiNgay = { Truong: "NgayGiao", Cu: String(d.NgayGiao), Moi: ngay };
      if (d.TrangThai === "Moi") {
        tx.update(s.ref, { NgayGiao: ngay, NgayGiaoGoc: d.NgayGiaoGoc ?? d.NgayGiao, SuaLuc: luc, SuaBoi: nguoi.uid });
        ghi(s, s.id, "Chưa giao, dời sang ngày sau", [doiNgay]);
        return s.id;
      }
      const ma = "DH" + String(++so).padStart(6, "0");
      const ref = db().collection("DonHang").doc();
      tx.set(ref, { ...donGiaoLai(d, s.id, ngay, ma), TaoLuc: luc });
      tx.update(s.ref, { GiaoLaiDon: ref.id, SuaLuc: luc, SuaBoi: nguoi.uid });
      ghi(s, ref.id, `Giao lại đơn ${String(d.MaDon ?? "")} (không giao được)`, [doiNgay]);
      return ref.id;
    });
    if (canMa) tx.set(refDem, { So: so });
    return { Ids: ids };
  });
});

// ── Thêm đơn vào chuyến ĐANG CHẠY (30/12/2026, Vicky) ──────────────────
// Hàng đã chất lên xe nhưng đơn lên hệ thống thiếu. LayKho = true: trừ tồn kho, cộng lên xe,
// cộng phiếu xuất (kho được âm + cảnh báo, như lúc bắt đầu giao). LayKho = false: xe đã có
// hàng dư theo sổ (thủ kho xuất dư) — chỉ gán đơn, không trừ kho lần nữa.
export const themDonChuyenDangChay = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "dieuphoi");
  const chuyenId = req.data?.ChuyenId, donIds = req.data?.DonIds, layKho = req.data?.LayKho;
  if (typeof chuyenId !== "string" || !chuyenId) throw new HttpsError("invalid-argument", "Thiếu chuyến.");
  if (!Array.isArray(donIds) || !donIds.length || donIds.length > 50 || new Set(donIds).size !== donIds.length || donIds.some((x) => typeof x !== "string" || !x))
    throw new HttpsError("invalid-argument", "Chưa chọn đơn.");
  if (typeof layKho !== "boolean") throw new HttpsError("invalid-argument", "Chọn hàng lấy thêm từ kho hay hàng dư trên xe.");
  return db().runTransaction(async (tx) => {
    const refC = db().collection("Chuyen").doc(chuyenId), refPx = db().collection("PhieuXuat").doc(chuyenId);
    const c = (await tx.get(refC)).data();
    if (!c) throw new HttpsError("not-found", "Không tìm thấy chuyến.");
    if (!["DaXuatKho", "DangGiao"].includes(c.TrangThai) || c.XeId === XE_KHO)
      throw new HttpsError("failed-precondition", c.TrangThai === "LapKeHoach" ? "Chuyến chưa xuất kho — gán đơn như thường." : "Chuyến này đã xong giao hoặc đã huỷ, không thêm đơn được. Tạo chuyến mới cho xe.");
    if (c.HangDaChuyen === true) throw new HttpsError("failed-precondition", "Hàng trên xe đã chuyển sang chuyến sau — thêm đơn vào chuyến đang chạy mới nhất của xe.");
    if ((c.DonIds as string[]).length + donIds.length > 100) throw new HttpsError("failed-precondition", "Chuyến tối đa 100 đơn.");
    const doc1 = (id: string) => tx.get(db().collection("DonHang").doc(id));
    const [them, trong, px, giao, bang] = await Promise.all([
      Promise.all((donIds as string[]).map(doc1)), Promise.all((c.DonIds as string[]).map(doc1)), tx.get(refPx),
      tx.get(db().collection("PhieuGiao").where("ChuyenId", "==", chuyenId)), docBangTon(tx)]);
    for (const s of them) {
      const d = s.data();
      if (!d || d.TrangThai !== "Moi" || d.ChuyenId) throw new HttpsError("failed-precondition", `Đơn của ${String(d?.TenKhach ?? "?")} không còn chờ gán. Tải lại rồi thử lại.`);
      if (d.NgayGiao !== c.Ngay) throw new HttpsError("failed-precondition", `Đơn của ${String(d.TenKhach ?? "?")} giao ngày khác ngày của chuyến. Sửa ngày giao của đơn trước.`);
    }
    if (!px.exists) throw new HttpsError("failed-precondition", "Chuyến không có phiếu xuất kho — không thêm đơn được.");
    type D = { TrangThai: string; Dong: { SanPhamId: string; SoLuong: number }[] };
    const can = gopTheoTon(tongTheoSanPham(them.map((s) => s.data() as D)), bang);
    const ids = Object.keys(can).filter((k) => can[k] > 0);
    const refXe = db().collection("TrenXe").doc(String(c.XeId));
    const [xe, sp, ton] = await Promise.all([tx.get(refXe), Promise.all(ids.map((id) => tx.get(db().collection("SanPham").doc(id)))),
      Promise.all(ids.map((id) => tx.get(db().collection("TonKho").doc(id))))]);
    const tt = (id: string) => { const x = sp[ids.indexOf(id)]?.data() ?? {}; return { Ten: String(x.Ten ?? id), DonVi: String(x.DonVi ?? ""), CoVo: x.CoVo === true }; };
    const hang = gopTheoTon(xe.data()?.Hang ?? {}, bang);
    const luc = FieldValue.serverTimestamp();
    let canhBao: string[] = [];
    if (layKho) {
      const dong = ids.map((id) => ({ SanPhamId: id, Ten: tt(id).Ten, SoLuong: can[id] }));
      const kq = tinhXuatTuDong(dong, Object.fromEntries(ids.map((id, i) => [id, Number(ton[i].data()?.Day ?? 0)])));
      canhBao = kq.canhBao;
      ids.forEach((id, i) => tx.set(ton[i].ref, { SanPhamId: id, Ten: tt(id).Ten, CoVo: tt(id).CoVo, Day: kq.ton[id], CapNhat: luc }, { merge: true }));
      tx.set(refXe, { XeId: c.XeId, BienSo: c.BienSo, Hang: congLenXe(hang, dong), TenSanPham: { ...(xe.data()?.TenSanPham ?? {}), ...Object.fromEntries(ids.map((id) => [id, tt(id).Ten])) }, CapNhat: luc },
        { mergeFields: ["XeId", "BienSo", "Hang", "TenSanPham", "CapNhat"] });
    } else {
      const daGiao = new Set(giao.docs.map((x) => x.id));
      const con = soPhaiCo({ Hang: hang }, giao.docs.map((x) => { const p = x.data() as PhieuTinh; return { ...p, Dong: dongTheoTon(p.Dong, bang), Vo: [], TT: { TienMat: 0, ChuyenKhoan: 0, GhiNo: 0 } }; })).Day;
      const chuaGiao = gopTheoTon(tongTheoSanPham(trong.filter((s) => s.exists && !daGiao.has(s.id)).map((s) => s.data() as D)), bang);
      const loi = thieuHangDu(con, chuaGiao, can, (id) => tt(id).Ten);
      if (loi) throw new HttpsError("failed-precondition", loi);
    }
    const nhan = `${c.BienSo} · C${c.SoChuyen}`;
    tx.update(refPx, { Dong: themVaoXuat(px.data()!.Dong ?? [], can, layKho, tt), ...(canhBao.length ? { CanhBaoTon: FieldValue.arrayUnion(...canhBao) } : {}) });
    tx.update(refC, { DonIds: [...(c.DonIds as string[]), ...donIds], SuaLuc: luc, SuaBoi: nguoi.uid });
    for (const s of them) {
      tx.update(s.ref, { ChuyenId: chuyenId, TrangThai: "DaGan", XeGan: nhan, XeDuKien: null, SuaLuc: luc, SuaBoi: nguoi.uid });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "DonHang", MaDoiTuong: s.id, TenDoiTuong: String(s.data()!.TenKhach ?? ""),
        MoTa: `Thêm vào chuyến đang chạy ${nhan} (${layKho ? "hàng lấy thêm từ kho" : "dùng hàng dư trên xe"})`, ThayDoi: [{ Truong: "XeGan", Cu: "", Moi: nhan }] });
    }
    return { Nhan: nhan, canhBao };
  });
});

// ── Phiếu kiểm kho (21/12/2026, Vicky) ──────────────────────────────────
// Đếm nhiều mặt hàng một lần: số THỰC TẾ thay số sổ. Một phiếu KK000001 giữ mọi
// dòng đã đếm (kể cả khớp sổ); dòng lệch → TonKho + DieuChinhTon (PhieuKiemId) +
// Nhật ký — báo cáo XNT tính như điều chỉnh tồn. Số sổ lấy LÚC LƯU (trong transaction).
export const kiemKho = onCall(async (req) => {
  const nguoi = await batBuocQuyen(req, "datton");
  const lyDo = typeof req.data?.LyDo === "string" ? req.data.LyDo.trim().slice(0, 300) : "";
  if (!lyDo) throw new HttpsError("invalid-argument", "Cần ghi lý do / ghi chú kiểm kho.");
  const dongVao = Array.isArray(req.data?.Dong) ? req.data.Dong as unknown[] : [];
  const voVao = req.data?.VoRong ?? null;
  const soHopLe = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1_000_000;
  const dem = new Map<string, number>();
  for (const x of dongVao) {
    const o = x as { SanPhamId?: unknown; ThucTe?: unknown };
    if (typeof o?.SanPhamId !== "string" || !o.SanPhamId || o.SanPhamId === VO || !soHopLe(o.ThucTe)) throw new HttpsError("invalid-argument", "Dòng kiểm kho không hợp lệ.");
    if (dem.has(o.SanPhamId)) throw new HttpsError("invalid-argument", "Một mặt hàng nhập hai lần.");
    dem.set(o.SanPhamId, o.ThucTe as number);
  }
  if (voVao !== null && !soHopLe(voVao)) throw new HttpsError("invalid-argument", "Số vỏ rỗng không hợp lệ.");
  if (dem.size === 0 && voVao === null) throw new HttpsError("invalid-argument", "Chưa nhập số đếm nào.");
  if (dem.size > 150) throw new HttpsError("invalid-argument", "Tối đa 150 mặt hàng một phiếu.");

  return db().runTransaction(async (tx) => {
    const refDem = db().collection("BoDem").doc("KiemKho");
    const so = Number((await tx.get(refDem)).data()?.So ?? 0) + 1;
    const ma = "KK" + String(so).padStart(6, "0");
    const ids = [...dem.keys()];
    const snapSp = await Promise.all(ids.map((id) => tx.get(db().collection("SanPham").doc(id))));
    const vo = await docVoKho(tx); // đọc cả TonKho
    const tonSnap = await tx.get(db().collection("TonKho"));
    const tonDay = new Map(tonSnap.docs.map((d) => [d.id, Number(d.data().Day ?? 0)]));
    const refPhieu = db().collection("PhieuKiemKho").doc();
    const luc = FieldValue.serverTimestamp();
    const dong: { SanPhamId: string; Ten: string; DonVi: string; Truoc: number; ThucTe: number; Lech: number }[] = [];
    ids.forEach((id, i) => {
      const sp = snapSp[i].data();
      if (!sp) throw new HttpsError("not-found", "Không tìm thấy sản phẩm.");
      if (sp.TonTheo) throw new HttpsError("invalid-argument", loiTonChung(String(sp.Ten ?? "")));
      const truoc = tonDay.get(id) ?? 0, thuc = dem.get(id)!;
      dong.push({ SanPhamId: id, Ten: String(sp.Ten ?? ""), DonVi: String(sp.DonVi ?? ""), Truoc: truoc, ThucTe: thuc, Lech: thuc - truoc });
    });
    for (const d of dong) {
      if (d.Lech === 0) continue;
      tx.set(db().collection("TonKho").doc(d.SanPhamId), { SanPhamId: d.SanPhamId, Ten: d.Ten, Day: d.ThucTe, CapNhat: luc }, { merge: true });
      tx.set(db().collection("DieuChinhTon").doc(), {
        SanPhamId: d.SanPhamId, Ten: d.Ten, Truoc: { Day: d.Truoc, VoRong: 0 }, Sau: { Day: d.ThucTe, VoRong: 0 },
        LyDo: `${ma}: ${lyDo}`, PhieuKiemId: refPhieu.id, MaPhieu: ma, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc,
      });
      ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: d.SanPhamId, TenDoiTuong: d.Ten, MoTa: `Kiểm kho ${ma}`,
        ThayDoi: soSanh({ Day: d.Truoc }, { Day: d.ThucTe }), LyDo: lyDo });
    }
    let voDong: { Truoc: number; ThucTe: number; Lech: number } | null = null;
    if (voVao !== null) {
      voDong = { Truoc: vo.tong, ThucTe: voVao, Lech: voVao - vo.tong };
      if (voDong.Lech !== 0) {
        ghiVoKho(tx, { ...vo, tong: Number.NaN }, voVao);
        tx.set(db().collection("DieuChinhTon").doc(), {
          SanPhamId: VO, Ten: TEN_VO, Truoc: { Day: 0, VoRong: vo.tong }, Sau: { Day: 0, VoRong: voVao },
          LyDo: `${ma}: ${lyDo}`, PhieuKiemId: refPhieu.id, MaPhieu: ma, Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc,
        });
        ghiNhatKy(tx, { NguoiSua: nguoi.uid, HanhDong: "sua", BoSuuTap: "TonKho", MaDoiTuong: VO, TenDoiTuong: TEN_VO, MoTa: `Kiểm kho ${ma}`,
          ThayDoi: soSanh({ VoRong: vo.tong }, { VoRong: voVao }), LyDo: lyDo });
      }
    }
    tx.set(refDem, { So: so });
    tx.set(refPhieu, {
      MaPhieu: ma, Dong: dong, VoRong: voDong, LyDo: lyDo,
      SoLech: dong.filter((d) => d.Lech !== 0).length + (voDong && voDong.Lech !== 0 ? 1 : 0),
      Boi: nguoi.uid, TenNguoi: nguoi.HoTen, Luc: luc,
    });
    return { MaPhieu: ma, SoLech: dong.filter((d) => d.Lech !== 0).length + (voDong && voDong.Lech !== 0 ? 1 : 0) };
  });
});

import {createHash, randomBytes} from "node:crypto";
const thHash = (s:string) => createHash("sha256").update(s).digest("hex");
const thCfg = () => db().doc("CauHinhBot/TanHoa");
const thBox = () => db().collection("NhapZaloTanHoa");
function thId(id:unknown):string {
  if(typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id)) throw new HttpsError("invalid-argument","Mã không hợp lệ");
  return id;
}
export const quanLyBotTanHoa = onCall(async req=>{
  const user = await batBuocQuyen(req,"nhaphang");
  if(user.VaiTro !== "Admin" || !["rotate","off"].includes(req.data?.action)) throw new HttpsError("permission-denied","Cần quyền Admin");
  const key = req.data.action === "rotate" ? randomBytes(32).toString("hex") : "";
  await thCfg().set({hash:key ? thHash(key) : "",uid:user.uid});
  return {key};
});
export const nhanNhapTanHoa = onCall({maxInstances:2},async req=>{
  const {key,id,meta,lines,image} = req.data ?? {};
  const hash = thHash(thId(key));
  thId(id);
  const row = (r:unknown,n:number) => Array.isArray(r) && r.length===n && r.every(x=>typeof x==="string" && x.length<=300);
  if(!row(meta,7)||!Array.isArray(lines)||lines.length>80||!lines.every(l=>row(l,4)||row(l,5))||
     typeof image!=="string"||image.length>680000||!image.startsWith("/9j/")||!Buffer.from(image,"base64").subarray(-2).equals(Buffer.from([255,217])))
    throw new HttpsError("invalid-argument","Kiểm tra định dạng phiếu");
  await db().runTransaction(async tx=>{
    if((await tx.get(thCfg())).data()?.hash!==hash) throw new HttpsError("permission-denied","Mã đã tắt hoặc sai");
    const ref=thBox().doc(id);
    if(!(await tx.get(ref)).exists) tx.create(ref,{meta,rows:JSON.stringify(lines),image,status:"cho",created:Date.now()});
  });
  return {id};
});
export const dsNhapTanHoa = onCall(async req=>{
  const user=await batBuocQuyen(req,"nhaphang");
  if(!req.data?.id) {
    const list=await thBox().where("status","==","cho").select("meta").limit(50).get();
    return list.docs.map(d=>({id:d.id,meta:d.get("meta")}));
  }
  const ref=thBox().doc(thId(req.data.id));
  return db().runTransaction(async tx=>{
    const d=(await tx.get(ref)).data();
    if(d?.status!=="cho") throw new HttpsError("failed-precondition","Phiếu đã xử lý hoặc không tồn tại");
    if(req.data.reject===true){tx.set(ref,{status:"bo",uid:user.uid});return {id:ref.id};}
    return {id:ref.id,meta:d.meta,image:d.image,lines:JSON.parse(d.rows)};
  });
});

import {qdKey,qdPlan} from "./quyDoiNcc";
const qdBox=()=>db().collection("QuyDoiNhapNcc");
export const quyDoiNhapNcc=onCall(async req=>{
 const u=await batBuocQuyen(req,"nhaphang");
 const {ncc,id,action,version}=req.data??{};
 if(action==="list"){
  const docs=await qdBox().get();
  return docs.docs.map(d=>({...d.data(),id:d.id,admin:u.VaiTro==="Admin"}));
 }
 if(action==="forget"){
  if(u.VaiTro!=="Admin")throw new HttpsError("permission-denied","Chỉ quản trị viên được gỡ quy đổi.");
  const ref=qdBox().doc(thId(id));
  await db().runTransaction(async tx=>{
   const doc=await tx.get(ref);
   if(!doc.exists||doc.get("version")!==version)throw new HttpsError("aborted","Quy đổi đã thay đổi. Tải lại danh sách.");
   tx.delete(ref);
  });
  return {ok:true};
 }
 if(typeof ncc!=="string"||!ncc||ncc.length>300||ncc.includes("/"))throw new HttpsError("invalid-argument","Chọn nhà cung cấp.");
 const d=(await thBox().doc(thId(id)).get()).data();
 if(d?.status!=="cho")throw new HttpsError("failed-precondition","Phiếu không còn chờ duyệt.");
 const rows:string[][]=JSON.parse(d.rows);
 return Promise.all(rows.map(async r=>{
  const key=qdKey(ncc,r);
  const data=key?(await qdBox().doc(thHash(key)).get()).data():undefined;
  return {product:data?.product??"",version:data?.version??"",valid:!!key};
 }));
});

// Mia: bot ghi nháp, chỉ kế toán/admin có quyền thu nợ mới đối chiếu.
const miaBox=()=>db().collection("MiaChoDuyet");
const miaCfg=()=>db().doc("CauHinhBot/Mia");
function miaRequire(ok:unknown,msg:string):asserts ok {
  if(!ok)throw new HttpsError("failed-precondition",msg);
}
export const nhanMia=onCall({maxInstances:2},async req=>{
 const {key,id,image,customer,bank,ref,date,amount,blocked}=req.data??{};
 const digest=thHash(thId(key));
 thId(id);
 miaRequire(typeof image==="string"&&image.length<800000&&image.startsWith("/9j/")&&
 createHash("sha256").update(Buffer.from(image,"base64")).digest("hex")===id&&
 [customer,bank,ref,date].every(x=>typeof x==="string"&&x.length<=100)&&
 typeof blocked==="boolean"&&(amount===""||Number.isSafeInteger(amount)),"Dữ liệu ảnh không hợp lệ");
 await db().runTransaction(async tx=>{
  if((await tx.get(miaCfg())).get("hash")!==digest)throw new HttpsError("permission-denied","Mã Mia không hợp lệ");
  const dest=miaBox().doc(id);
  if(!(await tx.get(dest)).exists)tx.create(dest,{customer,bank,ref,date,amount,image,blocked,status:"cho",created:Date.now()});
 });
 return {id};
});

export const soMia=onCall(async req=>{
 const user=await batBuocQuyen(req,"thuno");
 if(!["Admin","KeToan"].includes(user.VaiTro))throw new HttpsError("permission-denied","Chỉ kế toán hoặc quản trị viên");
 const {action,id,rows}=req.data??{};
 if(action==="rotate"||action==="off"){
  if(user.VaiTro!=="Admin")throw new HttpsError("permission-denied","Cần quyền Admin");
  const key=action==="rotate"?randomBytes(32).toString("hex"):"";
  await miaCfg().set({hash:key?thHash(key):"",uid:user.uid,at:Date.now()});
  return {key};
 }
 if(action==="list"){
  const docs=await miaBox().where("status","==","cho").select("customer","bank","date","amount","blocked","ref","created").limit(50).get();
  return docs.docs.map(d=>({...d.data(),id:d.id}));
 }
 if(action==="view"||action==="remove"){
  const r=miaBox().doc(thId(id));
  return db().runTransaction(async tx=>{
   const d=(await tx.get(r)).data();
   miaRequire(d?.status==="cho","Phiếu không còn chờ duyệt");
   if(action==="view")return {image:d.image};
   tx.set(r,{status:"xoa",by:user.uid,at:Date.now()});
   return {removed:true};
  });
 }
 miaRequire(action==="approve"&&Array.isArray(rows)&&rows.length>0&&rows.length<=8,"Chọn từ 1 đến 8 phiếu");
 const today=new Date(Date.now()+25200000).toISOString().slice(0,10);
 const seen=new Set<string>();
 const jobs=rows.map(row=>{
  const {kh,amount,bank,ref,date}=row;
  const draft=miaBox().doc(thId(row.id));
  miaRequire(row.checked===true&&typeof kh==="string"&&/^[^/]{1,128}$/.test(kh)&&
   typeof bank==="string"&&/^[A-Z0-9]{2,30}$/.test(bank)&&typeof ref==="string"&&(/^[A-Z0-9]{6,45}$/.test(ref)||(bank==="ACB"&&/^\d{4}$/.test(ref)))&&
   Number.isSafeInteger(amount)&&amount>0&&amount<1e12&&typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&
   Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date<=today,"Kiểm tra ngày, khách, ngân hàng và số tiền");
  const ngay=docNgayThu(date,today,today);
  if("loi" in ngay)throw new HttpsError("invalid-argument",ngay.loi);
  const mark=db().collection("MiaDaThu").doc(thHash(bank+":"+ref+(ref.length===4?":"+date:"")));
  miaRequire(!seen.has(mark.path)&&!seen.has(draft.path),"Trùng phiếu hoặc mã giao dịch trong lô");
  seen.add(mark.path);seen.add(draft.path);
  const hd=row.invoice;
  if(hd!=null)miaRequire(typeof hd==="string"&&/^[^/]{1,64}$/.test(hd)&&typeof row.ma==="string"&&/^HD[A-Z0-9-]{1,28}$/i.test(row.ma),"Invalid invoice");
  return {hd,ma:row.ma,kh,amount,bank,ref,date,draft,mark,cn:db().collection("CongNoKhach").doc(kh),customer:db().collection("KhachHang").doc(kh),receipt:db().collection("PhieuThu").doc()};
 });
 return db().runTransaction(async tx=>{
  const balances=new Map<string,number>();
  const docs=await Promise.all(jobs.map(j=>Promise.all([tx.get(j.draft),tx.get(j.mark),tx.get(j.cn),tx.get(j.customer),j.hd?tx.get(db().collection("PhieuGiao").doc(j.hd)):undefined])));
  jobs.forEach((j,i)=>{
   const [d,m,c,h,invoice]=docs[i];
   if(j.hd)miaRequire(invoice?.exists&&invoice.get("KhachHangId")===j.kh&&!invoice.get("KhongGiao"),"Invalid invoice owner");
   miaRequire(d.get("status")==="cho"&&d.get("blocked")===false&&!m.exists,"Phiếu đã xử lý, trùng mã hoặc trạng thái không hợp lệ");
   miaRequire(c.exists&&h.exists&&h.get("TrangThai")!=="Inactive"&&Number.isSafeInteger(c.get("NoTien")),"Kiểm tra khách và sổ nợ");
   const no={...c.data(),TienCoc:c.get("TienCoc")??0,NoTien:balances.get(j.kh)??c.get("NoTien")} as CongNo;
   const p={TienMat:0,ChuyenKhoan:j.amount,TraVo:{},HoanCocVo:{},TienHoanCoc:0};
   const loi=kiemTraPhieuThu(p,no,{});
   if(loi)throw new HttpsError("failed-precondition",loi);
   balances.set(j.kh,apPhieuThu(no,p).NoTien);
   tx.create(j.receipt,{...p,Ngay:j.date,VoVaoKho:0,KhachHangId:j.kh,TenKhach:h.get("Ten")||c.get("TenKhach")||"",
    Nguon:"VanPhong",ChuyenId:null,CK:{TrangThai:"DaXacNhan",Boi:user.uid},DaGhiSo:true,
    GhiChu:"Mia · "+j.bank+" · "+j.ref,PhanBo:j.hd?[{HoaDonId:j.hd,Ma:j.ma,SoTien:j.amount}]:null,TaoBoi:user.uid,TenNguoiTao:user.HoTen,TaoLuc:FieldValue.serverTimestamp()});
   const audit={by:user.uid,at:Date.now(),receipt:j.receipt.id};
   tx.create(j.mark,{...audit,draft:j.draft.id});
   tx.set(j.draft,{...audit,status:"duyet"});
  });
  for(const [kh,NoTien] of balances)tx.update(db().collection("CongNoKhach").doc(kh),{NoTien,CapNhat:FieldValue.serverTimestamp()});
  return {count:jobs.length};
 });
});
