# Đại Phúc Khang — bối cảnh dự án

**Đọc file này trước khi sửa bất cứ thứ gì.** File ghi những quyết định không
đọc ra được từ mã nguồn. Mục mới nằm SAU mục cũ. Khi hai mục nói khác nhau,
mục sau thắng.

- Mã nguồn: <https://github.com/vickypham216-sys/daiphuckhang-pwa>
- Firebase project: `daiphuckhang`, Firestore `asia-southeast1` (Singapore)
- App đang chạy: chưa có
- Cập nhật lần cuối: 17/11/2026

---

## 1. Quyết định đã chốt

### Firebase và dữ liệu tách riêng khỏi MIA Water (17/11/2026)

Vicky chốt: *"làm riêng vì đây là 2 công ty riêng biệt, nhân viên cũng khác
nhau"*.

- Mỗi công ty có **project Firebase riêng**, tài khoản đăng nhập riêng và
  hoá đơn Google Cloud riêng.
- **Không** thêm trường `congTy` vào dữ liệu. Cũng **không** viết luật bảo mật
  cho nhiều công ty dùng chung. Không có dữ liệu chung thì không có gì để lọc
  sai.
- Cần báo cáo gộp 2 công ty thì xuất số liệu từ 2 nơi về một chỗ. Không trộn
  database.

### Lấy MIA Water làm khung, nhưng thiết kế lại lõi vận hành (17/11/2026)

Dùng lại nền tảng của MIA: Vite + React + TypeScript, PWA, Firebase
Auth/Firestore, cách tạo chứng từ, cách phân quyền, cách tự deploy bằng GitHub
Actions.

**KHÔNG sao chép nguyên lõi vận hành của MIA.** Mô hình hai bên ngược nhau:

| | MIA Water | Đại Phúc Khang |
|---|---|---|
| Thứ cố định | Tài xế (gần như luôn chạy cùng một tuyến) | **Xe và tuyến** |
| Thứ thay đổi | — | **Tài xế được gán cho xe/tuyến theo từng ngày** |
| Đơn và khách gắn với | Tài xế | **Tuyến** |
| "Hàng trên xe" tính theo | Tài xế | **Xe (biển số)** |

Hệ quả cho thiết kế:

1. Thêm danh mục **Xe** (biển số, tải trọng) và **Tuyến** (danh sách khách,
   thứ tự giao).
2. Thêm **Phân ca hằng ngày**: *ngày + xe + tuyến → tài xế* (có thể thêm phụ
   xe). Mọi chứng từ trong ngày (xuất kho, giao hàng, trả hàng, nộp tiền) lấy
   tài xế từ phân ca. Người dùng không chọn lại tài xế trên từng phiếu.
3. Khách thuộc **tuyến**. App điền sẵn theo tuyến của khách, không theo "tài
   xế lần trước" như MIA.
4. Tồn hàng trên xe tính theo **xe**. Hôm đổi tài xế, hàng trên xe vẫn đúng.

### KHÔNG có tuyến cố định — đơn vị lõi là CHUYẾN (17/11/2026)

⚠️ **Thay phần "Xe và tuyến" ở mục trên.** Vicky trả lời: *"1 xe đi nhiều
tuyến trong 1 ngày. Tuyến đi không cố định. Mỗi ngày sẽ gán xe đi giao cho
các địa điểm nào. Có phụ xe, có thể có 2-3 phụ xe, chỉ có 1 kho."*

- **Không có danh mục Tuyến.** "Tuyến" chỉ là danh sách điểm giao của một
  chuyến, được lập mỗi ngày.
- **Chuyến** = ngày + xe + chuyến thứ mấy trong ngày + **tổ xe** (1 tài xế,
  0–3 phụ xe) + danh sách đơn/điểm giao. Tổ xe gắn với **chuyến**, không gắn
  với xe hay ngày. Lý do: giữa 2 chuyến trong ngày có thể đổi người.
- **Điều phối** (gán đơn vào chuyến) là màn hình trung tâm, dùng mỗi ngày.
  Màn này phải nhanh nhất app.
- Khách **không** thuộc tuyến hay tài xế nào. Thông tin điền sẵn lấy theo
  **khách** (địa chỉ, giá, phí ship lần trước).
- **Một kho.** Không cần chọn kho trên chứng từ.
- Mô hình chứng từ giữ như MIA, nhưng thay "tài xế" bằng "chuyến":
  ```
  Đơn hàng       →  MỘT khách
  Chuyến         →  MỘT xe, MỘT tổ xe, NHIỀU đơn
  Phiếu xuất kho →  MỘT chuyến                 →  trừ tồn kho, cộng hàng trên xe
  Phiếu giao     →  MỘT khách, trong một chuyến →  vỏ bình + tiền
  Phiếu trả hàng →  MỘT chuyến, khi về kho      →  cộng lại tồn kho
  ```

---

## 2. Cần Vicky trả lời trước khi dựng lõi

1. **Thất thoát ghi cho ai?** Chuyến về thiếu 3 vỏ và 200.000đ, tổ xe gồm tài
   xế A và phụ xe B, C. Khoản đó ghi nợ ai: tài xế, chia đều cả tổ, hay chỉ
   ghi nhận trên chuyến để Admin xử lý tay?
2. **Giữa 2 chuyến trong ngày, xe có về kho trả hàng thừa không?** Hay hàng
   thừa của chuyến 1 để luôn trên xe, xuất thêm cho chuyến 2? Nếu để luôn trên
   xe thì phải đối soát theo **xe + ngày**, không theo từng chuyến.
3. **Ai cầm tiền thu của khách?** Chỉ tài xế, hay phụ xe cũng thu?
4. **Phụ xe có đăng nhập app không?** Lương/thưởng của tài xế và phụ xe có
   tính theo chuyến hoặc sản lượng không? Nếu có, app phải ghi nhận tổ xe
   chính xác cho từng chuyến.
5. Ai làm **điều phối** (gán đơn vào xe) mỗi sáng: Admin, sales hay thủ kho?
6. Sản phẩm: chỉ bình có vỏ (cọc vỏ) hay có cả nước đóng chai / thùng?
7. Ai dùng app: Admin, kế toán, thủ kho, sales, điều phối, tài xế, phụ xe. Có
   vai trò nào khác không?

~~Đã trả lời 17/11: xe chạy nhiều tuyến/ngày; tuyến không cố định; có 2–3 phụ
xe; một kho.~~

---

## 3. Nhật ký

### Khung app (17/11/2026)

- Vite + React + TypeScript + PWA, nền giống MIA. Chưa có Cloud Functions.
- Cấu hình web Firebase để trong `.env` và **có commit**: các giá trị đó công
  khai trong mã app, không phải bí mật. MIA phải lấy cấu hình lúc build vì
  không commit; ở đây bỏ được bước đó.
- Đăng nhập email/mật khẩu. Hồ sơ `NguoiDung/{uid}` (ID trùng uid Auth) có
  `HoTen`, `VaiTro`, `TrangThai`. Vai trò tạm: Admin, ThuKho, Sales, TaiXe,
  PhuXe — chờ Vicky chốt.
- `firestore.rules`: mặc định từ chối; người dùng chỉ đọc hồ sơ mình, chỉ
  Admin sửa hồ sơ; danh mục SanPham / KhachHang / Xe: nhân viên đọc, Admin sửa.
- Chưa có icon/logo: điện thoại chưa hiện nút "Cài app".
- Đã thử: build OK; màn đăng nhập gọi tới Auth thật của project, sai mật
  khẩu báo đúng "Sai email hoặc mật khẩu".

### Vai trò, phụ xe, gói Blaze (17/11/2026)

Vicky: *"Có vai trò điều phối, sales, kế toán. Phụ xe cũng đăng nhập app. Có
nâng cấp gói blaze với budget limited."*

- Vai trò: **Admin, DieuPhoi, Sales, KeToan, ThuKho, TaiXe, PhuXe**. ThuKho
  giữ lại vì có một kho; Vicky chưa nói bỏ.
- **Phụ xe có tài khoản riêng.** Tổ xe trên chuyến lưu uid từng người, không
  lưu tên gõ tay.
- Gói **Blaze**: dùng được Cloud Functions → Admin tạo tài khoản nhân viên
  ngay trong app.
- ⚠️ **Budget trên Google Cloud chỉ GỬI CẢNH BÁO, không chặn chi tiêu.** Muốn
  chặn cứng phải tự viết hàm tắt billing, và tắt billing là app ngừng chạy
  giữa ngày. KHÔNG làm. Chống chi phí bất thường bằng cách viết truy vấn có
  giới hạn và theo dõi cảnh báo.
- Đổi `firestore.rules` (thêm vai trò) — Vicky cần dán lại vào Console.

### Đã xong phía Firebase (18/11/2026)

- Admin đầu tiên: `NguoiDung/xXudfeMxNoYj0Jn1G93GEUVcvxn2`, `HoTen` = Vicky.
- Project đã lên gói **Blaze**.

### Tự deploy bằng GitHub Actions (18/11/2026)

- `.github/workflows/deploy.yml`: build → deploy `firestore:rules` +
  `firestore:indexes` → deploy hosting. Chạy khi merge vào `main` hoặc bấm tay.
- **Khác MIA: luật bảo mật deploy tự động.** Lý do: Vicky đã quên dán luật
  (bản thêm DieuPhoi/KeToan) — luật dán tay sẽ lệch với repo. Mọi thay đổi
  luật vẫn qua PR được duyệt.
- Cấu hình web lấy từ `.env` có commit, không phải dò như MIA.
- Chưa deploy Cloud Functions. Khi có function, thêm bước + vai trò cho
  `github-deploy` (danh sách ở DEPLOY_DIEN_THOAI.md của MIA).

### Nhánh `main` (20/11/2026)

- `main` là nhánh mặc định, tạo từ nhánh làm việc đầu tiên. GitHub tự deploy
  khi merge vào `main`. Claude làm trên nhánh riêng, mở PR, Vicky duyệt.

### Deploy đầu tiên chạy được (20/11/2026)

- Lượt Actions #1 (bấm tay) ✅: build → luật + chỉ mục → hosting, tất cả xanh.
  Luật trên Console giờ là bản trong repo (có DieuPhoi, KeToan).
- App: <https://daiphuckhang.web.app>.
- Tài khoản máy `github-deploy` có 5 vai trò: Firebase Hosting Admin,
  Firebase Rules Admin, Cloud Datastore Index Admin, Firebase Viewer, Service
  Usage Consumer. Chưa có quyền Cloud Functions.
- Container Claude KHÔNG mở được daiphuckhang.web.app (proxy chặn) — muốn
  kiểm tra app thật thì nhờ Vicky.

### Màn Nhân viên + máy chủ (20/11/2026)

- **Đăng nhập bằng số điện thoại HOẶC email.** Tài xế, phụ xe phần lớn không
  dùng email. SĐT được đổi thành email nội bộ `<số>@daiphuckhang.web.app`
  (tên miền của chính app, không ai đăng ký được, không có hộp thư).
  Logic nằm DUY NHẤT ở `functions/src/nhanVienLogic.ts`; app import thẳng file
  đó (màn đăng nhập + màn Nhân viên) để hai bên không lệch.
- **Quên mật khẩu:** email thật → Firebase gửi mail (tiếng Việt). SĐT → báo
  "nhờ Admin đặt lại".
- Cloud Functions (`asia-southeast1`, callable): `taoNhanVien`,
  `datLaiMatKhau`, `doiTrangThaiNhanVien`. Đều chặn chỉ Admin.
  Ngưng tài khoản đi qua HÀM (khoá Auth + đăng xuất mọi máy + ghi TrangThai),
  không dùng trigger Firestore như MIA — trigger cần Eventarc, project mới
  hay vướng quyền.
- Luật `NguoiDung`: không ai tạo/xoá từ app (chỉ hàm); Admin chỉ sửa HoTen,
  VaiTro, SoDienThoai; **Admin không tự đổi vai trò mình** và không tự ngưng
  mình (lỡ tay là mất Admin).
- Mật khẩu tối thiểu 8 ký tự (MIA 10) — nhân viên gõ trên điện thoại.
- Đã thử trên Firebase giả lập (emulator): tạo tài xế bằng SĐT, tạo trùng
  báo lỗi, sửa tên, Admin không đổi được vai trò mình, tài xế đăng nhập bằng
  "+84 901 234 567", không thấy tab Nhân viên, quên mật khẩu SĐT, đặt mật khẩu
  mới, ngưng → tài xế bị chặn. Luật: Sales không tự nâng Admin, không đọc hồ
  sơ người khác; Admin không tạo hồ sơ tay, không sửa TrangThai thẳng; Sales
  gọi taoNhanVien bị từ chối.
- Chạy giả lập: `.env.local` với `VITE_USE_EMULATOR=true` và
  `VITE_FIREBASE_PROJECT_ID=demo-dpk`, rồi
  `npx firebase emulators:start --project demo-dpk` + `npx vite`.
- `github-deploy` cần thêm 5 vai trò (DEPLOY_DIEN_THOAI.md).

### Deploy máy chủ lần đầu (20/11/2026)

- PR #1 merge → Actions #2 ✅. 3 hàm tạo xong ở `asia-southeast1`. Firebase tự
  bật run, eventarc, extensions API và tự đặt chính sách xoá image cũ hơn 1
  ngày (đỡ tiền lưu trữ). Không cần thêm quyền build service account.
- `github-deploy` giờ có 10 vai trò (5 cũ + Cloud Functions Admin, Cloud Run
  Admin, Service Account User, Artifact Registry Administrator, Service Usage
  Admin).

### Báo có bản mới (20/11/2026)

Vicky merge màn Nhân viên, deploy ✅, mở app vẫn thấy bản cũ. Nguyên nhân:
`registerType: 'prompt'` mà không có code hỏi → bản mới nằm chờ mãi (MIA đã
dính lỗi này, quên chép sang). Thêm `src/BanMoi.tsx`: thanh vàng "Có bản app
mới · Cập nhật", và tự hỏi máy chủ mỗi 30 phút. Đã thử: build bản A, mở,
build bản B, tải lại → hiện thanh → bấm Cập nhật → ra bản B.

Máy đang giữ bản CŨ (chưa có BanMoi) phải tự thoát một lần: đóng HẾT tab/app
rồi mở lại, hoặc Ctrl+Shift+R. Từ bản này trở đi không cần nữa.

### Claude tự merge PR (20/11/2026)

Vicky: *"Next time bạn tự merge đi"*. Từ nay Claude tự merge PR vào `main` sau
khi build + test xanh, rồi theo dõi Actions tới ✅ và báo Vicky kết quả.

Vẫn HỎI Vicky trước khi merge khi:
- cần Vicky làm gì trên Google Cloud / Firebase trước (thêm quyền, bật dịch vụ);
- thay đổi xoá / chuyển đổi dữ liệu đã có, hoặc nới luật bảo mật;
- thay đổi quy tắc nghiệp vụ Vicky chưa chốt.
- 20/11: Vicky thử trên app THẬT: tạo tài xế bằng SĐT và đăng nhập được. Màn
  Nhân viên + 3 hàm máy chủ chạy đúng trên production.

### Sản phẩm, giữa chuyến, thất thoát (20/11/2026)

Vicky chọn:
- **Sản phẩm: bình có vỏ (cọc vỏ) + nước chai/thùng.** Sản phẩm có cờ `CoVo`:
  bình có vỏ thì phiếu giao phải ghi vỏ thu về / vỏ còn nợ / cọc; chai, thùng
  thì không. Không có bình bán đứt, không có đá/hàng khác (lúc này).
- **Giữa 2 chuyến: tuỳ chuyến.** Cuối mỗi chuyến chọn: *trả hết về kho* hoặc
  *để lại trên xe cho chuyến sau*. Vì vậy "hàng trên xe" tính theo **xe**,
  chạy liên tục qua các chuyến, không reset mỗi chuyến.
  → Đề xuất của Claude (chưa chốt): bắt buộc **đếm hàng + vỏ trên xe** mỗi khi
  hàng được để lại mà **tổ xe chuyến sau khác tổ chuyến trước**. Không đếm thì
  thiếu hụt không biết thuộc tổ nào.
- **Thất thoát: Admin xử lý tay.** App chỉ TÍNH và GHI chênh lệch (tiền, hàng,
  vỏ) trên chuyến, kèm tổ xe của chuyến đó. App KHÔNG tự trừ ai. Admin quyết
  định ghi nợ ai, bao nhiêu.

### Màn Xe, Sản phẩm, Khách hàng (20/11/2026)

- Một màn danh mục dùng chung (`src/screens/DanhMuc.tsx`), mỗi danh mục chỉ
  khai trường (`cauHinhDanhMuc.tsx`). **Không có nút xoá** — chứng từ cũ còn
  trỏ tới; thay bằng "Ngưng dùng". Luật cũng cấm xoá.
- **Xe** (Admin): biển số chuẩn hoá `51C-123.45` để so trùng ("51c 12345" =
  "51C-123.45"), tên gọi, chở tối đa, ghi chú.
- **Sản phẩm** (Admin): tên, đơn vị (Bình/Thùng/Lốc/Chai), giá bán mặc định,
  `CoVo` (có vỏ phải thu về), tiền cọc 1 vỏ (chỉ hiện khi CoVo).
- **Khách hàng** (Admin, **Sales, Điều phối** — người gặp khách mới): tên, SĐT
  (chuẩn hoá, báo trùng), địa chỉ giao (bắt buộc), ghi chú cho tài xế. Tìm
  kiếm không dấu ("nguyen" ra "Nguyễn"). Tài xế, phụ xe, kế toán, thủ kho chỉ
  đọc (chưa có tab; dùng ở màn sau).
- Chưa có: giá riêng theo khách, nhập khách từ Excel.
- Đã thử trên giả lập: thêm/trùng/ngưng cho cả 3; Sales thêm khách được, tài
  xế không thấy tab. Luật: Sales không tạo Xe/SanPham; tài xế không tạo khách;
  thiếu địa chỉ, giá âm, xoá, chưa đăng nhập đều bị chặn.

### Màn Đơn hàng (20/11/2026)

Vicky: *"Sales nhận đơn, sáng hôm sau điều phối gán xe"*.

- Tab **Đơn hàng** cho Admin, Sales, Điều phối. Mặc định xem đơn **ngày mai**
  (nút Hôm nay / Ngày mai, chọn ngày bất kỳ). Đầu danh sách có tổng số lượng
  theo sản phẩm — Điều phối/kho biết cần bao nhiêu hàng.
- Tạo đơn: tìm khách (không dấu) → bảng TẤT CẢ sản phẩm đang bán, gõ số lượng
  dòng cần → giá điền sẵn giá mặc định, **sửa được trên từng đơn**.
- Đơn **chụp lại** tên/địa chỉ/SĐT/ghi chú khách và tên/giá sản phẩm lúc tạo
  (`DonHang.Dong[]`). Đổi danh mục về sau không làm đổi đơn cũ.
- Trạng thái: `Moi` (Chờ gán xe) → `DaGan` → `DaGiao`; `Huy` kèm lý do bắt
  buộc. Chỉ sửa/huỷ khi còn `Moi`. Không xoá.
- Luật: chỉ Admin/Sales/Điều phối tạo; tạo phải là `Moi`, `ChuyenId` null,
  `TaoBoi` = mình; không tự gán xe từ màn này (để dành màn Điều phối).
- `npm run verify` (CI chạy trước deploy): ngày giờ VN, tổng tiền, kiểm tra
  đơn, biển số, logic nhân viên.
- **Chưa chốt: giá riêng theo khách** (đại lý vs khách lẻ). Hiện: giá mặc định,
  Sales sửa tay từng đơn.

### Màn Điều phối (20/11/2026)

Vicky: *"Giá giống nhau cho mọi khách, làm màn Điều phối đi"*. → **Không làm
giá riêng theo khách.** Giá mặc định của sản phẩm; Sales vẫn sửa tay được trên
từng đơn (khuyến mãi, làm tròn).

- Tab **Điều phối** (Admin, Điều phối). Mặc định **hôm nay** (đơn Sales nhập
  hôm qua cho ngày giao hôm nay).
- `Chuyen`: Ngay, XeId, BienSo, SoChuyen (tự đánh theo xe trong ngày, kể cả
  chuyến huỷ để số không bị dùng lại), TaiXe {uid, HoTen}, PhuXe[] (≤3),
  DonIds[] **theo thứ tự giao**, TrangThai, GhiChu.
  Trạng thái: `LapKeHoach` (Đang xếp đơn) → `DaXuatKho` → `DangGiao` →
  `HoanThanh`; `Huy`. App chỉ ghi `LapKeHoach`/`Huy`; các bước sau để máy chủ
  ghi ở màn Xuất kho.
- Tạo chuyến: chọn xe → **điền sẵn tổ xe của chuyến gần nhất của xe đó** (7
  ngày gần đây), đổi người thì sửa. Cảnh báo (không chặn) khi một người đang ở
  chuyến khác chưa xong cùng ngày.
- Gán đơn: tick đơn chờ → "Gán N đơn vào chuyến này". Một **transaction**: chỉ
  ghi khi chuyến còn LapKeHoach và mọi đơn còn Moi (hai người gán trùng thì
  người sau bị từ chối). Đơn được ghi `ChuyenId`, `TrangThai: DaGan`, `XeGan`
  ("51C-123.45 · C1" — Sales thấy đơn đi xe nào).
- Đổi thứ tự ↑↓, bỏ đơn ✕ (về lại "chờ"), sửa tổ xe, huỷ chuyến (chỉ khi
  không còn đơn). Cảnh báo **vượt sức chở** khi tổng số lượng > TaiTrong của xe.
- Luật: NguoiDung — Điều phối đọc được (để chọn người). DonHang — nhánh
  `ganHoacBoDon()` chỉ cho đổi ChuyenId/TrangThai/XeGan và kiểm `getAfter` của
  chuyến (còn LapKeHoach, DonIds khớp). Chuyen — không đổi ngày/xe/số chuyến,
  không tự đặt DaXuatKho, khoá khi đã xuất kho.
- Đã thử trên giả lập: đủ luồng trên; Sales thấy xe đã gán, không sửa được đơn
  đã gán. Luật: Sales không tạo chuyến; gán đơn mà chuyến không chứa đơn đó,
  sửa đơn đã gán, huỷ chuyến còn đơn, đổi xe, tự đặt "Đã xuất kho", sửa sau
  xuất kho, bỏ đơn khỏi chuyến đã xuất kho đều bị chặn.

### Kho, giao hàng, tiền, vỏ — trả lời của Vicky (20/11/2026)

*"mua từ nhà cung cấp, có trường hợp cho xe mang thêm hàng dư để bán cho khách
gọi dọc đường, cho tài xế tạo đơn tại chỗ, có khách ghi nợ trả sau, Khách chưa
trả vỏ thì ghi nợ vỏ hay thu tiền cọc"*

- Hàng **mua từ nhà cung cấp** → cần phiếu nhập hàng (+ tồn kho).
- Xuất kho có thể **nhiều hơn tổng đơn** (hàng dư để bán dọc đường) → phiếu
  xuất ghi số THỰC xuất, không mặc định bằng tổng đơn.
- **Tài xế tạo đơn tại chỗ** (khách gọi dọc đường) → lấy từ hàng dư trên xe.
- **Có khách ghi nợ** → cần sổ công nợ tiền theo khách.
- Vỏ: câu trả lời lặp lại câu hỏi — Claude hiểu là **tuỳ khách: hoặc ghi nợ
  vỏ, hoặc thu tiền cọc**, chọn trên từng lần giao. CHỜ Vicky xác nhận.
- 20/11 Vicky xác nhận: **vỏ thiếu → tuỳ khách, chọn mỗi lần giao** (nợ vỏ
  HOẶC thu cọc). **NCC đổi vỏ 1-1**: giao N bình đầy, lấy lại vỏ rỗng — app
  theo dõi vỏ rỗng trong kho và vỏ công ty đang nợ NCC. **Thu tiền: tiền mặt
  cho tài xế, chuyển khoản, ghi nợ trả sau.**

### Kế hoạch phần kho → giao → đối soát (Claude đề xuất 20/11)

Nguyên tắc như MIA: **tồn kho, vỏ, công nợ là số tài chính — chỉ máy chủ
ghi.** App gửi phiếu; Cloud Function kiểm tra và cộng/trừ trong transaction.

1. **Kho + Nhập hàng** — danh mục NCC; tồn đầu kỳ; phiếu nhập (đầy +, vỏ rỗng
   trả NCC −, nợ vỏ NCC ±). Thủ kho có mạng → hàm gọi trực tiếp (callable).
2. **Xuất kho theo chuyến** — số thực xuất (có thể > tổng đơn); tồn kho −,
   hàng trên xe +; chuyến → DaXuatKho (khoá điều phối).
3. **Giao hàng (tài xế, phải chạy KHI MẤT SÓNG)** — phiếu giao từng khách: số
   giao, vỏ thu, nợ vỏ/cọc, tiền mặt/CK/nợ; đơn tại chỗ từ hàng dư.
4. **Kết thúc chuyến** — đếm hàng dư, vỏ, tiền nộp → chênh lệch ghi nhận cho
   Admin xử lý tay; chọn trả kho hoặc để lại trên xe.
5. **Công nợ khách** (tiền, vỏ, cọc) + thu nợ.

### Bước 1: Kho + Nhập hàng (20/11/2026)

- Tab **Kho** (Admin, Thủ kho; Kế toán chỉ xem). Ba mục: Tồn kho · Phiếu nhập
  · Nhà cung cấp (Admin).
- `TonKho/{sanPhamId}`: `Day` (hàng đầy), `VoRong` (vỏ rỗng, chỉ CoVo).
  `NoVoNCC/{nccId__spId}.SoVo`: vỏ công ty nợ NCC (âm = NCC nợ lại).
  `PhieuNhap`, `DieuChinhTon` (vết). **App KHÔNG ghi được** mấy collection này.
- Hàm `nhapHang` (Admin, Thủ kho): một transaction — kiểm NCC, lấy CoVo từ
  danh mục (không tin app), chặn trả NCC nhiều vỏ hơn vỏ rỗng đang có, ghi
  phiếu + tồn + nợ vỏ. Vỏ trả NCC **tự điền = số nhập** (đổi 1-1), sửa được.
- Hàm `datTonKho` (Admin): đặt tồn đầu kỳ / điều chỉnh sau kiểm kho, **bắt
  buộc lý do**, ghi `DieuChinhTon` (trước → sau, ai, khi nào).
- Logic thuần ở `functions/src/khoLogic.ts` + test.
- `src/lib/goiMayChu.ts`: gọi callable + đổi lỗi thành câu tiếng Việt (dùng chung).
- Đã thử trên giả lập: tồn đầu kỳ 50 đầy/120 vỏ → nhập 100 đầy, trả 90 vỏ
  → 150 đầy/30 vỏ, nợ NCC 10 vỏ; trả 150 vỏ bị chặn. Thủ kho không thấy mục
  NCC, không ghi thẳng TonKho/PhieuNhap, không gọi datTonKho; Sales không đọc
  phiếu nhập, không gọi nhapHang.
- Chưa có: công nợ TIỀN với NCC (trả tiền nhập hàng), trả vỏ NCC riêng lẻ
  (không kèm nhập) — làm khi cần.

### Bước 2: Xuất kho + tài xế nhận hàng (20/11/2026)

Vicky: *"Có, tài xế bấm đã nhận đủ hàng"*.

- **Kho → Xuất kho** (Admin, Thủ kho): danh sách chuyến trong ngày. "Lập phiếu
  xuất" tự điền = tổng đơn của chuyến; sửa lên để mang **hàng dư** (app ghi
  "dư N để bán thêm"). **Chặn xuất ít hơn tổng đơn** (thiếu thì bỏ bớt đơn ở
  Điều phối) và chặn xuất quá tồn kho.
- Hàm `xuatKho`: `PhieuXuat/{chuyenId}` (id = mã chuyến → không xuất 2 lần),
  tồn kho −, `TrenXe/{xeId}.Hang` + (hàng đầy trên xe, theo XE, cộng dồn qua
  chuyến), chuyến → `DaXuatKho` (điều phối bị khoá). Lấy tên/CoVo từ danh mục
  và tổng đơn từ DonHang trên máy chủ, không tin số app gửi.
- Hàm `huyXuatKho` (đếm sai): chỉ khi tài xế CHƯA nhận; trả hàng về kho, trừ
  khỏi xe, chuyến về `LapKeHoach`; phiếu chép sang `PhieuXuatHuy` kèm lý do.
- Hàm `nhanHang`: **chỉ tài xế của chuyến** (hoặc Admin) — phụ xe không bấm
  được. Phiếu → `DaNhan` (ai, lúc nào); chuyến → `DangGiao`. Hộp xác nhận liệt
  kê lại số hàng, nhắc đếm lại.
- Tab **Chuyến của tôi** (Tài xế, Phụ xe — mở app là vào thẳng tab này): chuyến
  trong ngày có mình, hàng xuất kho, nút "Đã nhận đủ hàng", thứ tự giao (địa
  chỉ, bấm số gọi điện, ghi chú).
- `src/lib/nghe.ts`: hook nghe Firestore dùng chung (`useNghe`, `useNgheMot`).
- Đã thử trên giả lập: tự điền 18; xuất 15 bị chặn; xuất quá tồn bị chặn; xuất
  25+3 → tồn 75/7; huỷ → tồn về 100/10; xuất lại 20; phụ xe không có nút và
  máy chủ cũng từ chối; tài xế khác không thấy chuyến; tài xế nhận → Đang giao;
  kho thấy đã nhận, hết nút huỷ; xuất lần 2 / huỷ sau nhận / tài xế gọi
  xuatKho đều bị máy chủ từ chối.
- 20/11: PR #7 deploy ✅ (Actions #8).

### Giao hàng — Vicky chốt trước khi làm bước 3 (20/11/2026)

- **Tài xế ĐƯỢC giảm giá khi giao, bắt buộc ghi lý do**; app ghi lại để Admin
  xem (giá gốc theo đơn vs giá giao).
- **Chuyển khoản: app hiện mã QR đúng số tiền**; tài xế ghi "khách đã CK";
  **kế toán đối chiếu sao kê rồi bấm xác nhận**. Cần số tài khoản công ty.
- **Khách nhận ít hơn đơn: cho sửa số giao, bắt buộc lý do.** Hàng không giao
  vẫn nằm trên xe, cuối chuyến đếm lại.

### Bước 3: Giao hàng + Kế toán (23/11/2026)

Vicky: *"Không giới hạn, mỗi tối Admin soát danh sách giảm giá"*.

- **Chuyến của tôi → nút "Giao"** trên từng khách (chuyến `DangGiao`). Form:
  số giao + đơn giá (mặc định theo đơn), "Không giao được", lý do giao thiếu /
  giảm giá (bắt buộc khi có), **vỏ thu về** (mặc định = số giao; thiếu thì
  chọn "Nợ N vỏ" hoặc "Thu cọc"; thu dư = trả nợ vỏ cũ), **thu tiền**: Tiền mặt
  / Chuyển khoản (hiện **mã VietQR dựng trên máy**, không cần mạng) / Ghi nợ /
  Chia. Không cho giá giao cao hơn giá đơn.
- **Đơn tại chỗ** (+ Đơn tại chỗ): chọn khách trong danh sách hoặc **khách lẻ**
  (khách lẻ không ghi nợ được); chỉ bán trong số **hàng còn trên xe** = xuất −
  đã giao của chuyến (chưa tính hàng để lại từ chuyến trước — bước 4).
- **Chạy khi mất sóng**: ghi bằng `writeBatch` (PhieuGiao + DonHang → DaGiao /
  KhongGiao), KHÔNG await, không gọi máy chủ. Màn hình báo "⏳ N phiếu đang lưu
  trên máy" tới khi gửi xong. ⚠️ Xoá dữ liệu trình duyệt / đóng tab ẩn danh khi
  còn phiếu chưa gửi là MẤT phiếu (đã thấy khi thử).
- `PhieuGiao/{donId}` (đơn tại chỗ: id tự sinh) = **sổ gốc, không sửa, không
  xoá**. Quy tắc dùng chung app + máy chủ: `functions/src/giaoLogic.ts`.
- Luật: chỉ người có trong `Chuyen.ToXeUids` (máy chủ đặt lúc xuất kho; Điều
  phối ghi khi tạo/sửa tổ xe) và chuyến đang `DangGiao`; TaoBoi = mình; tiền
  mặt + CK + nợ = PhaiThu; CK > 0 thì `CK.TrangThai = ChoXacNhan`; phiếu theo
  đơn phải đúng chuyến. Đơn chỉ chuyển DaGiao/KhongGiao khi phiếu có thật
  (`existsAfter`). Chỉ Kế toán/Admin sửa được trường `CK`.
- Tab **Kế toán** (Admin, Kế toán): *Chuyển khoản chờ xác nhận* (Đã thấy tiền
  / Không thấy), *Soát giảm giá* theo ngày (giá gốc → giá giao, tổng tiền
  giảm, lý do) + giao thiếu / không giao, *Tài khoản nhận CK* (Admin; lưu
  `CaiDat/ThanhToan`, hiện QR thử 1.000đ để quét kiểm tra tên).
- Đã thử trên giả lập: đủ / thiếu + giảm giá + cọc + CK (QR 238.000đ) / không
  giao / ghi nợ — 2 phiếu ghi lúc MẤT SÓNG tự gửi khi có sóng; đơn tại chỗ quá
  hàng bị chặn; khách lẻ ghi nợ bị chặn; kế toán xác nhận CK; soát giảm giá.
  Luật: tài xế ngoài tổ, tiền không khớp, giả TaoBoi, sửa/xoá phiếu, tự xác
  nhận CK, đặt đơn Đã giao không phiếu, sửa tài khoản CK đều bị chặn.
- CHƯA: công nợ khách cộng dồn, hàng/vỏ/tiền cuối chuyến → bước 4.

### Kết thúc chuyến — Vicky chốt (23/11/2026)

*"Kế toán nhận tiền mặt, có bắt buộc đếm khi đổi tổ"*.
- Tài xế nộp tiền mặt cho **Kế toán**; kế toán bấm xác nhận số thực nhận.
- Hàng để lại trên xe mà **chuyến sau khác tổ → bắt buộc đếm**. Cùng tổ chạy
  tiếp thì được bỏ qua đếm.

### Bước 4: Kết thúc chuyến + nộp tiền + công nợ (23/11/2026)

- **Tài xế**: hết khách chưa ghi (khách không nhận vẫn phải ghi "Không giao
  được") → nút **🏁 Xong giao, về kho** (ghi từ máy tài xế, chạy cả khi mất
  sóng). Firestore gửi lệnh theo đúng thứ tự, nên khi máy chủ thấy `VeKho` thì
  mọi phiếu giao ghi trước đó cũng đã tới. Sau `VeKho` luật chặn ghi thêm phiếu.
- **Thủ kho** (Kho → Xuất kho, thẻ chuyến "Về kho"): **ĐẾM MÙ** — không hiện
  số phải có. Chọn *Trả hết về kho* (luôn đếm) hoặc *Để lại trên xe* (Vicky:
  chuyến sau khác tổ → bắt buộc đếm; cùng tổ → được bỏ qua; chưa có chuyến sau
  → bắt buộc). `functions/src/ketThucLogic.ts batBuocDem`.
- Hàm `ketThucChuyen`: số phải có = TrenXe (để lại + xuất) − giao; vỏ = để lại
  + thu; tiền mặt = Σ TienMat. Ghi `DoiSoatChuyen/{chuyenId}` (phải có, đếm,
  chênh lệch, tiền phải nộp). Trả kho → TonKho +, TrenXe về 0; để lại → TrenXe
  = số đếm. Cộng `CongNoKhach/{khachId}` (NoTien, NoVo theo sp — thu dư vỏ
  trừ nợ cũ, CocVo, TienCoc). Khách lẻ không vào công nợ. Chuyến → HoanThanh,
  `NopTien {ChoNop, PhaiNop}`. Chặn khi còn đơn chưa có phiếu trên máy chủ.
- `xuatKho` mới: chặn xuất khi xe còn chuyến khác chưa kết thúc; phiếu xuất
  ghi `DauChuyen` (hàng/vỏ để lại) → tài xế bán được cả hàng để lại.
- **Kế toán → Tiền mặt**: chuyến chờ nộp, nhập số thực nhận → ghi chênh lệch
  (Admin xử lý tay). **Kế toán → Công nợ**: nợ tiền, nợ vỏ, cọc theo khách.
- Đã thử trên giả lập (luồng đầy đủ): xuất C2 khi C1 chưa xong bị chặn; về kho
  lúc mất sóng; đếm bắt buộc (C2 khác tổ); chênh lệch đầy −1, vỏ −2; TrenXe
  9 bình (4 để lại + 5) + 2 thùng, 15 vỏ; tài xế C2 thấy hàng để lại; kế toán
  nhận 290k/300k → thiếu 10k; công nợ Quán B 200k + 3 vỏ. Luật: người ngoài tổ
  báo về kho, tài xế tự chốt / sửa NopTien / đọc công nợ, kế toán ghi công nợ
  thẳng, ghi phiếu sau khi chốt đều bị chặn.
- CHƯA: thu nợ khách (tiền, vỏ, hoàn cọc), báo cáo.

### Nhập công nợ đầu kỳ (23/11/2026)

Vicky: *"Làm nhập công nợ đầu kỳ trước"* (trước thu nợ, để chuẩn bị chạy thử).

- **Kế toán → Công nợ → "Nhập công nợ đầu kỳ (dán từ Excel)"** (chỉ Admin).
  Cột cố định: Tên | SĐT | Địa chỉ | Nợ tiền | Nợ vỏ <mỗi SP có vỏ> | Vỏ cọc
  <mỗi SP có vỏ> | Tiền cọc. Nút 📋 chép dòng tiêu đề để dán vào Excel. Xem
  trước từng dòng: Có rồi / Tạo mới / Trùng tên. Ô dán khoá tới khi tải xong
  danh mục (dán sớm thì cột vỏ bị lệch — đã thấy khi thử).
- Tìm khách: SĐT trùng trước, rồi tên trùng DUY NHẤT; không có → **tạo khách
  mới** (thiếu địa chỉ thì ghi "(chưa có địa chỉ)"). Excel ăn số 0 đầu SĐT →
  tự thêm lại.
- Hàm `nhapCongNoDauKy`: đầu kỳ lưu riêng `CongNoKhach.DauKy`; tổng = tổng
  hiện tại − đầu kỳ cũ + đầu kỳ mới → **nhập lại là THAY, không cộng dồn**, và
  không mất phần phát sinh qua chuyến. Vết: `DieuChinhCongNo`. Một khách hai
  dòng trong cùng lần dán → bỏ dòng sau, báo lỗi.
- Logic: `functions/src/dauKyLogic.ts` + test.
- Đã thử: khách có sẵn (nợ phát sinh 200k + 1 vỏ) + đầu kỳ 1tr/5 vỏ → 1,2tr/6;
  nhập lại 800k/4 vỏ → 1tr/5 (đúng, không cộng dồn); khách mới được tạo kèm
  cọc 2 vỏ / 100k; SĐT sai báo lỗi dòng.

### Thu nợ khách (23/11/2026)

Vicky: *"Làm thu nợ khách tiếp đi"*.

- `PhieuThu`: TienMat, ChuyenKhoan, TraVo {sp: n} (vỏ trả nợ), HoanCocVo
  {sp: n} + TienHoanCoc (công ty trả lại tiền cọc), KhachHangId (bắt buộc —
  khách lẻ không có nợ), Nguon `TaiXe` | `VanPhong`, DaGhiSo.
- **Tài xế** (Chuyến của tôi → **+ Thu nợ**): thấy nợ hiện tại của khách (số
  trên máy chủ, chưa tính chuyến đang chạy), nhập tiền mặt / CK (QR) / vỏ / trả
  vỏ cọc (hoàn = số vỏ × giá cọc hiện hành, không vượt tiền cọc đang giữ). Ghi
  bằng writeBatch → **được khi mất sóng**. Tiền mặt thu − hoàn cọc cộng vào số
  phải nộp; vỏ thu vào số vỏ phải có trên xe; `ketThucChuyen` áp vào công nợ
  và đánh dấu DaGhiSo.
- **Văn phòng** (Kế toán → Công nợ → bấm dòng khách, hoặc + Thu nợ): hàm
  `thuNoVanPhong` (Admin, Kế toán) áp ngay; CK tại văn phòng coi như đã thấy.
- Chặn thu quá nợ tiền / nợ vỏ / vỏ đang cọc (`thuNoLogic.ts`).
- **Xác nhận chuyển khoản chuyển sang máy chủ** (`xacNhanCK`, cho cả phiếu giao
  và phiếu thu): **"Không thấy" → CỘNG LẠI số đó vào nợ khách** (khách lẻ: chỉ
  đánh dấu). Luật cấm app sửa trường CK của PhieuGiao nữa. Thứ tự "Không thấy"
  trước hay sau lúc chốt chuyến đều ra cùng kết quả.
- Tài xế / phụ xe được ĐỌC CongNoKhach (để nhắc khách).
- Đã thử trên giả lập: khách nợ 500k / 4 vỏ / cọc 2 vỏ 100k → tài xế thu 200k
  TM + 100k CK + 3 vỏ + hoàn cọc 1 vỏ (50k) lúc MẤT SÓNG → chốt chuyến: tiền
  phải nộp 400k (250k giao + 200k − 50k), vỏ khớp 14 → nợ còn 200k / 1 vỏ /
  cọc 1 vỏ 50k → kế toán "Không thấy" CK 100k → nợ 300k → thu văn phòng 300k
  + 1 vỏ → 0. Luật/hàm: phiếu thu sau chốt, sửa phiếu thu, sửa CK thẳng, tài xế
  gọi thu văn phòng, thu quá nợ đều bị chặn.

### Báo cáo doanh thu (23/11/2026)

Vicky: *"Làm báo cáo doanh thu tiếp đi. Lưu ý check UX/UI như đã làm cho app
mia water"*.

- Tab **Báo cáo** (Admin, Kế toán). Nguồn duy nhất: `PhieuGiao` (sổ gốc).
  **Doanh thu = Σ số giao × đơn giá giao** (đã trừ giảm giá, KHÔNG gồm cọc;
  CK "Không thấy" vẫn là doanh thu — khách chuyển sang nợ). Logic thuần
  `src/lib/baoCao.ts` + `scripts/kiemTraBaoCao.ts` (trong verify).
- Kỳ: Hôm nay / Hôm qua / 7 ngày / Tháng này / Tháng trước / Tuỳ chọn (tối đa
  93 ngày — đọc thẳng phiếu, chưa có bảng tổng hợp sẵn). **So với kỳ trước**
  cùng số ngày; "Tháng này" so với CÙNG SỐ NGÀY đầu tháng trước (bài học MIA:
  so cả kỳ thì đầu kỳ luôn "giảm"). Tăng: xanh ▲; giảm: XÁM ▼ (không đỏ).
- Ô số: Doanh thu · Sản lượng theo đơn vị · Lượt giao (bán tại chỗ, không
  giao được) · Giảm giá (% giá gốc). Thu tiền: tiền mặt / CK / ghi nợ (thanh
  tỉ lệ + bảng; dòng "trong đó cọc vỏ").
- Biểu đồ cột (`components/BieuDoCot.tsx`) theo skill dataviz: 1 chuỗi, màu
  `--chinh` (validate_palette PASS), cột ≤ 24px bo 4px đầu, lưới 1px, trục y
  0/nửa/trần tròn ("2,5tr"), ≤ 7 nhãn x + nhãn cuối canh phải (bỏ nhãn quá sát
  nhãn cuối — đã thấy chồng "21/23/11"), chạm/rê → dòng chi tiết, "Xem dạng
  bảng". > 45 ngày thì gom theo tuần (thứ Hai). 3 màu thanh thu tiền
  (#0f5c8c, #e07a1f, #8a5cd1) chạy validate_palette PASS.
- Bảng: theo sản phẩm, theo xe, theo người nhận đơn (Sales — ghép DonId →
  DonHang.TenNguoiTao; đơn tại chỗ = "Bán tại chỗ"), top 10 khách (Xem tất cả).
- **Đo bằng máy ở 375 / 768 / 1280px** (`scratchpad bc.cjs`): tràn ngang, ô
  bấm < 44px, chữ bị cắt. Sửa: con của lưới phải `min-width: 0` (svg + dải
  chip đẩy thẻ tràn 11px ở 375px); số doanh thu không gãy "đ" xuống dòng.

### Báo cáo tồn kho & vỏ (23/11/2026)

Vicky: *"Làm báo cáo tồn kho và vỏ tiếp đi"*.

- Tab **Báo cáo** có 2 mục: Doanh thu (Admin, Kế toán) · **Tồn kho & vỏ**
  (Admin, Kế toán, **Thủ kho** — thủ kho chỉ thấy mục này).
- **Hàng & vỏ hiện tại** (ảnh chụp từ sổ máy chủ), mỗi sản phẩm một thẻ:
  kho đầy, trên xe đầy; với SP có vỏ: vỏ rỗng kho / xe, khách nợ vỏ, khách
  cọc vỏ → **vỏ đang lưu hành**; trừ nợ vỏ NCC → **vỏ của công ty**. "Trên xe"
  = số lúc xuất kho / chốt gần nhất (chưa trừ hàng đang giao dở) — có ghi chú.
- **Nhập – xuất – tồn theo kỳ** (≤ 93 ngày lùi): dựng NGƯỢC từ tồn hiện tại:
  cuối kỳ = hiện tại − biến động sau kỳ; đầu kỳ = cuối − biến động trong kỳ.
  Biến động = PhieuNhap (đầy +, vỏ − trả NCC), PhieuXuat (đầy −), DoiSoatChuyen
  trả kho (đầy +, vỏ +), DieuChinhTon (± theo trước/sau). ⚠️ **Thêm chứng từ
  mới làm đổi TonKho thì PHẢI thêm vào `bienDongTu()`**, không thì XNT lệch.
  Huỷ xuất kho = phiếu bị xoá + hàng trả lại → tự triệt tiêu.
- **Hao hụt khi chốt chuyến** trong kỳ (Σ chênh lệch đầy / vỏ, danh sách chuyến
  lệch) + **khách giữ nhiều vỏ nhất**.
- `src/lib/baoCaoKho.ts` + `scripts/kiemTraBaoCaoKho.ts` (dựng lại lịch sử 5
  ngày, khớp từng bước). Luật: Thủ kho được đọc CongNoKhach, DieuChinhTon.

### Rà UX toàn app (23/11/2026)

Vicky: *"check UX/UI của toàn bộ app, prefer như app mia water"*.

- `scripts/raUX.cjs` (Playwright): 3 vai trò (Admin, Tài xế, Sales) × mọi tab
  × các mục / form mở (Giao, Thu nợ, Đơn tại chỗ, Tạo đơn, Nhập hàng…) × **375
  / 768 / 1280px**. Đo: tràn ngang, phần tử ra ngoài khung, **vùng chạm < 44px**,
  chữ bị cắt, **tương phản < 4,5:1** (chữ thường) / 3:1 (chữ lớn). Lưu ảnh 375px.
  Dữ liệu mẫu đủ trạng thái: chuyến đang giao / lập kế hoạch / chờ nộp tiền,
  phiếu CK chờ, giảm giá, công nợ, tên khách + địa chỉ dài.
- Máy đo thấy (đã sửa): nút phụ 36px, ô ngày 40px, ô số 42px, SĐT bấm-gọi 17px
  (`a.goi`), ô tick 26px → tất cả ≥ 44px. Không có tràn / cắt chữ / thiếu tương
  phản.
- Soi ảnh thấy (máy không bắt được, đã sửa): danh sách đơn trong chuyến bó
  thông tin khách vào nửa màn (chừa chỗ cho ↑↓✕ cả ở màn tài xế) → flex, khách
  chiếm hết bề ngang; nút "Lưu giao hàng" gãy 3 dòng → rộng gấp đôi Huỷ; 4 nút
  cách trả tiền xếp lưới 2×2 trên điện thoại. ⚠️ Đổi `<li>` sang flex làm MẤT số
  thứ tự của `<ol>` — đã tự đánh lại bằng CSS counter (thứ tự giao là thông tin
  chính của tài xế).

### Tổng quan — Trang chủ (23/11/2026)

Vicky: *"Làm Tổng quan trước đi"* (trước khi chạy thử thật).

- Tab đầu tiên đổi tên **Tổng quan** (mọi vai trò trừ Tài xế / Phụ xe — tài xế
  chỉ còn MỘT tab "Chuyến của tôi", không hiện dải tab).
- **Hôm nay**: Doanh thu so với **hôm qua CÙNG GIỜ** (giờ ghi phiếu = `GioMay`
  trên máy tài xế, không có thì `TaoLuc`; `src/lib/tongQuan.ts cungGioHomQua`),
  lượt giao, tiền mặt đã thu (+ CK, nợ), đơn cho ngày mai.
- **Cần xử lý** — chỉ hiện việc đang có, theo vai trò, mỗi dòng **bấm là tới
  đúng màn + đúng mục**: đơn hôm nay chưa gán xe → Điều phối; chuyến chưa xuất
  kho, xe về chờ chốt → Kho/Xuất kho; chuyến chờ nộp tiền, CK chờ xác nhận,
  giảm giá cần soát → Kế toán (đúng mục); chuyến chốt bị lệch → Báo cáo/Tồn kho
  & vỏ. Việc gấp (vàng): chưa gán xe, chưa xuất, xe về chờ chốt. Không có việc:
  "✔ Không có việc nào đang chờ".
- Điều hướng: `App.di(man, muc)` → `mucBanDau` cho Kho / Kế toán / Báo cáo,
  `key` đổi theo lượt bấm để màn gắn lại đúng mục.
- **Chuyến hôm nay**: trạng thái + thanh tiến độ "đã giao x/y khách".
- Kho → Xuất kho nay hiện cả **chuyến "Về kho" của NGÀY KHÁC** (quên chốt hôm
  qua) — không thì Tổng quan trỏ tới mà không thấy.
- Chỉ đọc dữ liệu hôm nay / việc đang treo (không nạp lịch sử). Sales không
  đọc được DoiSoatChuyen — Tổng quan trỏ vào truy vấn rỗng cho vai trò đó.
- Đã thử: 4 vai trò; 6 lối bấm từ "Cần xử lý"; `scripts/raUX.cjs` (nay gồm
  Tổng quan của Admin, Sales, Thủ kho, Kế toán) — không lỗi ở 375/768/1280.

### Giao diện theo chuẩn MIA (23/11/2026)

Vicky (gửi ảnh màn đăng nhập + Tổng quan MIA): *"Update UX/UI, tôi thấy chưa
đẹp và tối ưu như bên app mia water"*.

- **Hệ màu = MIA** (Xanh hoàng gia: đầu trang #1e40af, nút #2563eb, thanh tab
  #173d80, vàng nhấn #f2bb58). **Hai bộ theo VAI TRÒ** (`data-giaodien` trên
  `<html>`): tài xế / phụ xe = **"Sổ Kho"** (nền kẻ ô, góc vuông, viền đậm, chữ
  gần đen — dưới nắng); còn lại = **"Nhãn Chai"** (bo 18px, nút viên thuốc,
  viền nhạt). Class chỉ dùng biến (`--chinh`, `--the`, `--bo-the`, `--bo-nut`…).
- **Đầu trang**: logo · "Đại Phúc Khang" · "Tên · Vai trò"; viên **Có mạng /
  Mất mạng**; nút **AA** (chữ to 115%, nhớ trên máy); **In** (chỉ màn rộng);
  Đăng xuất.
- **Thanh tab có biểu tượng** (SVG vẽ tay, `components/BieuTuong.tsx`, không
  tải ngoài): điện thoại = neo ĐÁY, viên vàng bọc biểu tượng mục đang mở; từ
  900px = menu NGANG dưới đầu trang, gạch vàng dưới mục đang mở.
- Admin còn **7 tab**: Tổng quan · Điều phối · Đơn hàng · Kho · Kế toán · Báo
  cáo · **Danh mục** (gom Khách hàng, Sản phẩm, Xe, Nhân viên, Nhà cung cấp —
  như "Quản trị" bên MIA; có "‹ Danh mục" để quay về). NCC chuyển từ Kho sang
  Danh mục. Sales / Điều phối giữ tab Khách hàng riêng.
- **Đăng nhập** như MIA: nền xanh nhạt + hai vòng giọt nước; nhãn chữ hoa giãn;
  ô nền nhạt; "Hiện" mật khẩu; "Vào hệ thống"; dòng "Lần đầu cần có mạng…".
  Từ 900px chia đôi: giới thiệu trái, form phải.
- Tổng quan: thẻ "Hôm nay" chứa 4 ô số nền xanh nhạt; "Cần xử lý" và "Chuyến
  hôm nay" chia 2 cột ở màn rộng. Bảng: tiêu đề cột chữ hoa nhỏ, nền nhạt.
- **Logo tạm** (giọt nước) + bộ **icon PWA** (`scripts/taoIcon.mjs`, maskable
  riêng) → điện thoại có nút "Cài app". CÓ LOGO THẬT thì thay SVG trong
  `BieuTuong.tsx` + `taoIcon.mjs`.
- Rà máy (`scripts/raUX.cjs`, nay chọn tab bằng `.tabbar`): sửa ô chọn NCC tên
  dài tràn 11px; nhãn "Tổng quan" bị cắt ở 7 tab/375px (bớt đệm, chữ 9,5px ở
  màn ≤ 420px); nút đầu trang 44px. Không còn lỗi ở 375 / 768 / 1280.

## Chọn sản phẩm bằng ô tìm (24/11/2026)

- Form Đơn hàng không liệt kê hết sản phẩm nữa. Người lên đơn gõ tên vào ô "+ Thêm sản phẩm", app gợi ý theo
  từng từ, không cần dấu ("kiem up" → Lavie Kiềm Úp 19L, "19" → mọi loại 19L). Enter chọn gợi ý đầu, rồi nhảy
  thẳng vào ô số lượng. Dòng nào thừa thì bấm ✕. Sản phẩm đã có trong đơn không hiện lại trong gợi ý.
- Trên điện thoại, tên sản phẩm nằm một dòng riêng, ô số lượng và ô giá nằm ở dòng dưới.

## Chọn xe ngay lúc tạo đơn (24/11/2026)

- Form đơn có ô **Xe giao**. Admin/Điều phối thấy từng chuyến đang xếp trong ngày ("51D · C1 · Anh Năm"):
  chọn thì đơn vào thẳng chuyến đó, cùng transaction với màn Điều phối (`src/lib/ganDon.ts`).
- Xe chưa có chuyến đang xếp (hoặc người lên đơn là Sales) → đơn lưu `XeDuKien {XeId, BienSo}`, vẫn "Chờ gán
  xe". Khi Điều phối **tạo chuyến** cho xe đó, mọi đơn chờ dự kiến xe này tự vào chuyến mới.
- Điều phối bỏ đơn khỏi chuyến → xoá luôn `XeDuKien` (để chuyến sau không tự kéo lại). Luật `ganHoacBoDon`
  thêm `XeDuKien` vào danh sách trường được đổi.
- Chọn xe khi danh sách chuyến chưa tải xong: app tự chuyển sang chuyến đầu đang xếp của chính xe đó.

## Nút bỏ sản phẩm trong đơn (02/12/2026)

- Dấu ✕ dễ hiểu nhầm là "xoá số để nhập lại". Đổi thành **thùng rác đỏ** (nhãn "Bỏ … khỏi đơn"), và sau khi bỏ hiện
  dòng **"Đã bỏ … khỏi đơn · Hoàn tác"**: bấm Hoàn tác thì dòng quay lại đúng vị trí, giữ số lượng đã nhập.

## Hoá đơn (05/12/2026)

- **Báo cáo → Hoá đơn** (Admin, Kế toán). Hoá đơn = PhieuGiao (sổ gốc tài xế lập khi giao). Mã `HĐ-xxxxxx`;
  đơn đặt cùng id nên mã đơn là `ĐH-xxxxxx` (cùng đuôi).
- Bấm vào hoá đơn: bảng **Đặt / Giao / Giá đặt / Giá bán** (ô lệch tô vàng), lý do giảm giá / giao thiếu, thanh
  toán, vỏ, và **đơn đặt gốc**: ai lên đơn, lúc nào, ghi chú, và đơn có bị sửa sau khi tạo không (sửa gì).
- Lọc: kỳ, tìm (khách, mã, biển số, người giao), Lệch so với đơn / Bán tại chỗ / Không giao được.
- Đơn mới lưu `DongBanDau` (dòng lúc tạo) + mỗi lần sửa ghi `SuaDonLuc`, `TenNguoiSua`, `SoLanSua`. Đơn tạo trước
  ngày này không có lịch sử sửa.
- Giới hạn: app chỉ so được **đơn đã nhập** với **hàng đã giao** và **đơn lúc tạo** với **đơn sau sửa**. App
  không biết khách đã báo gì qua điện thoại — nhập sai ngay từ đầu thì đơn và hoá đơn vẫn khớp.

## Khách báo đơn ghi sai (05/12/2026)

- Màn giao của tài xế (đơn có đặt trước): ô **"Khách báo đơn bị ghi sai"** → bắt buộc ghi **khách nói đã đặt gì**.
  Phiếu giao lưu `KhachBaoSai`, `KhachNoiDaDat` (kiểm ở `kiemTraPhieuGiao`). Đơn tại chỗ không có ô này.
- Hoá đơn: nhãn đỏ "Khách báo sai", lọc "Khách báo ghi sai", dòng "Lên đơn: <tên>", tìm được theo người lên đơn,
  và bảng **theo người lên đơn**: đơn đã giao · khách báo sai · %. Bấm số báo sai → lọc đúng các hoá đơn đó.
- Chỉ đo được khi tài xế chịu đánh dấu: con số là mức tối thiểu, không phải toàn bộ lỗi lên đơn.

## Xuất Excel + chọn cột hiển thị (05/12/2026)
- Báo cáo → Hoá đơn: 30 cột chọn được (mặc định 8: mã HĐ, ngày, khách, tiền hàng, cần trả, đã trả, ghi nợ, trạng thái). "Xuất Excel" xuất đúng cột đang chọn + đúng bộ lọc/kỳ đang xem. Thêm "Excel chi tiết hàng": mỗi dòng một sản phẩm (để pivot theo SP/khách).
- Báo cáo → Tồn kho & vỏ → "Bảng tổng hợp theo sản phẩm": 22 cột (tồn, xuất, nhập, vỏ…). Cột vỏ để trống với SP không có vỏ.
- Lựa chọn cột lưu theo TỪNG MÁY (localStorage `cot:<màn>`), không đồng bộ giữa máy/người — cố ý, tránh thêm collection + rules.
- File .xlsx tạo ngay trên trình duyệt (fflate), không gửi dữ liệu đi đâu. Số giữ dạng số (#,##0), dòng tiêu đề cố định + bộ lọc.
- Điện thoại: hoá đơn hiện dạng thẻ với các cột đã chọn; máy tính: bảng, bấm dòng để mở chi tiết + đơn đặt.

## Báo cáo chuyển vào tab Danh mục (05/12/2026)
- Admin: bỏ tab "Báo cáo" khỏi dải tab (7 → 6 tab). Tab Danh mục giờ có 2 nhóm: Báo cáo (Doanh thu / Hoá đơn / Tồn kho & vỏ — bấm là mở thẳng mục đó) và Danh mục (5 mục cũ). Có nút "‹ Danh mục" để quay lại.
- Kế toán, Thủ kho: KHÔNG có tab Danh mục (dữ liệu gốc chỉ Admin sửa) nên vẫn giữ tab Báo cáo riêng.
- Lối tắt từ Tổng quan ("chuyến chốt bị lệch") vẫn mở đúng Báo cáo → Tồn kho.

## Sửa / huỷ phiếu nhập (07/12/2026)
Vicky: *"nhân viên làm sai mà giờ ko xoá hay sửa phiếu nhập được. Chỉnh lại cho phép edit"*.
- Function `suaPhieuNhap` (Admin, Thủ kho): một transaction ĐẢO phiếu cũ rồi áp phiếu mới lên `TonKho` + `NoVoNCC` (logic thuần `tinhSuaNhap` + test). Sửa được NCC, ngày, số lượng, giá, vỏ trả, ghi chú. `Huy: true` = đảo + xoá phiếu.
- **Bắt buộc lý do.** Bản trước khi sửa/huỷ chép vào `PhieuNhapSua` (Truoc, Sau, LyDo, ai, lúc). Phiếu đã sửa hiện "✎ Đã sửa n lần · người · lý do".
- **Thủ kho chỉ sửa/huỷ trong 7 ngày** kể từ lúc tạo phiếu (Vicky chốt 07/12); Admin không giới hạn. Phiếu cũ không có TaoLuc → tính từ ngày nhập. Hằng số: `THU_KHO_SUA_TRONG_MS` + `SUA_TRONG_MS` (Kho.tsx).
- Chặn khi đảo làm âm kho (hàng của phiếu đã xuất đi).
- App vẫn KHÔNG ghi thẳng PhieuNhap/TonKho (rules chỉ thêm quyền đọc PhieuNhapSua).
- Đã thử trên giả lập: Admin sửa 100/88 → 80/70: kho 120/45 → 100/63, nợ vỏ 12 → 10; Thủ kho nhập 10 thùng rồi huỷ: 30 → 40 → 30.

## Màn xác nhận trước khi lưu phiếu nhập (07/12/2026)
- Bấm "Xem lại & lưu ›" → màn tóm tắt: NCC, ngày, từng sản phẩm (số lượng to, thành tiền, vỏ trả → nợ vỏ NCC thay đổi, **kho sau khi lưu**), tổng tiền. Nút "✓ Đúng, lưu phiếu" / "‹ Quay lại sửa" (giữ nguyên số đã gõ). Áp dụng cả khi sửa phiếu.
- Cảnh báo vàng (không chặn): số nhập ≥ 3× lần nhập lớn nhất 30 ngày qua ("gõ dư số 0?"), giá lệch > 20% so với lần nhập gần nhất, chưa có giá, sản phẩm có vỏ mà trả 0 vỏ, ngày nhập không phải hôm nay. Logic thuần `src/lib/nhapKho.ts` + `scripts/kiemTraNhapKho.ts`.

## Vỏ chung, bỏ cọc (07/12/2026)
Vicky: *"bên npp hàng tồn kho vỏ chỉ cần theo dõi số tổng"*. Chốt: gộp hẳn thành 1 loại vỏ; NCC nhận vỏ mọi hiệu; nợ vỏ NCC vẫn theo từng NCC (một số tổng / NCC); KHÔNG cọc vỏ, không hoàn cọc.
- `functions/src/vo.ts`: khoá chung `VO`. Mọi bảng vỏ vẫn dạng `Record<string, number>` nhưng chỉ GHI khoá `VO`; khi ĐỌC luôn cộng mọi khoá (`tongVo`) → dữ liệu cũ theo từng sản phẩm tự gộp vào.
- Kho: vỏ rỗng ở `TonKho/VO.VoRong`. `TonKho/{sp}.VoRong` cũ được cộng vào và đặt 0 ngay lần đầu có giao dịch chạm vào (nhập, sửa phiếu, chốt chuyến, đặt tồn vỏ).
- Nợ vỏ NCC: `NoVoNCC/{ncc}__VO`. Các doc cũ `{ncc}__{sp}` được cộng vào rồi XOÁ khi có phiếu nhập/sửa của NCC đó.
- Phiếu giao mới: một dòng vỏ `{SanPhamId:'VO'}`: thiếu = Σ bình có vỏ đã giao − vỏ thu → ghi nợ hết cho khách. Phiếu cũ (một dòng / sản phẩm, có cọc) vẫn đọc và kiểm được.
- Chốt chuyến: đếm MỘT số vỏ rỗng. Thu nợ: MỘT ô "thu vỏ nợ". Đầu kỳ: 5 cột (Tên, SĐT, Địa chỉ, Nợ tiền, Nợ vỏ).
- Đặt tồn: dòng "Vỏ rỗng" (Admin) đặt số vỏ chung; đặt tồn sản phẩm chỉ còn hàng đầy.
- Báo cáo Tồn kho & vỏ: một thẻ cân vỏ chung (vỏ trong bình đầy của mọi SP có vỏ + rỗng + khách giữ − nợ NCC), một thẻ XNT vỏ rỗng; thẻ sản phẩm chỉ còn hàng đầy. Bảng tổng hợp có thêm dòng "Vỏ (chung)".
- Cọc cũ: khách nào còn `CocVo`/`TienCoc` từ trước vẫn hiện (cột "Cọc (cũ)"), nhưng app KHÔNG còn chỗ hoàn cọc — xử lý tay ngoài app.
- Chưa đổi: vỏ khách trả tại văn phòng (`thuNoVanPhong`) giảm nợ khách nhưng KHÔNG cộng vào kho (như trước) — thủ kho phải đặt tồn vỏ khi nhận.
- Đã thử trên giả lập với dữ liệu cũ 2 loại bình: nhập/sửa/huỷ (kho vỏ 55→5→25→60, nợ NCC 17→27→47→17 đúng), giao 15 thu 10 → nợ 5 (cộng nợ cũ 12 = 17), chốt chuyến đếm 22/23 → lệch −1, báo cáo cân vỏ khớp.

## Màn Tồn kho gọn theo mẫu Mia Water (07/12/2026)
Vicky: *"tham khảo phần tồn kho bên app mia water và làm theo như vậy. Không quá chi tiết"*.
- `src/screens/TonKhoHienTai.tsx` + logic thuần `src/lib/tonKho.ts` (test `scripts/kiemTraTonKho.ts`).
- Một bảng mỗi sản phẩm: Trong kho · Trên xe · Đơn chờ · Có thể bán · ĐVT. Lọc Tình trạng (còn / hết / tồn âm / đơn chờ vượt tồn, có đếm), Đang bán / cả ngưng bán, tìm tên, Xuất Excel. Ô số: còn, hết, âm/vượt, tổng trong kho theo ĐVT, trên xe (+ cộng cả xe), vỏ rỗng (+ nợ NCC).
- Trên xe = TrenXe.Hang − phiếu giao của chuyến đang chạy (máy chủ chỉ trừ khi chốt chuyến).
- Đơn chờ = đơn Mới + đơn gán vào chuyến còn "lập kế hoạch". Có thể bán = trong kho − đơn chờ. DPK không giữ chỗ như Mia — đây là số ước tính, không chặn bán.
- Một kho nên không có lọc theo kho.
- Tab Kho → Tồn kho: dùng màn này; Admin bấm dòng / ô Vỏ rỗng để đặt tồn.
- Báo cáo → Tồn kho & vỏ: mặc định chỉ màn này; XNT theo kỳ, cân vỏ, hao hụt, khách giữ vỏ nằm sau nút "Xem chi tiết" (chỉ tải khi mở).
- **Lên đơn (07/12/2026):** mỗi dòng sản phẩm hiện "có thể bán N"; gõ số vượt thì cảnh báo vàng "Vượt X — chỉ còn N có thể bán" (KHÔNG chặn — hàng có thể sắp nhập). Ô tìm sản phẩm cũng hiện có thể bán. Sửa đơn: cộng lại phần của chính đơn đó. Hook `src/lib/dungTonKho.ts`, hàm `canhBaoLenDon`.

## Vỏ khách trả ở văn phòng vào kho (07/12/2026)
- `thuNoVanPhong`: vỏ kế toán thu (TraVo + HoanCocVo cũ) cộng ngay vào `TonKho/VO` trong cùng transaction. PhieuThu ghi thêm `Ngay` (giờ VN) + `VoVaoKho`.
- Báo cáo XNT vỏ thêm dòng "Khách trả ở văn phòng" (đọc PhieuThu có `Ngay`, Nguon VanPhong). Phiếu thu văn phòng trước ngày này không có `Ngay` nên không bị tính (đúng: lúc đó vỏ chưa vào kho).
- Màn thu nợ văn phòng nhắc "nhớ chuyển vỏ xuống kho". Thử giả lập: kho 45 → 48 khi thu 3 vỏ, nợ khách 12 → 9.

## Tab "Danh mục" → "Quản trị", menu theo nhóm như Mia (07/12/2026)
- Admin: tab đổi tên Quản trị; ô tìm chức năng (bỏ dấu, có từ khoá phụ; Enter mở mục đầu) + 6 nhóm ô: Bán hàng · Hàng hoá · Đối tác · Tiền · Báo cáo · Hệ thống. Mục nằm ở tab khác (Kho, Kế toán, Đơn hàng) thì nhảy sang tab đó đúng mục con. Danh sách: `NHOM_QT` trong App.tsx.
- Mới: **Báo cáo khách** (Báo cáo → Khách): khách lâu không mua (≥15/30/60/90 ngày, đọc phiếu giao 180 ngày; khách mua nhiều 90 ngày qua xếp trước) và khách đang nợ vỏ/tiền; xuất Excel. `src/lib/baoCaoKhach.ts` + test.
- So với Mia, CHƯA có (chờ Vicky chọn, cần chốt luật): Chi phí + danh mục chi phí, Sổ quỹ, Lãi lỗ & dòng tiền, Xuất huỷ / vỡ, Trả hàng, Nhật ký thay đổi, Phân quyền tuỳ chỉnh. Không cần cho DPK: Kho / Chuyển kho (một kho), Loại vỏ / Tất toán vỏ (vỏ chung, không cọc).

## Xuất huỷ / vỡ (07/12/2026)
Vicky: *"làm xuất huỷ / vỡ trước, chỉ Admin được ghi"*.
- Function `xuatHuy` (CHỈ Admin) + logic thuần `functions/src/huyLogic.ts` (test). Collection `PhieuHuy` (Admin, Thủ kho, Kế toán đọc; app không ghi).
- Một phiếu: hàng đầy bị huỷ theo sản phẩm (hàng có vỏ: tick "vỏ còn dùng được" → cộng vào vỏ rỗng, không tick = mất vỏ) + số vỏ rỗng vỡ/hỏng. Lý do bắt buộc: Vỡ / Hỏng / rò rỉ / Hết hạn / Khác (Khác phải ghi chú). Không cho kho âm.
- Màn: Kho → "Xuất huỷ" (danh sách 30 ngày; Admin có nút ghi + màn xác nhận trước khi lưu). Quản trị → Hàng hoá → "Xuất huỷ / vỡ".
- Phiếu KHÔNG sửa / huỷ được — nhầm thì đặt tồn lại (có vết DieuChinhTon).
- XNT báo cáo tồn kho: cột "Xuất huỷ / vỡ" (đầy) và "Vỏ huỷ" (+giữ / −hỏng).
- Thử giả lập: huỷ 3 Bình 20L giữ vỏ + 2 vỏ hỏng → đầy 120 → 117, vỏ 45 → 46; Thủ kho gọi hàm bị chặn.

## Chi phí (07/12/2026)
Vicky: *"làm chi phí: xăng, sửa xe, lương, chỉ Admin nhập"*.
- Collection `ChiPhi`: Ngay, Nhom (Xang | SuaXe | Luong), SoTien, XeId/BienSo (xăng, sửa xe — tuỳ chọn), NhanVienId/TenNhanVien (lương — tuỳ chọn), GhiChu. Rules `chiPhiHopLe`: CHỈ Admin tạo / sửa / xoá; Admin + Kế toán đọc. Nhóm phải khớp `NHOM_CHI_PHI` (src/lib/chiPhi.ts) — đổi nhóm sửa cả hai chỗ.
- Màn: Kế toán → Chi phí; Quản trị → Tiền → Chi phí. Kỳ: tháng này / tháng trước / 7 ngày / hôm nay. Ô tổng + từng nhóm (bấm để lọc), xăng + sửa xe theo xe, xuất Excel. Admin bấm dòng để sửa / xoá.
- Xoá là xoá hẳn (chưa có nhật ký thay đổi).
- Chưa có: nhóm "Khác", danh mục chi phí tự thêm, chi phí vào báo cáo lãi lỗ.

## Chi phí "Khác" + menu Quản trị kiểu Mia (07/12/2026)
- Nhóm chi phí thứ 4 `Khac` (điện, thuê kho, phí ngân hàng…): BẮT BUỘC ghi chú, không gắn xe / nhân viên — kiểm ở cả `kiemTraChiPhi` và rules `chiPhiHopLe`. Một khoản "Khác" lặp đều hằng tháng → nên tách thành nhóm riêng.
- Menu Quản trị làm lại theo Mia: thẻ nhóm xếp một cột giữa màn (max 980px), lưới đúng 3 ô, ô không viền; màn ≥600px icon trái chữ phải, điện thoại icon trên chữ dưới; mô tả mục chỉ ở tooltip. Mỗi mục một icon riêng (BieuTuong.tsx) — thêm mục mới thì thêm icon, đừng dùng lại.

## Mục Quản trị mở NGAY TRONG Quản trị (07/12/2026, kiểu Mia)
Vicky: *"mở trong Quản trị như Mia"*. Bấm một ô ở menu Quản trị → `moQT(m)` (App.tsx) đặt state `qt`: màn đó hiện dưới đầu màn "‹ Quản trị | tên mục", tab Quản trị vẫn sáng, KHÔNG nhảy tab. Màn có dải nút mục con (KeToan, Kho, BaoCao) nhận `chiMuc` → ẩn dải nút, chỉ hiện đúng mục đó. Bấm tab Kế toán / Kho trực tiếp (hoặc "chỉ đường" từ Tổng quan qua `di`) → `qt` = null, vẫn như cũ có dải nút. Màn mới có mục con thì cũng nhận `chiMuc`.

## Danh mục chi phí (07/12/2026, như Mia)
Vicky: *"làm danh mục chi phí như Mia"*. Nhóm chi phí chuyển từ mã nguồn sang Firestore `DanhMucChiPhi/{MaNhom}` {Ten, TrangThai, GanVoi: xe|nhanvien|khong, BatBuocGhiChu}.
- Màn Quản trị → Hệ thống → Danh mục chi phí (`src/screens/DanhMucChiPhi.tsx`, KeToan muc `dmcp`): thêm (mã tự sinh từ tên, không dấu), đổi tên, ngưng / dùng lại; cột tháng này, từ đầu năm, số khoản, dùng lần cuối.
- Rules: chỉ Admin ghi; Admin + Kế toán đọc; KHÔNG xoá; GanVoi + BatBuocGhiChu khoá sau khi tạo. `chiPhiHopLe` giờ đọc nhóm từ danh mục: nhóm phải tồn tại; phiếu mới / đổi nhóm thì nhóm phải đang dùng (sửa phiếu cũ của nhóm đã ngưng vẫn được); xe / nhân viên / ghi chú theo nhóm.
- Danh mục trống → Admin bấm "Nạp 4 nhóm có sẵn" (Xang, SuaXe, Luong, Khac — đúng mã cũ nên phiếu cũ giữ tên nhóm). Chưa nạp thì KHÔNG ghi được chi phí (rules chặn).

## Sổ quỹ (07/12/2026, theo Mia)
Vicky: *"làm sổ quỹ như Mia"*. Màn Quản trị → Tiền → Sổ quỹ (Kế toán: tab Kế toán → Sổ quỹ). Logic `src/lib/soQuy.ts`, test `scripts/kiemTraSoQuy.ts`.
- **Không lưu số dư** — cộng lại từ chứng từ mỗi lần mở: đầu kỳ + thu − chi. Hai quỹ: Tiền mặt (két), Chuyển khoản (tài khoản).
- Nguồn: THU tiền mặt = `Chuyen.NopTien` đã nộp (đúng số kế toán đếm, ngày = lúc xác nhận) + PhieuThu văn phòng; THU CK = PhieuGiao / PhieuThu có CK **đã xác nhận**; CHI = ChiPhi theo `HinhThuc` (mới: Tiền mặt / Chuyển khoản; phiếu cũ = tiền mặt) + hoàn cọc vỏ văn phòng; KiemQuy chênh lệch (thừa = thu, thiếu = chi, mỗi quỹ một dòng).
- `SoQuy/DauKy` {TienMat, ChuyenKhoan, TuNgay}: Admin khai; chưa khai thì màn cảnh báo, không cho kiểm quỹ. Chứng từ trước TuNgay không cộng.
- `KiemQuy`: Admin ghi; rules kiểm ChenhLech = Dem − TheoSo; không sửa / xoá. Ô bỏ trống = không kiểm quỹ đó.
- Admin + Kế toán xem; Thủ kho, Sales, tài xế không thấy.
- **CHƯA CÓ:** (trả NCC đã có — xem mục dưới.) Phiếu thu văn phòng trước 07/12 (không có `Ngay`) không vào sổ.

## Trả NCC + Công nợ NCC (07/12/2026)
- Phiếu nhập có thêm `TraTienMat`/`TraChuyenKhoan` (tiền trả ngay lúc nhập). CHỈ Admin ghi được — function `nhapHang`/`suaPhieuNhap` kiểm bằng `docTraTien` (functions/src/traNccLogic.ts). Thủ kho nhập = ghi nợ toàn bộ.
- Phiếu đã có tiền trả thì KHÔNG huỷ được (`loiHuyCoTien`): Admin sửa số trả về 0 trước rồi mới huỷ — để sổ quỹ không lệch âm thầm.
- Trả sau: collection `TraNCC` (Admin tạo/xoá, không sửa; KeToan đọc). Nợ đầu kỳ: `CongNoNCC/{nccId}.NoDauKy`.
- Công nợ NCC KHÔNG lưu số dư: `tinhCongNoNCC` (src/lib/congNoNCC.ts) = đầu kỳ + tiền hàng phiếu nhập (không huỷ) − trả lúc nhập − TraNCC. Phiếu thiếu đơn giá được đếm và cảnh báo (nợ bị thấp).
- Sổ quỹ lấy cả hai nguồn (Loai TraNCC, chia TM/CK). Màn: Quản trị › Đối tác › Công nợ NCC (= Kế toán › Nợ NCC).

## Nhật ký thay đổi (07/12/2026, theo Mia — chặt hơn Mia)
Vicky: *"làm các phần còn thiếu khác trước đi"* (lãi lỗ: Vicky có cách tính riêng — **chờ Vicky giải thích**, đã hẹn nhắc).
- Màn Quản trị › Hệ thống › Nhật ký thay đổi (chỉ Admin). Lọc hành động / người / đối tượng / tìm chữ; bấm dòng xem Trường – Cũ – Mới; xuất Excel; mỗi lần tải 300 dòng.
- Collection `NhatKyThayDoi`: {NguoiSua, ThoiGian, HanhDong (sua/trangthai/huy/xoa/datlai), BoSuuTap, MaDoiTuong, TenDoiTuong, MoTa, ThayDoi[{Truong,Cu,Moi}], LyDo, Nguon}. Chỉ tạo; không ai sửa / xoá, kể cả Admin. Logic thuần: `functions/src/nhatKyLogic.ts`; app ghi qua `src/lib/ghiNhatKy.ts` (cùng batch với lần sửa).
- **Khác Mia — rules BẮT BUỘC:** sửa KhachHang, SanPham, NhaCungCap, Xe, NguoiDung, DonHang (sửa/huỷ khi còn Moi), ChiPhi, DanhMucChiPhi, SoQuy, CongNoNCC, CaiDat phải mang `NhatKyId` MỚI trỏ tới dòng nhật ký tạo trong CHÍNH lần ghi đó (existsAfter + ThoiGian == request.time + đúng đối tượng + đúng người). Xoá ChiPhi / TraNCC: dòng nhật ký mã cố định `xoa-<BoSuuTap>-<id>`. Không kèm nhật ký → bị từ chối. Mượn nhật ký cũ / sai đối tượng / mạo danh → bị từ chối (đã thử 18 ca REST).
- Máy chủ ghi trong transaction: sửa / huỷ phiếu nhập, đặt tồn, huỷ phiếu xuất, ngưng / mở nhân viên, đặt lại mật khẩu (không ghi mật khẩu).
- KHÔNG ghi: chứng từ mới; gán / gỡ đơn khỏi chuyến, đổi thứ tự (điều phối — vận hành hằng ngày, quá nhiều dòng); nhận tiền tài xế, xác nhận CK (đã mang tên người làm trên chứng từ). Không dùng trigger Firestore (vướng Eventarc, xem mục Nhân viên).
- Sửa trên Firebase Console (Admin SDK / chủ project) KHÔNG để lại nhật ký — rules không áp cho Console.

## Phân quyền chi tiết (07/12/2026, theo Mia)
Vicky: *"làm tất toán vỏ và phân quyền chi tiết"*. Màn Quản trị › Hệ thống › Phân quyền (chỉ Admin). Logic + bảng mã quyền: `functions/src/quyenLogic.ts` (dùng chung app + functions).
- **Ba tầng, trên đè dưới:** `NguoiDung.Quyen` (quyền riêng 1 người) → `VaiTro/{vai trò}.Quyen` (mẫu cả vai trò) → `MAC_DINH`. Mảng rỗng `[]` = không quyền gì; `null`/không có = rơi xuống tầng dưới. Tài khoản Inactive: không quyền. Admin luôn đủ quyền.
- **Mặc định = đúng quyền trước 07/12** → deploy không ai mất / thêm quyền: DieuPhoi donhang,khach,dieuphoi · Sales donhang,khach · KeToan kho,ketoan,nhantien,thuno,baocao · ThuKho kho,nhaphang,xuatkho,baocao · TaiXe/PhuXe: không (việc trên đường đi theo chuyến được gán). `firestore.rules` có bản sao `macDinhQuyen` — test `quyenLogic.test.ts` đọc rules so với `MAC_DINH`, và mọi `coQuyen('x')` trong rules phải là mã có thật.
- **Hiệu lực ở MÁY CHỦ:** rules `coQuyen()` (đọc NguoiDung + VaiTro mỗi request), functions `batBuocQuyen()`. App chỉ ẩn / hiện tab, nút theo `useQuyen().co`. Tab Quản trị hiện cho người không phải Admin khi họ được giao một mục không mở được từ tab của mình (vd Thủ kho được "Ghi chi phí").
- **Chỉ Admin, không giao được:** Nhân viên, Phân quyền, Nhật ký thay đổi, Tài khoản nhận tiền, Số dư đầu kỳ sổ quỹ (ai có những quyền này tự nâng mình hoặc đổi nơi nhận tiền được). Sửa ngoài 7 ngày phiếu nhập: vẫn chỉ Admin.
- Mọi lần đổi quyền (vai trò / từng người) bắt buộc kèm Nhật ký thay đổi ("Thêm quyền" / "Bỏ quyền").
- **Biết trước:** quyền "Xem kho" đi kèm các việc kho chỉ do màn Phân quyền tự tick — rules không ép. App bản cũ còn trong cache có thể bị từ chối vài thao tác cho tới khi cập nhật. Console Firebase vượt qua mọi quyền.

## Tất toán vỏ (07/12/2026)
Khách **nghỉ hẳn** còn nợ vỏ. Màn Quản trị › Đối tác › Tất toán vỏ (= Kế toán › Tất toán vỏ). Quyền `tattoanvo` — mặc định CHỈ Admin. Logic `functions/src/tatToanVoLogic.ts`, function `tatToanVo` (1 transaction).
- Nhập số vỏ khách trả lại (≤ nợ) → kho vỏ rỗng +, nợ vỏ về 0. Phần còn lại = vỏ mất, người làm CHỌN lúc tất toán: **Đền** (nhập đơn giá/vỏ, cộng vào NoTien, thu như nợ thường) hoặc **Xoá nợ** (bắt buộc ghi lý do). App KHÔNG đặt sẵn giá đền — chưa có quy định chung.
- Tuỳ chọn ngưng khách (mặc định bật; ghi nhật ký). Khách còn cọc vỏ cũ: app chỉ cảnh báo, không hoàn cọc.
- Lưu `PhieuTatToanVo` (không sửa / xoá; đọc: ketoan, tattoanvo, kho). Báo cáo XNT vỏ: VoTra cộng vào dòng "Khách trả ở văn phòng".

## Đưa toàn bộ tồn về 0 (08/12/2026)
Vicky: *"Reset tồn kho về bằng 0 hết để bắt đầu sử dụng"* — chọn "chỉ tồn kho". Kho › Tồn kho › nút "Đưa toàn bộ tồn về 0…" (chỉ Admin). Function `datTonVe0`.
- Về 0: hàng đầy mọi sản phẩm (`TonKho.Day`), vỏ rỗng (`TonKho.VoRong`, cả tài liệu cũ), hàng + vỏ trên xe (`TrenXe`). Mỗi dòng đổi có `DieuChinhTon` + nhật ký (HanhDong `datlai`).
- KHÔNG đụng: công nợ khách / NCC, nợ vỏ NCC, đơn, chuyến, phiếu cũ, sổ quỹ.
- Từ chối khi còn chuyến DaXuatKho / DangGiao / VeKho (xoá hàng trên xe lúc đó làm lệch chốt chuyến).

## Vỏ chỉ tính khi hết nước + Quy nợ vỏ NCC ra tiền (08/12/2026)
Vicky: *"Nhập 100b có nước thì không tách tồn vỏ 100b. Vỏ chỉ tính khi đã bán hết nước."* Đã hỏi lại, Vicky chốt:
- **Cân vỏ** (báo cáo Tồn kho & vỏ): vỏ của công ty = vỏ RỖNG (kho + xe) + khách nợ (+ cọc cũ) − nợ vỏ NCC. Bình còn nước KHÔNG tính (chỉ hiện để xem). `canVo` trong `src/lib/baoCaoKho.ts`.
- Giao bình đầy, khách chưa trả vỏ → khách nợ 1 vỏ (giữ như cũ).
- Nhập NCC: vỏ trả mặc định = số bình nhập (đã có từ trước); thiếu → nợ vỏ NCC +, dư → âm.
- **Cuối tháng quy nợ vỏ NCC ra tiền**: Công nợ NCC › chọn NCC › "Quy nợ vỏ ra tiền". Giá mỗi vỏ NHẬP TAY mỗi lần. Quy HẾT nợ vỏ → về 0. Function `quyVoNCC` (quyền trancc), phiếu `QuyVoNCC` {SoVo, DonGia, TienVo có dấu} — không sửa / xoá. Logic `functions/src/quyVoNccLogic.ts`.
- Tiền vỏ vào **công nợ NCC** (thiếu vỏ: nợ +; dư vỏ: nợ −). Trả tiền thật qua Trả NCC → sổ quỹ. **Không vào lãi lỗ** — vỏ chỉ đếm số.
- CHƯA CÓ: NCC trả TIỀN MẶT lại (khi mình không còn nợ tiền NCC) — hiện chỉ thành nợ âm, chưa có phiếu thu vào sổ quỹ.
- **Đối chiếu số vỏ NCC** (08/12): lúc quy nhập "Số vỏ theo NCC" (thiếu / dư). TIỀN TÍNH THEO SỐ NCC (số trên hoá đơn); phiếu lưu cả `SoVo` (app), `SoVoNCC`, `Lech` = NCC − app; lệch thì cảnh báo trước khi quy và hiện ⚠ trong lịch sử. Nợ vỏ app vẫn về 0.
- **NCC trả lại tiền** (08/12): collection `ThuNCC` (cùng dạng TraNCC, quyền trancc, xoá kèm nhật ký `xoa-ThuNCC-<id>`). Sổ quỹ: THU loại "NCC trả lại tiền". Công nợ NCC: còn nợ += số NCC trả lại (bù phần âm). Màn Công nợ NCC › chọn NCC › "NCC trả lại mình".

## Giao diện kiểu phần mềm bán hàng: menu ngang + dashboard + danh sách hàng hóa (09/12/2026)
Vicky gửi 6 ảnh mẫu (web bán hàng có thanh xanh trên cùng) — *"chỉnh lại như vầy"*.
- **Menu ngang** `src/components/MenuNgang.tsx` thay thanh tab đáy + lưới Quản trị: Tổng quan | Hàng hóa | Mua hàng | Đơn hàng | Khách hàng | Nhân viên | Sổ quỹ | Báo cáo, mỗi nhóm thả xuống 1–2 cột (`NHOM_MENU`). Mục lọc theo quyền (`q`, `'admin'` = chỉ Admin); nhóm trống thì ẩn. Bên phải: nút **Bán hàng** (→ Đặt hàng, cần quyền donhang) + menu tài khoản (chữ to / in / đăng xuất). Điện thoại: menu là hàng thứ 2 cuộn ngang. **Tài xế không có menu** — vào thẳng Chuyến của tôi như cũ.
- **Tổng quan** (`TongQuan.tsx`): "Kết quả bán hàng hôm nay" (doanh thu + số hoá đơn, đã thu/ghi nợ, % so hôm qua CÙNG GIỜ, % so cùng kỳ tháng trước CÙNG GIỜ — `cungKyThangTruoc`, `truocGio`), Doanh thu thuần (7 ngày / tháng này / tháng trước; theo ngày / giờ / thứ — `theoGio`, `theoThu`), Top 10 hàng (số lượng | doanh thu), Top 10 khách, Hoạt động gần đây. Biểu đồ / top / hoạt động / so tháng trước CHỈ người có quyền **baocao** (nạp PhieuGiao từ đầu tháng trước → hôm qua). "Cần xử lý" + "Chuyến hôm nay" giữ nguyên.
- Mẫu có **"Trả hàng"** — app CHƯA có nghiệp vụ trả hàng, ô đó thay bằng "Đã thu (TM + CK) / ghi nợ".
- **Danh sách hàng hóa** (`HangHoa.tsx`, chỉ đọc): lọc trái (tồn: còn / hết / âm / sắp hết ≤ 7 ngày / đặt vượt tồn; đang / ngừng kinh doanh), dòng tổng. **Giá vốn = giá nhập GẦN NHẤT** (chưa phải bình quân — chưa có nghiệp vụ giá vốn), chỉ người quyền Kho thấy (PhieuNhap). Bán TB/ngày = 30 ngày trước hôm nay; Dự kiến hết = tồn ÷ bán TB. Logic `src/lib/hangHoa.ts`.
- Chưa làm (mẫu có, app chưa có nghiệp vụ): Xuất dùng nội bộ, Vận đơn / Đối tác giao hàng, Trả hàng, giá vốn thật. Hoá đơn vẫn lọc bằng chip (chưa chuyển sang cột lọc trái).

## Điện thoại giữ tab đáy + Đặt hàng dạng danh sách (09/12/2026)
- Vicky: *"Điện thoại giữ thanh tab đáy, máy tính dùng menu ngang"*. < 900px: ẩn menu ngang + nút Bán hàng; tab đáy = Tổng quan (tài xế: Chuyến) + 3 lối tắt đầu tiên người đó được dùng theo `UU_TIEN_TAB` (Đặt hàng, Điều phối, Tồn kho, Xuất kho, Sổ quỹ, Nhận tiền, Báo cáo, Khách hàng) + ô **Menu** mở bảng toàn bộ nhóm (`BangMenu`). ≥ 900px: không có tab đáy. Tài xế chỉ có quyền tài xế: không tab, không menu (như cũ).
- Vicky: *"có những đơn đã đặt hàng mà chưa giao nó ko hiển thị ra"*. NGUYÊN NHÂN: màn Đơn hàng chỉ đọc `NgayGiao == 1 ngày` (mặc định ngày mai) → đơn hôm nay / hôm trước chưa giao biến mất. Nay (`src/lib/dsDon.ts`): luôn nghe MỌI đơn Mới / Đã gán (mọi ngày) + đơn trong kỳ ngày giao. Mặc định "30 ngày gần đây" + mọi đơn chưa giao; đơn quá ngày giao mà chưa giao → nhãn đỏ "Quá hạn", xếp đầu, có cảnh báo số đơn quá hạn.
- Bố cục theo mẫu KiotViet: lọc trái (tìm khách/SĐT/địa chỉ, ngày giao, trạng thái nhiều lựa chọn, người tạo), bảng (ngày giao, thời gian tạo, khách, hàng, xe, khách cần trả, khách đã trả = TM + CK trên phiếu giao của đơn — đỏ khi lệch, trạng thái, người tạo) + dòng tổng; bấm dòng mở chi tiết (sửa / huỷ như cũ). Điện thoại: thẻ như cũ, lọc gom sau nút "Bộ lọc". Chưa có mã đơn (DHxxxx) — app chưa đánh số đơn.
- (09/12) Bảng Đặt hàng trên máy tính **bỏ cột tên hàng** (Vicky: không cần) — bấm dòng để xem chi tiết hàng. Thẻ điện thoại vẫn tóm tắt hàng. Dòng tổng canh phải đúng cột tiền.

## Đặt hàng kiểu KiotViet: mã đơn / mã KH, chọn cột, chi tiết đơn, thêm khách nhanh (09/12/2026)
Vicky gửi 4 ảnh KiotViet: *"Mục đặt hàng cần những view này"*.
- **Mã tự tăng** `src/lib/maSo.ts` (+ `maSoLogic.ts`, test `kiemTraMaSo`): đơn **DH000001**, khách **KH000001**. Bộ đếm `BoDem/{DonHang|KhachHang}.So`, tăng trong CÙNG transaction tạo đơn / khách. Rules `BoDem`: quyền donhang / khach, chỉ TĂNG, chỉ trường So. Mã KH gõ tay được (chép từ KiotViet), để trống thì tự cấp và bỏ qua mã đã có. Mất mạng → vẫn lưu, KHÔNG có mã ("—"). Đơn / khách cũ trước 09/12: không có mã (CHƯA đánh mã bù — đổi dữ liệu, chờ Vicky quyết).
- **Khách hàng** thêm trường theo mẫu: MaKH, KhuVuc, PhuongXa, Nhom, NgaySinh, GioiTinh, Email, Facebook (Danh mục + popup). Khu vực / phường là ô gõ tay (chưa có danh mục hành chính). **Sản phẩm** thêm MaHang (không bắt buộc).
- **Popup "Thêm khách hàng"** trong form đơn (nút "+ Khách mới", cần quyền khach) — lưu xong tự chọn khách.
- **Bảng Đặt hàng**: cột chọn được (☰ Cột, lưu localStorage `dpk.dathang.cot`): mã đặt hàng, ngày giao, thời gian tạo, ngày cập nhật, số ngày chờ, mã KH, khách, điện thoại, địa chỉ, khu vực, phường, xe, người tạo, ghi chú, tổng tiền hàng, giảm giá, cần trả, đã trả, trạng thái. Nút Xuất file (xlsx các cột đang hiện). Tìm theo mã đơn / mã KH.
- **Chi tiết đơn**: người nhận / ĐT / địa chỉ · mã đơn / mã KH / ngày giao / xe · người tạo / thời gian / sửa gần nhất / trạng thái; ghi chú giao; bảng Mã hàng, Tên, SL đặt/giao (đỏ khi giao thiếu), Đơn giá (giá bán niêm yết hiện tại), Giảm giá (= niêm yết − giá đơn), Giá bán, Thành tiền; tổng. Nút: Huỷ, **Sao chép** (đơn mới cùng khách + hàng, ngày mai), Xuất file, Sửa, **In** (cửa sổ phiếu đặt hàng riêng).
- KHÔNG làm (mẫu có): Mã vận đơn, trọng lượng, kích thước, dịch vụ, phí ĐTGH, thu hộ (dành cho hãng vận chuyển — DPK giao bằng xe nhà); "Xử lý đơn hàng" / "Kết thúc" (DPK: đơn xong khi tài xế ghi phiếu giao; gán xe ở Điều phối / chọn xe trong form).
- Lưu ý: "Đơn giá / Giảm giá" lấy giá niêm yết HIỆN TẠI của sản phẩm — đổi giá bán sau khi lên đơn thì cột giảm giá của đơn cũ đổi theo.

## Hoá đơn kiểu KiotViet (10/12/2026)
- Màn Hoá đơn: lọc bên trái (thời gian — mặc định Tháng này, trạng thái hoá đơn có đếm, thanh toán, xe, người giao, người lên đơn, khu vực), bảng có dòng tổng dưới tiêu đề, chọn cột, xuất Excel.
- Mã hoá đơn = mã đơn đặt đổi DH→HD (HD000123). Đơn cũ không mã → HĐ-xxxxxx.
- Cột "Còn cần thu" = khách cần trả − đã trả LÚC GIAO. Thu nợ về sau ghi theo khách, không trừ vào từng hoá đơn.
- Đơn giao trễ (ngày hẹn ngoài kỳ) được đọc thêm theo id để có mã đơn, người lên đơn.
- Hàm thuần: maHoaDon, trangThaiHD, khopThanhToan (src/lib/hoaDon.ts, test kiemTraHoaDon).

## Đặt hàng: chọn dữ liệu hiển thị + thêm lọc (10/12/2026)
- Nút "☷ Cột hiển thị (n)" hiện cả trên điện thoại; có Chọn tất cả / Về mặc định / Xong. Thẻ điện thoại hiện đúng các cột đã chọn.
- Thêm cột tuỳ chọn: Hàng đặt, Tổng số lượng (không bật sẵn — Vicky đã bỏ cột hàng khỏi mặc định).
- Lọc thêm: Thanh toán (chưa trả / trả thiếu / đã trả đủ — khopTra trong dsDon.ts), Khu vực, Xe giao (kể cả "Chưa gán xe"), nút Bỏ lọc.

## Đặt hàng: kênh bán, người nhận đặt, phương thức thanh toán (10/12/2026)
- Trường mới trên DonHang (tuỳ chọn): KenhBan (≤40 ký tự), NguoiNhanDat (≤80, mặc định người nhập), ThanhToanDuKien (TienMat|ChuyenKhoan|GhiNo|null). Rules donHopLe kiểm kiểu.
- Kênh bán: gõ tự do có gợi ý (mặc định Điện thoại, Zalo, Facebook, Khách đến cửa hàng, Tài xế nhận + kênh đã dùng) → gõ mới = tạo mới, không cần danh mục.
- Người nhận đặt: gõ tự do có gợi ý tên đã dùng (Sales không đọc được NguoiDung, không nới rules).
- Lọc / cột "Thanh toán": đơn đã giao lấy THỰC TẾ từ phiếu giao; chưa giao lấy dự kiến (ghi "Dự kiến: …"). Tài xế thấy "💳 Khách hẹn trả".
- Lọc cũ "Thanh toán" (đã trả đủ/thiếu) đổi tên thành "Tiền đã trả".

## Kênh bán bắt buộc chọn từ danh sách (10/12/2026, Vicky chốt)
- Danh mục `KenhBan` (Đơn hàng → Kênh bán, chỉ Admin sửa). 5 kênh có sẵn id cố định: dienthoai, zalo, facebook, cuahang, taixe — Admin mở màn lần đầu thì tự tạo bản ghi để đổi tên / ngưng được.
- Đơn MỚI phải có KenhBanId hợp lệ (kênh có sẵn hoặc có trong KenhBan) + KenhBan (tên lúc lên đơn). Rules `kenhHopLe` ở create; đơn cũ huỷ / sửa không bị rules chặn, app bắt chọn kênh khi sửa.
- Danh sách id có sẵn nằm ở 2 chỗ (src/lib/dsDon.ts KENH_MAC_DINH và firestore.rules) — kiemTraDsDon so khớp.
- Lọc / cột theo id; tên hiện theo danh mục hiện tại (đổi tên thì đơn cũ đổi theo).

## Đặt hàng: chọn nhiều + huỷ hàng loạt (10/12/2026)
- Ô chọn đầu mỗi dòng (máy tính) / đầu thẻ (điện thoại), ô "chọn tất cả" chỉ chọn đơn huỷ được đang hiện. Thanh "Đã chọn N đơn · Huỷ N đơn · Bỏ chọn".
- Chỉ đơn "Chờ gán xe" (Moi) huỷ được — đúng rules cũ, không nới. Đơn đã gán xe: ô chọn khoá, gợi ý bỏ khỏi chuyến ở Điều phối trước.
- Hộp huỷ dùng chung cho 1 đơn và nhiều đơn: lý do bắt buộc, có lý do chọn nhanh. Mỗi đơn ghi riêng kèm nhật ký; đơn lỗi được báo, đơn khác vẫn huỷ.

## Admin huỷ đơn đã gán xe bị kẹt (10/12/2026, Vicky cho phép)
- Rules `huyDonKet`: chỉ Admin; đơn DaGan, CHƯA có PhieuGiao (id = id đơn); chuyến đã VeKho/HoanThanh/Huy HOẶC ngày chuyến đã qua (sau 24h giờ VN); chỉ đổi TrangThai/LyDoHuy/SuaLuc/SuaBoi/NhatKyId; có nhật ký.
- App: đơn DaGan quá ngày giao, chưa phiếu → Admin tick chọn được; hộp huỷ cảnh báo hỏi tài xế trước.
- Chốt chuyến (functions) bỏ qua đơn đã huỷ khi kiểm "thiếu phiếu" → chuyến kẹt chốt được; hàng của đơn huỷ còn trên xe, đếm về kho.
- Màn tài xế: đơn huỷ hiện "✖ Đơn đã huỷ — không giao", không có nút Giao, không tính vào số đơn chưa giao.
- Đã thử rules: Admin huỷ đơn chuyến hôm qua chưa phiếu → được; có phiếu / chuyến hôm nay / Sales → bị chặn.

## Chuyến của tôi: hiện mọi chuyến chưa xong (10/12/2026)
- Trước: chỉ đọc chuyến `Ngay == ngày chọn` và đơn `NgayGiao == ngày chọn` → chuyến/đơn ngày cũ hoặc ngày mai không thấy nếu không chọn đúng ngày.
- Nay: chuyến TrangThai in (LapKeHoach, DaXuatKho, DangGiao, VeKho) của tôi luôn hiện (cũ nhất trước) + chuyến đã xong của ngày chọn. Đơn mỗi chuyến đọc theo `ChuyenId` (hàm chuyenCuaToi trong dieuPhoi.ts, test kiemTraDieuPhoi).
- Cảnh báo chuyến ngày cũ chưa xong; ngày chuyến hiện đỏ.
- App: tiêu đề mục menu chỉ hiện khi người dùng có quyền mục đó; đổi tài khoản → về màn mặc định (lỗi tài xế thấy tiêu đề "Danh sách nhân viên" của Admin).

## Đặt hàng — bố cục gọn, nút Huỷ đơn bật chế độ chọn (10/12/2026)
- Bỏ cột lọc bên trái. Thanh trên cùng: ô tìm, Ngày giao, "Bộ lọc (n)" (popover; trên điện thoại là bảng trượt từ dưới), Huỷ đơn, Xuất file, Cột, + Đặt hàng. Hàng chip trạng thái có số đếm + chip đỏ "⚠ Quá hạn N".
- Ô tick chỉ hiện sau khi bấm "Huỷ đơn". Trong chế độ huỷ: bấm dòng = chọn/bỏ chọn, đơn không huỷ được bị mờ; thanh "Huỷ N đơn / Thoát". Huỷ xong tự thoát chế độ.
- Bấm dòng (ngoài chế độ huỷ) mở chi tiết ở ngăn bên phải (toàn màn hình trên điện thoại) thay vì mở rộng ngay trong bảng.
- Bảng cuộn trong khung, tiêu đề dính; dòng tổng chuyển thành dòng tóm tắt phía trên bảng. "Hàng cần cho đơn chưa giao" thu gọn mặc định.
- Thẻ điện thoại còn 2 dòng: tên + tiền / mã·ngày·xe + trạng thái.

## Đặt hàng — trả bộ lọc về cột trái kiểu KiotViet, bản gọn (10/12/2026)
- Theo yêu cầu: cột lọc trái giữ như KiotViet, chỉ tối ưu. Cột trái 232px, dính khi cuộn và tự cuộn riêng; 3 nhóm thu gọn được (Ngày giao / Trạng thái có số đếm + "Chỉ đơn quá hạn" / Lọc thêm); chữ nhỏ, dòng thấp.
- Bên phải: một thanh (tìm, Huỷ đơn, Xuất file, Cột, + Đặt hàng) + bảng. Giữ: nút Huỷ đơn bật ô chọn, ngăn chi tiết bên phải, bảng cuộn trong khung.
- Điện thoại: cột trái mở thành bảng trượt qua nút "Bộ lọc", nút cuối "Xem N đơn".

## Form đơn — nút "+" thêm khách ngay trong ô tìm (10/12/2026)
- Popup Thêm khách đã có từ 09/12 (nút "+ Khách mới" cạnh ô). Đổi theo mẫu KiotViet: nút "+" nằm trong ô tìm khách; danh sách gợi ý luôn có dòng cuối "+ Thêm khách mới “…”".
- Điền sẵn: gõ số (≥6 ký tự số) → điền vào Số điện thoại; gõ chữ → điền vào Tên. Lưu xong tự chọn khách cho đơn.
- Chỉ hiện với người có quyền Khách hàng (rules KhachHang: coQuyen('khach')) — không đổi quyền.
- Hoá đơn không có màn tạo riêng (sinh từ đơn khi giao) nên chỉ cần sửa form đơn.

## Khách hàng — tab "Thông tin xuất hoá đơn" (10/12/2026)
- Form khách (popup trong form đơn + màn Khách hàng) chia 2 tab: Thông tin chung / Thông tin xuất hoá đơn (FormBanGhi hỗ trợ `tabs` + `Truong.tab`; lỗi ở tab ẩn tự nhảy sang tab đó).
- Trường mới trên KhachHang: LoaiNguoiMua (CaNhan/CongTy), TenXuatHD, MaSoThue, DiaChiXuatHD, EmailNhanHD, CCCD (chỉ cá nhân), NganHang, SoTaiKhoan. Không đổi rules (KhachHang không giới hạn khoá).
- lib/xuatHD.ts (+ scripts/kiemTraXuatHD.ts): MST 10 số / 10-3 chi nhánh / 12 số CCCD, chuẩn hoá bỏ khoảng trắng-dấu chấm; CCCD 12 số; STK 6–20 số; Công ty bắt buộc tên + MST + địa chỉ.
- Hiện: danh sách khách thêm "MST …"; chi tiết Hoá đơn thêm dòng "Xuất HĐ" (tên · MST · địa chỉ · email · CCCD) lấy từ khách hiện tại.
- App chưa phát hành HĐĐT: thông tin này để kế toán lập hoá đơn bên phần mềm HĐĐT.

## Hoá đơn — chọn cột hiển thị theo nhóm (10/12/2026)
- Nút "☷ Cột hiển thị (n)" đã có từ trước nhưng chỉ trên máy tính và là một lưới 32 ô. Nay: hiện cả trên điện thoại (chọn cột nào thì thẻ hiện thêm dòng đó), nằm góc phải tiêu đề bảng.
- Hộp chọn chia nhóm: Hoá đơn / Khách hàng / Giao hàng / Đơn đặt / Tiền / Vỏ / Xuất hoá đơn, mỗi nhóm có "cả nhóm / bỏ nhóm" (`DinhNghiaCot.nhom`, `nhomCot()` trong lib/cotBang.ts — dùng chung cho Báo cáo kho).
- Cột mới: Kênh bán, Người nhận đặt, Thanh toán dự kiến (từ đơn); Nhóm khách; Tên xuất HĐ, Mã số thuế, Địa chỉ xuất HĐ, Email nhận HĐ (từ khách). Xuất Excel theo đúng cột đang chọn.

## Khách hàng — màn chi tiết khách kiểu KiotViet (10/12/2026)
- Bấm khách trong Danh sách khách hàng → mở chi tiết (ai có quyền xem màn đều xem được; người có quyền Khách hàng thấy nút "✎ Chỉnh sửa" → form 2 tab + Ngưng dùng). `DanhMuc` có prop `chiTiet(x, sua)`; screens/ChiTietKhach.tsx.
- Tab: Thông tin (5 ô số: nợ hiện tại, nợ vỏ, tổng bán, số lần giao, mua gần nhất + thông tin + xuất HĐ) / Lịch sử đặt hàng (DonHang theo KhachHangId) / Lịch sử bán hàng (PhieuGiao) / Thanh toán (trả khi giao + phiếu thu nợ) / Công nợ.
- Công nợ: lib/soNoKhach.ts (+ test). Sổ đi từ nợ đầu kỳ (CongNoKhach.DauKy) + ghi nợ hoá đơn của chuyến ĐÃ CHỐT + CK "không thấy" − phiếu thu đã ghi sổ, dư nợ luỹ kế. Khoản của chuyến chưa chốt hiện riêng "chờ chốt". Dư cuối ≠ CongNoKhach.NoTien → cảnh báo chênh (tất toán vỏ, sửa đầu kỳ… app không đọc được ở màn này).
- Truy vấn chỉ where KhachHangId == (không orderBy) → không cần index mới; sắp xếp trên máy.

## Hoá đơn — bố cục gọn như Đặt hàng (10/12/2026)
- Dùng lại khung `dh2`: cột lọc trái 232px dính + tự cuộn, 3 nhóm thu gọn được (Thời gian = 1 ô chọn thay 6 nút radio / Trạng thái hoá đơn có đếm / Lọc thêm: thanh toán, xe, người giao, người lên đơn, khu vực). Điện thoại: bảng trượt qua nút "Bộ lọc", nút "Xem N hoá đơn".
- Thanh trên: tìm + Xuất Excel + Chi tiết hàng + Cột hiển thị. Dòng tóm tắt (số HĐ, kỳ, tiền hàng, đã trả, còn cần thu) trên bảng; bảng cuộn trong khung, tiêu đề + dòng tổng dính.
- Bấm hoá đơn → chi tiết ở ngăn phải (Esc / bấm nền để đóng) thay vì mở rộng trong bảng. Thẻ điện thoại 2 dòng.
- Bảng "Khách báo đơn ghi sai" thu gọn mặc định (hiện số lần báo sai).

## Bỏ bước "kho xuất kho" + "tài xế nhận hàng" (10/12/2026)

Vấn đề: tài xế không thấy nút Giao vì chuyến phải qua hai bước LapKeHoach → (kho xuất) DaXuatKho → (tài xế nhận) DangGiao. Vicky quyết định bỏ cả hai bước.

- **`batDauGiao` (functions)**: tài xế/phụ xe của chuyến (hoặc Admin/DieuPhoi) bấm Giao / Đơn tại chỗ / Thu nợ lần đầu → máy chủ tự lập `PhieuXuat` = tổng theo đơn (`TuDong: true`, `TrangThai: 'DaNhan'`), trừ TonKho (**cho âm**, ghi `CanhBaoTon`), cộng TrenXe, chuyến → DangGiao. Chuyến đã xuất tay (ChoNhan) → nhận luôn. Vẫn giữ luật một xe một chuyến mở. Lần bấm đầu **cần mạng**.
- **`ketThucChuyen`**: phiếu `TuDong` + có số đếm → `chinh = đếm − phải có` coi là phần lên xe thực khác số tự tính: cộng vào dòng phiếu xuất (`apChinhXuat`, lưu `ChinhKhiChot`), trừ TonKho, chênh lệch hao hụt = 0 (`DoiSoatChuyen.ChinhXuatTuDong`). Hệ quả: chuyến tự động **không còn đo hao hụt theo tài xế**.
- App: ChuyenCuaToi hiện Giao/Đơn tại chỗ/Thu nợ ngay cả khi "Chưa bắt đầu"; bỏ nút "Đã nhận đủ hàng". FormGiao `tuDo`: đơn tại chỗ chọn mọi sản phẩm, không chặn theo "còn trên xe". Tổng quan bỏ việc "chuyến chưa xuất kho". Màn Xuất kho ghi chú là không bắt buộc; xuất tay vẫn dùng được.
- Thử emulator: chuyến LapKeHoach → Giao → bán tại chỗ 2 thùng ngoài đơn → về kho → kho đếm thêm 2 bình: tồn 110/28, phiếu 12 bình + 2 thùng, chênh lệch 0. tx2 gọi chuyến của tx1 → bị chặn.

## Thanh toán theo từng hoá đơn + phiếu thu/chi (10/12/2026)

Yêu cầu (ảnh KiotViet "Nợ cần thu từ khách"): lịch sử khách thanh toán theo từng hoá đơn, phiếu thu/chi rõ ràng. Màn chi tiết khách đổi tab: Thông tin / Lịch sử đặt hàng / Lịch sử bán hàng / **Nợ cần thu** / **Thanh toán theo hoá đơn** / **Phiếu thu/chi**.

- **Nợ cần thu** (thay tab Công nợ): kiểu KiotViet — mỗi hoá đơn một dòng "Bán hàng" (+tổng) và một dòng "Thanh toán khi giao" (TTHD…, −đã trả), phiếu thu nợ PT-…, CK không thấy tiền; cột Giá trị + Dư nợ khách hàng, mới nhất trên; lọc Tất cả / Bán hàng / Thanh toán. Bấm mã → sang tab tương ứng, tô sáng dòng. `soNoKhach.suKienTuHoaDon` đổi từ "ghino" sang cặp `ban`/`tthd` (hiệu vẫn = phần ghi nợ máy chủ cộng khi chốt chuyến).
- **Thanh toán theo hoá đơn**: `lib/phanBoNo.ts` (test `scripts/kiemTraPhanBoNo.ts`). App KHÔNG lưu phiếu thu trả cho hoá đơn nào → TÍNH RA: thu nợ trừ vào khoản cũ nhất trước (nợ đầu kỳ, rồi hoá đơn theo ngày) — quy tắc mặc định của KiotViet. Chỉ để xem, không đổi số nợ máy chủ. Mỗi hoá đơn: tổng, trả khi giao, trả sau (chip phiếu thu), còn nợ, tình trạng (Đã trả đủ / Trả một phần / Chưa trả). Phiếu trả quá → "khách trả trước".
- **Phiếu thu/chi**: một dòng mỗi phiếu (thu khi giao, thu nợ, chi hoàn cọc PC-…), tiền mặt / CK (trạng thái CK), trừ vào hoá đơn nào, người lập, nút **🖨 In** → phiếu thu/chi A5 (số tiền bằng chữ `so.soThanhChu`, chỗ ký người lập / người nộp / thủ quỹ).
- Mã phiếu thu nợ vẫn là PT-+6 ký tự id (chưa có số tăng dần: tài xế lập phiếu khi mất sóng).
- Thử emulator: khách k2 đầu kỳ 3.000.000, 3 hoá đơn, 2 phiếu thu → nợ sổ 290.000 + chờ chốt 200.000 = còn nợ theo hoá đơn 490.000 (khớp). 1440px và 390px.

## Ẩn đơn đã huỷ trên app tài xế (10/12/2026)

- ChuyenCuaToi: đơn `Huy` chưa có phiếu giao không còn hiện trong "Thứ tự giao"; tiêu đề ghi nhỏ "· N đơn đã huỷ, không giao" để tài xế biết vì sao số khách giảm. Chuyến hết đơn mà đang giao → "Chuyến không còn đơn nào cần giao. Bấm Xong giao, về kho" (vẫn phải về kho để kho chốt, vì hàng có thể đã lên xe).
- Chuyến CHƯA bắt đầu (LapKeHoach/DaXuatKho) mà mọi đơn đã huỷ → ẩn hẳn, không đếm vào "chuyến chưa xong" / "chuyến ngày cũ" (truy vấn DonHang `ChuyenId in` ≤ 30 chuyến).

## Thu nợ: chọn hoá đơn để thu (10/12/2026)

Yêu cầu (ảnh form "Thanh toán" KiotViet): khi thu tiền khách phải thấy rõ hoá đơn nào chưa trả và chọn thu theo từng đơn.

- **Form thu nợ** (`ThuNo.tsx`, dùng cho văn phòng + tài xế): khung "Phân bổ vào hoá đơn" liệt kê hoá đơn còn nợ (gồm nợ đầu kỳ), cũ trước: mã, ngày, giá trị, đã thu, còn cần thu, ô **Tiền thu** + nút **Đủ**. Gõ tổng tiền → tự điền cũ trước (`tuPhanBo`); sửa dòng → giữ theo tay ("Tự điền (cũ trước)" để quay lại). Chưa gõ tổng mà chọn dòng → tiền mặt tự = tổng các dòng. "Tiền chưa phân bổ" > 0 được phép (trừ cũ nhất khi xem), < 0 chặn. Nút **Lưu & In** in phiếu thu ngay.
- **Dữ liệu**: `PhieuThu.PhanBo = [{HoaDonId ('' = nợ đầu kỳ), Ma, SoTien}]`. Văn phòng: `thuNoVanPhong` kiểm bằng `docPhanBo` (thuNoLogic, có test: tổng ≤ tiền thu, không trùng hoá đơn). Tài xế: rules chỉ cho PhanBo là list ≤ 100 (siết thêm, không nới). **Chỉ để xem** — NoTien máy chủ vẫn là tổng.
- `phanBoNo`: áp phần người thu chọn trước (không vượt còn nợ), phần còn lại cũ trước; đánh dấu `tu` → màn chi tiết khách ghi "(tự trừ)".
- `lib/noKhach.ts`: tách `useNoKhach` + `inPhieu` khỏi ChiTietKhach để form thu nợ dùng chung.
- Thử emulator: thu 600.000, chọn HD000777 đủ 500.000 → PhanBo lưu đúng, nợ 3.450.000 → 2.850.000, chi tiết khách HD000777 "Đã trả đủ", 100.000 tự trừ nợ đầu kỳ. In phiếu đúng. 1280px + 390px.

## Tự huỷ chuyến khi mọi đơn đã huỷ (10/12/2026)

- Callable `tuHuyChuyen({ChuyenIds})`: chuyến `LapKeHoach`, có đơn, MỌI đơn `Huy`, chưa có phiếu giao (`chuyenNenTuHuy`, xuatLogic, có test) → `TrangThai: 'Huy'`, `LyDoHuy: 'Tự huỷ: mọi đơn của chuyến đã huỷ'`, ghi nhật ký. Điều kiện thuần dữ liệu nên nhân viên nào gọi cũng được (tài khoản phải đang hoạt động).
- Đặt hàng: `huyNhieu` gọi sau khi huỷ xong; lỗi thì bỏ qua (không chặn huỷ đơn). Tin báo "Đã tự huỷ N chuyến không còn đơn nào."
- KHÔNG tự huỷ: chuyến đã xuất kho / đang giao / về kho (hàng đã rời kho → tài xế "Xong giao, về kho", kho chốt); chuyến rỗng do điều phối bỏ đơn (điều phối có thể gán đơn khác). Chuyến cũ đã kẹt từ trước không tự đổi — chỉ áp dụng từ lần huỷ đơn kế tiếp.

## 10/12/2026 — Bỏ kênh bán, bỏ "người nhận đặt", làm lại form tạo đơn
- **Bỏ Kênh bán**: không còn ở form, danh sách đơn (cột + bộ lọc), cột Hoá đơn, menu "Kênh bán" và route `kenhban`. Rules `DonHang` create bỏ `kenhHopLe` (chỉ bỏ trường bắt buộc, không nới quyền). Dữ liệu kênh của đơn cũ vẫn giữ trong DB (`donHopLe` vẫn chấp nhận) nhưng không hiển thị nữa.
- **Bỏ "Người nhận đặt"**: người tạo lấy từ tài khoản đăng nhập (`TenNguoiTao`), hiện trong khung tổng.
- **Form tạo đơn mới (2 cột ≥960px, 1 cột trên điện thoại)**:
  - Trái: khách + dòng "Đang nợ Xđ · N vỏ"; "Đơn gần nhất … [↻ Lặp lại đơn này]" (chép hàng + đơn giá đơn không huỷ gần nhất); ô tìm sản phẩm ở đầu khối hàng, mỗi dòng hiện thành tiền.
  - Phải (dính khi cuộn): chip ngày giao Hôm nay/Ngày mai/Ngày kia + ô ngày; xe giao; chip thanh toán dự kiến; ghi chú; tổng (số mặt hàng, tổng SL, khách cần trả, người tạo); nút Tạo đơn / "Tạo & lên đơn khác" / Huỷ.
  - Điện thoại: thanh tổng + nút Tạo đơn dính đáy màn hình.
  - Ctrl/⌘+Enter để lưu. "Tạo & lên đơn khác" mở form trống mới kèm thông báo đơn vừa tạo.

## 10/12/2026 — Đưa nợ vỏ NCC về 0 / đặt nợ vỏ đầu kỳ
- `datTonVe0` thêm tuỳ chọn `NoVoNCC: true` (ô tick trong hộp "Đưa toàn bộ tồn về 0", mặc định bật): gộp mọi tài liệu `NoVoNCC` theo NCC, ghi `{ncc}__VO.SoVo = 0`, xoá tài liệu cũ, ghi nhật ký `NoVoNCC` "Đưa nợ vỏ NCC về 0" kèm lý do. Nợ tiền NCC không đổi.
- Callable mới `datNoVoNCC {NCCId, SoVo (nguyên, âm = NCC nợ mình), LyDo}` — chỉ Admin (quyền `trancc` + vai trò Admin). Ghi đè số nợ vỏ của 1 NCC + nhật ký. UI: Công nợ NCC → bấm NCC → nút "Nợ vỏ: …".
- Dùng: bắt đầu dùng thật → đưa về 0 → nhập số vỏ thật theo biên bản đối chiếu với NCC.

## 11/12/2026 — Đưa tồn về 0: đóng luôn chuyến thử còn treo
- Vicky bấm "Đưa về 0" bị chặn vì còn chuyến 60K-726.61 (25/11, dữ liệu thử) đang chạy.
- `datTonVe0` thêm `DongChuyen: true`: các chuyến DaXuatKho/DangGiao/VeKho → `HoanThanh`, đánh dấu `DongKhiVe0: true`, `DongLyDo`; KHÔNG đối soát (không DoiSoatChuyen, không tiền phải nộp); đơn trên chuyến giữ nguyên; nhật ký "Đóng chuyến khi đưa tồn về 0".
- UI: ô tick "Đóng luôn các chuyến đang chạy" chỉ hiện sau khi máy chủ báo còn chuyến chạy.

## 11/12/2026 — Menu điện thoại kiểu KiotViet
- `BangMenu` (tab "Menu" trên điện thoại) làm lại: phủ toàn màn (trên thanh tiêu đề, chừa thanh tab đáy), nền xám, mỗi nhóm một thẻ trắng, mục xếp lưới 2 cột với ô biểu tượng màu theo nhóm (7 màu), bỏ dòng mô tả.
- Ô "Tìm chức năng…" (không dấu cũng tìm được) + nút ✕; kết quả hiện kèm mô tả.
- `MucMenu.icon` cho từng mục; icon mới `soat`, `banhlai`, `khachbc`. Mục trùng màn (cùng man + con) chỉ hiện một lần trên điện thoại.
- Menu ngang máy tính không đổi.

## 12/12/2026 — Rà soát UX/UI toàn bộ màn
- Rà tự động 28 màn (admin) ở 390px và 1440px + màn tài xế: không tràn ngang, không lỗi JS. Sửa:
  - **Khung trang máy tính**: `.man` lồng `.man` (Kế toán → Sổ quỹ, Nợ NCC, Tất toán vỏ) bị co theo nội dung (Nợ NCC rộng 360px) → giãn hết cột. Màn hẹp canh trái cùng mép tiêu đề, rộng 960px (trước canh giữa 720px, lệch tiêu đề).
  - Nút chính đứng riêng (`.man > button`: + Thêm…, + Nhập hàng, + Tạo chuyến) trên máy tính rộng theo chữ, canh trái.
  - **Hàng hóa điện thoại**: bộ lọc thu sau nút "Bộ lọc" (có • khi đang lọc).
  - 7 đoạn hướng dẫn dài → `<details class="hd-gon">` "ⓘ …" bấm mới mở (Nợ NCC, Nợ khách, Nhật ký, Phân quyền, Kiểm quỹ, Tất toán vỏ, Xuất kho). Gợi ý "Bấm vào một khách để thu nợ" vẫn hiện.
  - Bảng `.bang-ton`: cột số không xuống dòng (tên khách hết vỡ 6 dòng); dòng bấm được tô màu nhấn. (Trừ `sq-bang`.)
  - Sổ quỹ: "Tổng chi" hết hiện "−0đ".
  - Số điện thoại bấm gọi: vùng chạm cao hơn.

## 12/12/2026 — Điều phối 2 cột
- Máy tính (≥900px): trái = "Đơn chờ gán xe" (dính khi cuộn, danh sách tự cuộn trong khung), phải = "Chuyến trong ngày (N)" + nút "+ Tạo chuyến"; ≥1280px các chuyến xếp 2 cột. Nút Hôm nay / Ngày mai gọn.
- Chuyến còn gán được (LapKeHoach) lên đầu, giữ thứ tự cũ trong nhóm.
- Thanh "Đã chọn N đơn — bấm Gán … · Bỏ chọn"; trên điện thoại dính trên thanh tab khi cuộn xuống các chuyến.
- Nút "Gán … vào chuyến này" ẩn khi không còn đơn chờ.
- Điện thoại vẫn một cột như cũ.

## 12/12/2026 — Tồn kho trên điện thoại: bộ lọc dạng ô chọn
- <1024px: 2 dải chip "Tình trạng" và "Mặt hàng" → 2 ô chọn thả xuống cạnh nhau (Tình trạng có số đếm), chung thẻ với ô tìm (`.tk-loc-gon`); có dòng cảnh báo đỏ khi có hàng tồn âm / đơn chờ vượt tồn. Máy tính (≥1024px) giữ thanh lọc trái.
- <640px: 3 ô số (Trong kho, Trên xe, Vỏ rỗng) xếp 1 hàng 3 cột, chữ gọn; nút Xuất Excel nhỏ; gợi ý rút ngắn "bấm dòng (hoặc ô Vỏ rỗng) để điều chỉnh tồn".
- Kết quả: bảng hàng hiện ngay trong màn đầu (trước phải cuộn qua 2 dải chip + 3 ô số lớn).

## 14/12/2026 — Nháp đơn + thêm sản phẩm ngay trong form đơn
- Vicky: đang lên đơn, thiếu mã hàng, sang mục Hàng hoá là mất hết đơn đang nhập.
- `lib/nhapDon.ts`: form đơn MỚI (không sửa / không chép) tự lưu nháp vào localStorage theo uid mỗi lần đổi (khách, ngày, hàng, SL, giá, ghi chú, PTTT, xe). Mở "+ Đặt hàng" lại → khôi phục, có thanh vàng "↺ Đang tiếp tục đơn nhập dở … · Bỏ nháp, làm mới". Ngày giao nháp đã qua → về ngày mai.
- Danh sách Đặt hàng: thanh "📝 Đơn đang nhập dở: <khách> · N mặt hàng [Tiếp tục]".
- Nút "Lưu tạm" (và ✕) = đóng form, giữ nháp. "Huỷ" = bỏ nháp (hỏi xác nhận nếu có nội dung). Tạo đơn xong xoá nháp.
- Nháp chỉ nằm trên máy đó (không đồng bộ điện thoại ↔ máy tính).
- `ThemSpNhanh`: người có quyền `sanpham` thêm sản phẩm mới ngay trong ô tìm hàng ("+ Thêm sản phẩm mới “…”" hoặc link dưới ô tìm) → popup FormBanGhi(SAN_PHAM) → lưu xong tự thêm vào đơn.
- Không làm "mở cửa sổ mới": app không có đường dẫn riêng từng mục; nháp tự lưu giải quyết đúng vấn đề mất dữ liệu.

## 14/12/2026 — Tách quyền sửa / huỷ đơn, sửa / ngưng khách
- Vicky: trong phân quyền, đơn hàng và khách hàng phải tách riêng quyền sửa, quyền huỷ/xoá.
- Mã quyền mới (`quyenLogic.ts` NHOM_QUYEN): `donhang` = Lên đơn (tạo, sao chép) · `suadon` = Sửa đơn · `huydon` = Huỷ đơn · `khach` = Thêm khách · `suakhach` = Sửa khách · `ngungkhach` = Ngưng / dùng lại khách (khách không xoá được, chỉ ngưng).
- Mặc định Điều phối + Sales có đủ 6 → không ai đổi quyền khi deploy.
- Tương thích ngược: mảng quyền đã lưu TRƯỚC ngày tách (NguoiDung.Quyen / VaiTro.Quyen, không có dấu `tachquyen`) mà có `donhang` thì hiểu là có cả `suadon`, `huydon`; có `khach` thì có cả `suakhach`, `ngungkhach` (`moRongCu`, firestore.rules `coTrong`). Lưu lại ở màn Phân quyền → `chuanQuyen` thêm dấu `tachquyen`, từ đó tick sao hiểu vậy.
- firestore.rules: DonHang Moi→Moi cần `suadon`, Moi→Huy cần `huydon` (Admin huỷ đơn kẹt xe giữ nguyên). KhachHang: create `khach`; update = `suakhach` (không đổi TrangThai) hoặc `ngungkhach` (chỉ đổi TrangThai).
- App: nút Sửa đơn / Huỷ đơn / Huỷ nhiều / + Đặt hàng / Sao chép theo từng quyền; menu Đặt hàng mở khi có một trong 3 quyền đơn, Danh sách khách khi có một trong 3 quyền khách; DanhMuc có `duocSuaGhi`, `duocNgung`.
- Đã thử trên emulator: 5 bộ quyền × 5 thao tác ghi đều đúng luật; giao diện đúng với các tổ hợp.

## 14/12/2026 — Chuông "đơn bị huỷ" cho Admin
- Vicky: huỷ đơn thì báo Admin. App chưa có push (cần cấu hình FCM trên Google Cloud) → làm chuông trong app: `src/components/ChuongHuy.tsx`, chỉ Admin thấy, cạnh nút Bán hàng.
- Đếm đơn `TrangThai == 'Huy'` do NGƯỜI KHÁC huỷ (`SuaBoi != uid`) trong 7 ngày, `SuaLuc` sau mốc đã xem. Bấm chuông → danh sách (mã, khách, tiền, ai huỷ, lúc nào, ngày giao, lý do), đơn mới tô đỏ; "Đánh dấu đã xem" ghi `DaXem/{uid}.HuyDon = serverTimestamp` (đồng bộ mọi máy của Admin đó).
- Rules: `DaXem/{uid}` chỉ Admin đọc/ghi doc của chính mình, chỉ trường `HuyDon = request.time`.
- Chưa có: báo khi app đang đóng (push / Zalo).

## 15/12/2026 — Giao hàng: một ô "Khách thanh toán"
- Vicky: giao diện thu tiền quá nhiều nút (Tiền mặt / Chuyển khoản / Ghi nợ / Chia). Không nhập = khách nợ; nhập thì chọn chuyển khoản hoặc tiền mặt.
- Màn giao: "Phải thu N đ" + ô **Khách thanh toán** (nút "Đủ" điền nhanh đúng số phải thu). Để trống → ghi nợ hết. Có số → hiện 2 nút **Tiền mặt** (mặc định) / **Chuyển khoản**; phần còn thiếu tự ghi nợ, hiện dòng đỏ "Khách nợ: X đ". Nhập lớn hơn số phải thu → chặn. Phải thu 0đ → không hiện ô.
- Bỏ "Chia" (không còn trả một phần tiền mặt + một phần CK trong cùng phiếu). TT vẫn {TienMat, ChuyenKhoan, GhiNo} như cũ → máy chủ, rules, báo cáo không đổi.
- Đã thử trên emulator: để trống → GhiNo 375k; trả 100k CK → CK 100k (QR + chờ xác nhận) + nợ 115k; "Đủ" → tiền mặt 50k.
## 14/12/2026 — Cọc vỏ quay lại, luật như Mia Water
- Vicky: "thu vỏ và trả cọc làm giống app Mia water. Thu vỏ ít hơn thì tính cọc là bình thường, nhưng trả vỏ thì app không trừ tiền mà cấn trừ vỏ khách nợ (thực tế khách không nợ)". Khách đã đóng cọc từ trước khi có app; trả vỏ về thì app trừ vào "nợ vỏ" (thành nợ âm) thay vì hoàn tiền cọc. ĐỔI quyết định 07/12 "không cọc".
- Giá cọc: Vicky chốt **50.000đ/vỏ** (15/12/2026) = `GIA_COC_MAC_DINH` khi chưa có `CaiDat/Vo`. Admin đổi ở Kế toán → "Tài khoản CK & cọc vỏ" (menu Tài khoản nhận tiền); **đặt 0 = tắt cọc** (thiếu ghi nợ, dư trừ nợ như cũ).
- `giaoLogic.chiaVo(giao, thu, đangNợ, tickNợ, giáCọc)` (= Mia `soVoTinhCoc`):
  - thiếu vỏ: mặc định THU CỌC; tài xế tick "Khách nợ vỏ — không thu cọc" thì ghi nợ.
  - dư vỏ: XOÁ NỢ VỎ trước (tối đa số đang nợ trên sổ, âm coi như 0), phần còn lại HOÀN CỌC → trừ vào tiền phải thu. Ô tick không tác dụng.
- Phiếu giao: dòng VO thêm `TraNoVo`, `HoanCocVo`; `TienCoc` MANG DẤU (− = hoàn). Phiếu cũ không có hai trường → dư trừ hết vào nợ như trước (`congNoTuPhieu`).
- Hoàn cọc > tiền hàng → "Trả lại khách N đ": trả tiền mặt (`TT.TienMat` âm, trừ vào tiền tài xế phải nộp) hoặc "Trừ vào nợ tiền" (`TT.GhiNo` âm). Rules `ttGiaoHopLe`: số âm CHỈ khi `PhaiThu < 0`, không CK, toàn bộ một cách.
- Chốt chuyến: `CongNoKhach.CocVo/TienCoc` cộng có dấu. TienCoc âm = đã hoàn cọc khách đóng trước khi có app (Công nợ: cột "Cọc vỏ đang giữ", số âm tô đỏ).
- "Đang nợ" tài xế thấy = sổ `CongNoKhach` (chưa tính phiếu khác trong chuyến đang chạy).
- Đã thử trên emulator (giá 50k): khách nợ 2 trả dư 5 → xoá 2 + hoàn 150k (thu 225k); thiếu 3 → cọc 150k (thu 365k); tại chỗ mua 1 trả 9 → trả lại khách 375k tiền mặt; tick nợ → nợ 2 vỏ. Tiền mặt phải nộp 265k; công nợ sau chốt đúng từng khách.
- CHƯA: vỏ trả ở văn phòng / phiếu thu nợ của tài xế vẫn chỉ trừ nợ vỏ (chặn thu quá nợ); khách đang có NỢ VỎ ÂM từ trước (do cấn trừ sai) chưa được chuyển thành cọc — cần Vicky duyệt.

## Khách hàng kiểu KiotViet (15/12/2026)
Vicky gửi ảnh màn Khách hàng KiotViet. Màn "Danh sách khách hàng" thành bảng (`src/screens/BangKhach.tsx`, nối qua prop `bang` của DanhMuc — thêm / sửa / ngưng và quyền khach/suakhach/ngungkhach giữ nguyên):
- Cột mặc định: Mã KH, Tên, Điện thoại, Ghi chú, Nợ hiện tại, Số ngày nợ, Tổng bán; dòng tổng; chọn cột (khoá `cot:khachhang`), xuất Excel. Bấm dòng mở ChiTietKhach ngay dưới dòng.
- Lọc trái: trạng thái, nhóm, khu vực, loại (Cá nhân/Công ty theo LoaiNguoiMua), giới tính, sinh nhật (hôm nay/7/30 ngày tới), người tạo (chỉ Admin/Điều phối đọc được NguoiDung), ngày tạo, thời gian tính tổng bán, tổng bán từ–tới, giao dịch cuối, nợ hiện tại từ–tới, số ngày nợ từ–tới. Điện thoại: thẻ + nút "Bộ lọc".
- Nợ hiện tại = CongNoKhach.NoTien; vai trò không đọc được CongNoKhach → ẩn các cột/lọc nợ.
- Số ngày nợ (`src/lib/dsKhach.ts`, test `scripts/kiemTraDsKhach.ts`): trả nợ cũ trước → đi lùi từ hoá đơn ghi nợ mới nhất (bỏ chuyến chưa chốt, tính cả CK "không thấy") tới khi đủ NoTien; ngày hoá đơn đó = nợ từ ngày. Không đủ (nợ đầu kỳ) → "trước …".
- Tổng bán / số lần / giao dịch cuối: cộng PhieuGiao trong khoảng chọn (mặc định 3 tháng, có "Toàn thời gian"). Đọc dài = tốn lượt đọc Firestore; nếu cần tổng bán trọn đời thường xuyên, nên cộng dồn vào CongNoKhach lúc chốt chuyến.

## Giao diện máy tính kiểu KiotViet (15/12/2026)
Vicky: "layout web giống KiotViet". Khối cuối `src/index.css` (chỉ `data-giaodien="admin"`, màn ≥ 900px — điện thoại & tài xế không đổi): chữ gốc 14px, thanh xanh #0070f4 cao 50px, nội dung tràn ngang (bỏ khung 1440px), nền #eef0f4, thẻ trắng góc 6px, nút/ô 34px, nút viền trắng chữ đậm, cột lọc trái mỗi nhóm một thẻ, bảng tiêu đề xanh nhạt không viết hoa, dòng xen kẽ, dòng mở chi tiết viền xanh.
Báo cáo › Khách hàng (`BaoCaoKhach.tsx`) chuyển sang bố cục lọc trái + BangCot (chọn cột, Excel, dòng tổng, tìm mã/tên/SĐT) — Vicky nhầm màn này với danh sách khách.

## Đổi tên mục báo cáo khách (15/12/2026)
Vicky đồng ý: mục Báo cáo › "Khách hàng" và Khách hàng › "Báo cáo khách" (cùng màn baocao/khach) đổi tên thành "Khách lâu không mua / đang nợ" — tránh nhầm với Danh sách khách hàng. Tên mục không lưu ở đâu (không localStorage/URL) nên không ảnh hưởng lối tắt.

## Bỏ 2 ô tick ở form Giao (15/12/2026)
Vicky: bỏ "Không giao được (khách vắng, từ chối…)" và "Khách báo đơn bị ghi sai".
- Không giao được: không còn ô tick — đơn đặt mà mọi dòng giao = 0 thì tự là KhongGiao (hỏi lý do, nút "Lưu: không giao được"). Bỏ hẳn sẽ làm tài xế không đóng được đơn khách vắng.
- Khách báo sai: bỏ khỏi form (KhachBaoSai luôn false). Phiếu cũ vẫn hiện cảnh báo / thống kê ở Hoá đơn.

## Bỏ nút "+ Đơn tại chỗ" của tài xế (15/12/2026)
Vicky: tài xế không bán tại chỗ. Màn Chuyến của tôi bỏ nút "+ Đơn tại chỗ" và tiêu đề "Đơn tại chỗ (0)"; chỉ còn "+ Thu nợ". Phiếu tại chỗ cũ (nếu có) vẫn liệt kê. Logic tại chỗ (GiaoHang taiCho, rules, giaoLogic) giữ nguyên — chỉ ẩn lối vào.

## Rà giao diện laptop kiểu KiotViet (15/12/2026)
Vicky: "rà lại layout, ux/ui các trang nếu dùng laptop thì lấy layout như KiotViet". Chụp 30 trang ở 1366×768, sửa:
- Bỏ khung `.man` 960px trên laptop (bộ admin) → mọi trang trải ngang. Form nhập (`.form-dm`, `form.the`, nhãn trực tiếp trong thẻ) giữ ≤ 560–860px; nút trong thẻ không kéo hết ngang; `.hang-nut` nút gọn.
- DanhMuc thêm prop `bangKV` (Sản phẩm & giá, Nhà cung cấp, Xe): lọc trái (trạng thái), tìm, "+ Thêm", bảng chọn cột (khoá `cot:dm:<bộ sưu tập>`) + Excel, bấm dòng mở form sửa/ngưng ngay dưới dòng. Điện thoại vẫn danh sách thẻ + nút "Bộ lọc".
- Nhân viên: lọc trái (vai trò, hiện tài khoản ngưng), tìm tên/SĐT/đăng nhập, "+ Nhân viên" mở form.
Chưa làm (đợt sau): Sổ quỹ / Chi phí / Nhập hàng / Xuất huỷ / Công nợ chuyển sang lọc trái + bảng; Điều phối, Xuất kho giữ dạng thẻ chuyến.

## 15/12/2026 — Nhập hàng chọn theo thương hiệu + cụm Kế toán kiểu KiotViet
- Sản phẩm có trường mới **Thương hiệu** (`ThuongHieu`, không bắt buộc, chuẩn hoá Title Case). Trống → app đoán theo tên (`src/lib/thuongHieu.ts`: khớp nguyên từ với thương hiệu đã khai ở sản phẩm khác + danh sách gợi ý Lavie/Viva/Aquafina/Biwase/Dasani/Vĩnh Hảo/Satori/Ion Life; không khớp → "Khác"). Test: `scripts/kiemTraThuongHieu.ts`.
- Form Nhập hàng (Kho.tsx FormNhap): hàng chip thương hiệu (số SP; dấu • = đã nhập số ở thương hiệu đó). "Tất cả" → nhóm theo thương hiệu có tiêu đề. Chọn một thương hiệu → chỉ hiện SP của nó, **dòng đã nhập số ở thương hiệu khác vẫn hiện (mờ)** để không lưu sót/nhầm.
- `src/components/KhungLoc.tsx`: khung lọc trái + thanh trên (dùng chung). Áp cho Sổ quỹ (Thời gian/Quỹ/Loại chứng từ), Chi phí (Thời gian/Nhóm), Công nợ khách (Loại nợ + tìm + Excel mới), Công nợ NCC (Tình trạng + tìm). Logic tính không đổi.
- Không đổi rules, không chuyển dữ liệu.

## 15/12/2026 — Hoá đơn: ô "Mã đặt hàng" mở chi tiết đơn; dòng vỏ dưới sản phẩm
- Chi tiết hoá đơn (HoaDon.tsx ChiTiet) có dòng **Mã đặt hàng** (link, như KiotViet). Bấm → ngăn chi tiết đơn đặt (ChiTietDonDat) chồng lên: trạng thái, khách/SĐT, người lên đơn, kênh bán, xe, thanh toán dự kiến, bảng hàng đặt, tổng, lịch sử sửa. Nút "‹ HDxxxx" / Esc quay về hoá đơn. Bán tại chỗ: "— bán tại chỗ".
- Dòng "Vỏ: thu…, cọc…" chuyển lên ngay dưới bảng sản phẩm (.hd-vo).

## 15/12/2026 — Ghi chú hoá đơn
- Chi tiết hoá đơn có khối **Ghi chú**: người có quyền `baocao` (xem Hoá đơn) thêm ghi chú; hiện theo thứ tự thời gian kèm tên + giờ. Chỉ thêm, không sửa/xoá (giữ dấu vết).
- Lưu ở `PhieuGiao/{id}/GhiChu/{auto}`: NoiDung (1–500 ký tự), TaoBoi = uid, TenNguoiTao, Luc = request.time; phiếu giao phải tồn tại. Rules mới chỉ cho collection con này; PhieuGiao vẫn khoá update/delete.
- Đã thử emulator: tài xế bị chặn; kế toán/admin ghi được; giả uid, thêm trường lạ, phiếu không tồn tại, sửa → bị chặn.

## 15/12/2026 — Khách ký nhận + gửi / lưu ảnh hoá đơn
- Form Giao (GiaoHang.tsx): khung **Khách ký nhận** (components/KyTen.tsx, ký bằng ngón tay, PNG nền trắng). Mặc định không bắt buộc, nhưng không ký thì phải chọn lý do (lib/kyNhan.ts LY_DO_KHONG_KY). Khách có `BatBuocKy` (ô tick trong hồ sơ khách) → phải ký mới lưu được. Không giao được → không cần ký. Test: scripts/kiemTraKyNhan.ts.
- PhieuGiao thêm `KyNhan` (bool), `LyDoKhongKy`. Ảnh để riêng `ChuKy/{id phiếu}` {Anh, TaoBoi, Luc}, ghi CÙNG batch (chạy được khi mất sóng). Rules ChuKy: chỉ tạo, đúng 3 trường, PNG data URL ≤150 000 ký tự, người tạo = người tạo phiếu, phiếu có KyNhan=true; không sửa/xoá. Đã thử: tài xế khác / admin / ghi đè / phiếu không ký / sửa / xoá đều bị chặn.
- Ảnh hoá đơn (lib/anhHoaDon.ts, canvas): tên công ty, mã HĐ, khách, hàng, vỏ, tiền, chữ ký (hoặc lý do không ký). Nút **📤 Gửi / lưu hoá đơn** (components/NutAnhHoaDon.tsx): điện thoại → bảng chia sẻ (Zalo…), máy tính → tải PNG. Có ở danh sách đã giao của tài xế và chi tiết Hoá đơn (kèm hiện chữ ký).

## 15/12/2026 — Lên đơn được lùi ngày
- Form đặt hàng: thêm chip "Hôm qua"; ô ngày cho chọn ngày đã qua, tối đa 31 ngày (LUI_NGAY_TOI_DA trong lib/donHang.ts — chặn gõ nhầm năm). Đơn lùi ngày hiện cảnh báo vàng.
- Ngày hoá đơn = ngày của chuyến giao (rules PhieuGiao bắt Ngay == Chuyen.Ngay). Điều phối đã chọn được ngày bất kỳ → chọn ngày cũ, lập chuyến, gán đơn → hoá đơn ra đúng ngày cũ. Không sửa ngày của hoá đơn đã lưu (hoá đơn khoá).
- Rules không đổi (DonHang vốn không chặn ngày cũ).

## 15/12/2026 — Cần xử lý: chuyến về kho chưa chốt
- lib/tongQuan.ts `chuyenChuaChot(veKho, chuyenHomNay, homNay)`: chuyến VeKho của ngày trước = trễ; xe đó có chuyến hôm nay đang LapKeHoach = BỊ CHẶN (máy chủ batDauGiao không cho xe bắt đầu khi còn chuyến chưa chốt). Test trong kiemTraTongQuan.
- Tổng quan → Cần xử lý (Admin, Thủ kho, Điều phối): thẻ đỏ "xe BỊ CHẶN…" kèm biển số/chuyến/ngày; thẻ vàng "chuyến ngày trước về kho chưa chốt"; thẻ "xe đã về hôm nay, chờ đếm & chốt (chốt trong ngày)". Bấm → Xuất kho & chốt chuyến (Điều phối không có quyền kho → Điều phối).
- Luật chặn ở máy chủ giữ nguyên.

## Tăng giá khi giao theo quyền (17/12/2026)

Vicky tick "Sửa đơn" cho tài xế nhưng vẫn không sửa giá được: quyền đó chỉ để sửa đơn **chưa gán xe** (rules DonHang: Moi → Moi). Đơn của tài xế luôn đã gán xe, nên quyền đó không bao giờ có tác dụng cho tài xế.

- Quyền mới `doigia` "Tăng giá khi giao" (nhóm Bán hàng & điều phối). Không vai trò nào có sẵn; Admin tick trong Phân quyền. Bảng mặc định không đổi nên `macDinhQuyen` trong rules giữ nguyên.
- `giaoLogic.kiemTraPhieuGiao(..., duocTangGia)`: giá giao > giá đơn chỉ được khi có quyền; tăng hay giảm đều bắt buộc lý do. Lý do dùng chung field `LyDoGiamGia` (không đổi schema). Thêm `coTangGia`.
- Phiếu giao có thêm `CoTangGia`. Form Giao gắn nhãn "TĂNG GIÁ" hoặc "KHÔNG ĐƯỢC TĂNG GIÁ".
- Màn "Soát giảm giá" đổi tên thành "Soát đổi giá" và có mục Tăng giá riêng. Tổng quan đếm cả phiếu tăng giá. Hoá đơn ghi "Lý do đổi giá".
- Giới hạn: giống quy tắc giảm giá có từ trước, chặn giá chỉ nằm ở app (rules PhieuGiao không duyệt từng dòng giá). Phát hiện sai sót dựa vào việc soát mỗi tối.

## Hàng KM dùng chung tồn với sản phẩm gốc (17/12/2026)

Vicky: "Hàng Khuyến Mãi (Lavie Kiềm Vòi 18,5L)" thực tế là chính bình Lavie đó. Lập mã riêng thì phải nhập tồn KM riêng. Cần gộp chung tồn kho.

- `SanPham.TonTheo` = id sản phẩm gốc (form sản phẩm: "Dùng chung tồn với (hàng KM / quà tặng)"). Có thêm `TenTonTheo` để hiển thị. Chỉ một tầng: gốc không được tự trỏ tiếp, trỏ chuỗi / vòng thì bị bỏ qua.
- Logic chung nằm ở `functions/src/tonTheo.ts` (`lapBangTon`, `idTon`, `gopTheoTon`, `dongTheoTon`), test ở `tonTheo.test.ts`.
- Chứng từ bán (đơn, phiếu giao, hoá đơn) GIỮ mã KM để in đúng tên và giá 0. Mọi chỗ tính tồn quy về mã gốc:
  - Máy chủ: `xuatKho` / `batDauGiao` quy đơn về gốc (30 + 3 KM → phiếu xuất 33 bình gốc). `ketThucChuyen` quy phiếu giao, TrenXe cũ và số đếm về gốc. `nhapHang`, `datTonKho`, `xuatHuy` chặn mã KM; `suaPhieuNhap` chỉ cho giữ dòng KM có sẵn trong phiếu cũ.
  - App: lib/tonKho (`hangTrenXe` / `hangDonCho` nhận `bang`), "có thể bán" khi lên đơn (cảnh báo theo tổng các dòng cùng tồn), Xuất kho, Tồn kho, Hàng hoá, XNT, Chuyến của tôi, form Giao (kiểm "trên xe còn" theo tổng dòng cùng tồn).
- Tồn riêng cũ của mã KM KHÔNG tự chuyển. Màn Tồn kho có mục "Tồn riêng cũ của hàng tồn chung", với nút "Gộp vào …" (quyền datton) gọi `gopTonChung`. Hàm này chuyển hết số sang gốc trong một transaction, ghi DieuChinhTon cả hai dòng và nhật ký.
- Rules SanPham: `TonTheo` null hoặc chuỗi ≤100, không tự trỏ.

## Sửa / huỷ đơn và hoá đơn, tách quyền (17/12/2026)

Vicky: admin không sửa được hoá đơn hay đơn hàng. Nguyên nhân: đơn chỉ sửa/huỷ được khi còn `Moi` (chưa gán xe); hoá đơn (PhieuGiao) không có chức năng sửa (rules `update: false`). Admin có đủ quyền nhưng app không có đường đi.

- Phân quyền tách nhóm: "Đơn hàng" (donhang lên đơn, suadon, huydon), nhóm mới "Hoá đơn" (`suahd` Sửa hoá đơn, `huyhd` Huỷ hoá đơn), "Khách hàng & điều phối". MAC_DINH không đổi → chỉ Admin có suahd/huyhd sẵn; vai trò khác phải tick.
- Đơn đã gán xe mà chuyến còn `LapKeHoach` (chưa xuất kho): sửa / huỷ được (rules `suaDonDaGan`: giữ ChuyenId, XeGan, NgayGiao, TaoBoi; đổi ngày/xe ở Điều phối). Xuất kho đọc đơn trực tiếp nên số mới tự vào phiếu xuất.
- Hoá đơn — callable `suaHoaDon` / `huyHoaDon`, logic ở `functions/src/suaHoaDonLogic.ts` (+ test). Mọi lần sửa/huỷ ghi `PhieuGiaoSua` (Truoc/Sau/LyDo) + nhật ký; phiếu có `SoLanSua`, `DaSuaSauChot`.
  - Chuyến chưa chốt (DangGiao/VeKho): sửa tự do số, giá, vỏ thu, TM/CK/ghi nợ (CK đã xác nhận thì khoá). Kiểm bằng `kiemTraPhieuGiao` như lúc giao (tăng giá cần quyền doigia; giao thiếu / đổi giá cần lý do). Huỷ = xoá phiếu, đơn về DaGan để giao lại; CK đã xác nhận/không thấy thì trừ lại khỏi NoTien.
  - Chuyến đã chốt: chỉ sửa số / giá dòng có sẵn. TM, CK đã thu giữ nguyên, chênh lệch → `CongNoKhach.NoTien`; đổi số bình có vỏ → nợ vỏ đổi theo. Giảm số có ô "hàng trả về kho" (cộng TonKho theo idTon). Huỷ = khách trả hàng: đảo công nợ tiền (−PhaiThu, có thể âm = khách trả dư), nợ vỏ, cọc; hàng về kho; đơn → Huy.
  - Khách lẻ (không KhachHangId): chặn mọi thay đổi làm phát sinh công nợ.
- Rules mới `PhieuGiaoSua`: đọc nếu baocao/suahd/huyhd; ghi chỉ máy chủ.
- Giới hạn: sửa sau chốt KHÔNG đổi quỹ tiền mặt tài xế đã nộp, không đổi số đếm chốt chuyến. Kho lệch nếu tick "trả về kho" mà hàng không thật sự về.

## Soát hoá đơn sửa sau chốt + ghi chú đơn hàng (17/12/2026)

- Tổng quan → Cần xử lý (người có quyền ketoan và đọc được PhieuGiaoSua): thẻ "hoá đơn sửa / huỷ SAU chốt hôm nay — soát công nợ", có tên người sửa. Bấm → Kế toán › Soát đổi giá.
- Kế toán › Soát đổi giá: thêm mục "Hoá đơn sửa / huỷ sau chốt" theo ngày đang chọn (lọc PhieuGiaoSua theo `Luc` trong ngày giờ VN, `DaChot == true`): khách, người sửa, phải thu trước → sau, chênh công nợ, có tick hàng về kho không, lý do. Tiêu đề cộng tổng công nợ bị giảm. Helper ở `lib/hoaDonSua.ts`.
- Ghi chú dùng chung `components/GhiChuThem.tsx` (chỉ thêm, không sửa / xoá):
  - Đơn hàng: subcollection mới `DonHang/{id}/GhiChu`, hiện trong chi tiết đơn, ghi được cả sau khi giao. Quyền ghi: donhang / suadon / huydon / dieuphoi / baocao / ketoan.
  - Hoá đơn: `PhieuGiao/{id}/GhiChu` có từ 15/12, nay quyền ghi mở thêm ketoan, suahd (trước chỉ baocao).
  - Hoá đơn và đơn cùng id → mỗi bên hiện thêm "Ghi chú bên đơn hàng / hoá đơn" (chỉ đọc).
  - Trường `GhiChu` cũ trong form đơn giữ nguyên (ghi chú lúc lên đơn, in trên phiếu).
- Rules: hàm `ghiChuHopLe()` dùng chung; hàm `coMotQuyen([..])` kiểm nhiều quyền bằng MỘT lần đọc dsQuyen — gọi `coQuyen` 6 lần liền vượt giới hạn 1000 biểu thức của rules (đã gặp trên emulator).

## Nút "Đã soát" cho hoá đơn sửa / huỷ sau chốt (17/12/2026)

- Máy chủ (`suaHoaDon` / `huyHoaDon`) ghi thêm `ChoSoat: true` vào PhieuGiaoSua khi chuyến đã chốt.
- Kế toán › Soát đổi giá: mục "CHƯA SOÁT" lấy mọi ngày (`ChoSoat == true`), cộng bản cũ trong ngày đang chọn chưa có trường soát. Mỗi dòng có ô ghi chú soát (không bắt buộc) và nút "✓ Đã soát". Ngày đang chọn hiện thêm danh sách đã soát (ai, lúc nào, ghi chú).
- Tổng quan: thẻ đếm theo CHƯA SOÁT (không còn theo ngày) → không về 0 khi qua ngày.
- Rules PhieuGiaoSua update: quyền ketoan; chỉ bản DaChot chưa soát; chỉ đổi ChoSoat/DaSoat/SoatBoi/TenNguoiSoat/SoatLuc/GhiChuSoat; soát một lần; KHÔNG tự soát lần sửa của chính mình (trừ Admin).

## Bỏ chặn "chuyến trước chưa chốt thì xe không chạy chuyến sau" (17/12/2026)

Vicky: thủ kho chưa xác nhận (chuyến "Về kho, chờ đối soát") thì tài xế không xử lý được đơn chuyến kế tiếp — bỏ chặn này.

- Không xoá được luật một cách đơn giản: hàng trên xe (TrenXe) tính THEO XE. Hai chuyến cùng mở thì không tách được hàng của chuyến nào.
- Cách làm: `batDauGiao` / `xuatKho` gặp chuyến khác của xe đang `VeKho` → `docChuyenHang` chốt phần HÀNG của chuyến đó ngay: trên xe − đã giao + vỏ thu (phiếu giao + phiếu thu chưa ghi sổ) thành hàng đầu chuyến mới (TrenXe ghi đè bằng mergeFields, PhieuXuat.DauChuyen). Chuyến cũ được đánh dấu `HangDaChuyen`, `ChuyenSau`, `SoChuyenSau`, `HangKhiChuyen`. Thiếu phiếu giao trên máy chủ → vẫn chặn (máy tài xế chưa gửi). Chuyến cũ còn DangGiao / DaXuatKho → vẫn chặn (`chuyenConMo`).
- `ketThucChuyen` chuyến `HangDaChuyen`: không đếm, chỉ ghi công nợ khách + tiền mặt phải nộp (hàm chung `ghiCongNoChuyen`). Số đếm gửi lên (nếu có) = hàng / vỏ ĐÃ DỠ về kho: + TonKho / kho vỏ, − TrenXe; chỉ khi xe còn chuyến đang chạy, không vượt số trên xe. DoiSoatChuyen có `HangChuyenSang`, `DoVeKho`, ChenhLech rỗng — lệch hàng dồn vào lần đếm kế tiếp của xe.
- Hoá đơn của chuyến đã chuyển hàng mà chưa chốt: `suaHoaDon` chỉ cho đổi giá / tiền (không đổi số, vỏ thu); `huyHoaDon` chặn — chốt chuyến rồi sửa / huỷ theo đường sau chốt.
- App: form chốt riêng (`FormChotDaChuyen`) với tuỳ chọn "đã dỡ xuống kho"; nhãn "Về kho · hàng đã sang C…"; `hangTrenXe` bỏ phiếu của chuyến đã chuyển hàng (đã trừ trong TrenXe); Tổng quan bỏ thẻ "xe BỊ CHẶN", thẻ chuyến trễ ghi "tiền & công nợ chưa vào sổ".
- Thử emulator: TrenXe 30/3, vỏ 4; chuyến 1 giao 10, thu 6 vỏ → chuyến 2 bắt đầu, nhận 20/3 + 5 mới, vỏ 10; sửa số / huỷ HĐ chuyến 1 bị chặn; chốt chuyến 1 dỡ 5 bình + 3 vỏ → kho +5, xe 20, vỏ 7, công nợ + tiền đúng; chốt chuyến 2 đếm 20/3/7 → khớp, tồn 140.

## Bỏ "Lặp lại đơn", thêm sửa ngày tạo đơn (17/12/2026)

- Form đơn: bỏ khung "Đơn gần nhất … ↻ Lặp lại đơn này" (và truy vấn đơn cũ của khách). Nút "Sao chép" ở chi tiết đơn giữ nguyên.
- Trường mới `DonHang.NgayTao` (YYYY-MM-DD): ô "Ngày tạo đơn" trong form (mặc định hôm nay; tối đa hôm nay, lùi tối đa LUI_NGAY_TOI_DA ngày), sửa được khi sửa đơn. Không được sau ngày giao (app + rules `donNoiDung`).
- `TaoLuc` (giờ nhập thật) KHÔNG đổi — giữ dấu vết. Hiện "Thời gian tạo" = NgayTao, kèm "(nhập lúc …)" nếu khác ngày nhập. Đơn cũ không có NgayTao: dùng ngày của TaoLuc. "Số ngày chờ" tính theo ngày tạo này.

## 17/12/2026 — Sửa đơn hàng khi chuyến đang giao

- Trước đây "Sửa đơn" chỉ hiện với đơn Mới hoặc đơn đã gán vào chuyến còn Lập kế hoạch. Đơn của chuyến đã xuất kho / đang giao (vd DH000030) không sửa được.
- Nay: đơn **Đã gán** thuộc chuyến **DaXuatKho / DangGiao** mà **chưa có phiếu giao** sửa được (quyền `suadon`), giữ nguyên chuyến, xe, ngày giao. Tài xế thấy số mới khi máy có mạng; số lên xe thực vẫn chỉnh theo số kho đếm lúc chốt chuyến. Form sửa hiện cảnh báo.
- Huỷ đơn qua đường này vẫn chỉ khi chuyến còn Lập kế hoạch (chuyến đang chạy: Admin dùng đường huỷ đơn kẹt như cũ). Đơn đã giao → dùng Sửa hoá đơn.
- Điện thoại: nút "Sửa đơn" nằm đầu, rộng hết hàng trong chi tiết đơn (trước bị đẩy khỏi màn hình).
- Luật `DonHang` update sắp lại: kiểm trạng thái (rẻ) trước khi kiểm quyền (đọc hồ sơ) để không vượt 1000 biểu thức; `suaDonDaGan` tách `suaDonDaGanChuyen` để chỉ `get` chuyến một lần.

## 17/12/2026 — Nhập hàng kiểu KiotViet (chọn mặt hàng)

- Form nhập hàng không còn liệt kê hết sản phẩm. Ô "Tìm hàng hoá theo mã hoặc tên" (không dấu cũng được, Enter = thêm dòng đầu) + chip thương hiệu để duyệt; bấm để thêm vào bảng. Bảng chỉ có mặt hàng đã chọn: STT, Mã hàng, Tên, ĐVT, Số lượng, Đơn giá, Vỏ trả NCC, Thành tiền, ✕ bỏ.
- Bảng trống: gợi ý "Hay nhập từ NCC này" (mặt hàng có trong phiếu 30 ngày gần đây của NCC đang chọn).
- Cột phải (máy tính): NCC, ngày nhập, tổng tiền hàng, trả NCC (Admin), cần trả NCC, ghi chú, Huỷ / Hoàn thành. Điện thoại: xếp dưới bảng, mỗi dòng hàng thành thẻ.
- Sửa phiếu: mở sẵn các dòng của phiếu cũ. Logic lưu (nhapHang / suaPhieuNhap), bước "Kiểm lại trước khi lưu" giữ nguyên. Chưa làm: nhập từ Excel, giảm giá phiếu, lưu tạm.

## 17/12/2026 — Ghi chú giao hàng thay ô "Không ký được — lý do"

- Form giao của tài xế: bỏ ô chọn "Không ký được — lý do"; thêm ô **Ghi chú giao hàng** (tuỳ chọn, ≤ 300 ký tự, cả khi không giao được) → `PhieuGiao.GhiChuGiao`.
- Không ký nay hợp lệ không cần lý do (`kiemTraKy` bỏ `lyDo`); khách có cờ BatBuocKy vẫn phải ký. Hoá đơn cũ có `LyDoKhongKy` vẫn hiện như trước; mới thì "Khách không ký."
- Ghi chú tài xế hiện đầu khối "Ghi chú" ở chi tiết hoá đơn và chi tiết đơn hàng (🚚 · Ghi lúc giao · tên · giờ).
- Rules PhieuGiao create: `GhiChuGiao` null hoặc chuỗi ≤ 300.

## 17/12/2026 — Màn Phân quyền kiểu KiotViet

- Vì sao tài xế "tích Sửa đơn rồi vẫn không sửa giá được": sửa giá lúc GIAO không thuộc "Sửa đơn". Giảm giá khi giao thì ai giao cũng được; TĂNG giá cần mã `doigia` ("Tăng giá khi giao"), trước nằm lẫn trong nhóm "Khách hàng & điều phối".
- Màn Phân quyền dựng lại: mục lớn (Đơn hàng, Khách hàng, Kho hàng, Mua hàng, Sổ quỹ & kế toán, Thiết lập, Phân tích & báo cáo) → nhóm (tick cả nhóm, thu gọn được) → cột Xem / Tạo / Chỉnh sửa / Huỷ-Ngưng / Khác; mục lục bên phải có đếm x/y quyền. Dòng "✓" xám = việc ai cũng làm / đi theo chuyến, không tick được.
- Chỉ đổi CÁCH HIỂN THỊ: mã quyền, rules, máy chủ giữ nguyên. Bố cục ở `BO_CUC_QUYEN` (functions/src/quyenLogic.ts); test kiểm mỗi mã đúng một ô.
- Thông báo lỗi khi tài xế tăng giá không có quyền chỉ rõ chỗ cấp: Đơn hàng → Giao hàng → "Tăng giá khi giao".

## 17/12/2026 — Đơn giao hộ (đại lý đặt, giao tới khách của đại lý)

- Form đơn: sau khi chọn khách có ô "🚚 Giao hộ tới khách của …" → Người nhận *, SĐT, Địa chỉ giao *. Lưu `DonHang.GiaoHo {Ten, SoDienThoai, DiaChi}`; `DiaChi` / `SoDienThoai` của đơn = của điểm giao (tài xế, điều phối thấy đúng nơi). `KhachHangId` / `TenKhach` vẫn là đại lý → công nợ tiền + vỏ tính cho đại lý (không đổi logic chốt chuyến).
- Nhiều điểm = nhiều đơn: lưu đơn 1 → Sao chép → đổi người nhận / địa chỉ.
- Tài xế: tên hiện là người nhận + dòng cam "Giao hộ cho đại lý X — tiền, vỏ ghi cho đại lý". PhieuGiao chép `GiaoHo`. Chi tiết đơn, hoá đơn, điều phối hiện "Giao hộ tới".
- Rules `donNoiDung`: GiaoHo null hoặc map {Ten 1–80, DiaChi 1–200, SoDienThoai}.
- Chưa làm: ảnh / bản in hoá đơn vẫn in tên đại lý + giá (khách cuối có thể thấy giá sỉ của đại lý).

## 17/12/2026 — Giao hộ: MỘT đơn tổng nhiều điểm (thay bản "mỗi điểm một đơn")

- Vicky chốt: đại lý đặt, nhờ giao vài điểm cho khách của đại lý → làm **một đơn tổng** đứng tên đại lý. Tiền, vỏ thu ở các điểm ghi chung vào phiếu giao → cả đơn vào công nợ đại lý. Khách cuối nợ thì tài xế ghi phiếu tay cho khách ký (ngoài app); tiền thu nộp tiền mặt như thường.
- `DonHang.DiemGiao[]` {Ten, SoDienThoai, DiaChi, Hang} (≤ 10). Địa chỉ / SĐT của đơn giữ của đại lý. Số lượng trong bảng hàng = TỔNG cả đơn; "Hàng" mỗi điểm chỉ là ghi chú.
- Hiện ở: form đơn (tick "Giao hộ nhiều điểm", + Thêm điểm), chi tiết đơn, điều phối, danh sách chuyến của tài xế, form giao (nhắc nhập TỔNG), hoá đơn. PhieuGiao chép DiemGiao.
- `GiaoHo` (bản một điểm vài phút trước) chỉ còn đọc qua `diemGiaoCua()`; lưu lại đơn thì chuyển sang DiemGiao. Rules: DiemGiao null hoặc list ≤ 10.

## 17/12/2026 — Phân quyền: mục Hàng hoá → Thiết lập giá

- Vicky: gom quyền về giá vào "Thiết lập giá". Mục mới **Hàng hoá**: nhóm "Danh sách hàng hoá" (`sanpham` — thêm, sửa cả giá, ngưng) + nhóm **Thiết lập giá**: `suagia` (MỚI — chỉ sửa giá bán), `doigia` (Tăng giá khi giao, vẫn ô riêng — Vicky chọn), "Bảng giá theo nhóm khách — sắp có" (⏳, chưa có tính năng; Vicky chọn làm sau).
- Rules SanPham: thêm nhánh update chỉ đổi GiaBan (+SuaLuc/SuaBoi/NhatKyId) với `coQuyen('suagia')`. Người chỉ có suagia: màn "Thiết lập giá & sản phẩm" hiện, không có nút thêm / ngưng, form chỉ có ô giá (`DanhMuc chiSuaTruong`).
- Không ai được cấp sẵn `suagia` (MAC_DINH không đổi) — sanpham vẫn bao gồm sửa giá.

## 17/12/2026 — Hoá đơn: PDF + gửi Zalo trên máy tính

- Nút "📤 Gửi / lưu hoá đơn ▾" thành menu. Điện thoại (có bảng chia sẻ, pointer coarse): Chia sẻ ảnh / Chia sẻ PDF. Máy tính (share của Windows không có Zalo): **Chép ảnh** (dán Zalo PC bằng Ctrl+V), luôn có **Tải ảnh (PNG)** và **Tải PDF**.
- PDF tự ghép (`pdfTuCanvas` trong src/lib/anhHoaDon.ts): một trang rộng 105mm, ảnh JPEG nhúng — không thêm thư viện.
- Tên file không dấu ("HD-D1 Tap hoa ….pdf") — Chromium đổi tên có dấu thành "download".
- Chép ảnh truyền Promise vào ClipboardItem để không mất lượt bấm khi đang vẽ.

## Ghi chú trên màn tài xế + ảnh/PDF hoá đơn (17/12/2026)
- Form giao (GiaoHang): hiện ghi chú đơn (📝 GhiChuKhach · GhiChu) ngay dưới địa chỉ; ô "📝 Ghi chú giao hàng" chuyển lên đầu form (trước bảng hàng) — trước nằm cuối, tài xế không thấy.
- Chuyến của tôi: dòng đã giao hiện PhieuGiao.GhiChuGiao (🚚, nền vàng `.ghi-chu-don`).
- Ảnh/PDF hoá đơn (anhHoaDon.veCanvasHoaDon): thêm dòng "Giao hộ n: …" (DiemGiao) và "Ghi chú: …" (GhiChuGiao), tự xuống dòng. Ghi chú NỘI BỘ của đơn (GhiChu) KHÔNG in lên hoá đơn gửi khách.
- Không đổi rules. Tài xế chưa sửa được ghi chú sau khi đã lưu phiếu.

## Thông tin công ty trên hoá đơn (17/12/2026)
- `src/lib/congTy.ts` (CONG_TY, DONG_CONG_TY): tên công ty, ĐC, Kho, ĐT — sửa một chỗ.
- Ảnh/PDF hoá đơn: 4 dòng công ty ngay dưới thanh xanh, chữ 14px (nhỏ hơn phần còn lại 16–20px).
- Cũng in ở phiếu đặt hàng (DonHang inDon) và phiếu thu/chi (noKhach inPhieu), chữ nhỏ.

## Chi tiết hoá đơn: dòng hàng ghi "SL đvt × giá" (18/12/2026)
- HoaDon.tsx: "Số 10 · Giá 49.000 bình" → "10 bình × 49.000". Giao lệch: "Đặt 12 → giao 10 bình × …"; giá lệch: "× 49.000 (giá đơn 50.000)" (vẫn tô o-lech).

## Nhập khách hàng từ Excel (19/12/2026)
- Khách hàng → nút "⬆ Nhập Excel" (người có quyền `khach`). Đọc .xlsx ngay trên máy (`src/lib/docExcel.ts`, fflate + regex, không thư viện mới).
- `src/lib/nhapKhach.ts`: tìm dòng tiêu đề có chữ "Tên", đoán cột Tên/SĐT/Địa chỉ/Nhóm/Khu vực/Mã KH (chọn lại được); bỏ dòng trống / dòng "Tổng"; SĐT dạng số thêm lại số 0.
- Trùng (so tên bỏ dấu, hoặc trùng Mã KH): "đã có trong app" và "trùng trong file" → KHÔNG nhập, không ghi đè. Nhập lại cùng file = 0 khách mới.
- Tạo từng khách qua `taoKhach` (tự cấp KH00000x như Thêm khách). Địa chỉ trống → mặc định "Chưa cập nhật" (rules bắt buộc DiaChi); Nhóm trống → "Đại lý".
- File "Đơn Hàng ĐPK Tháng 12", sheet "Danh sách đại lý": 190 dòng → 187 khách (3 tên lặp: Công trình Ánh Dương, Thanh Thư Giang Điền, Kim Anh Phú Sơn Phong Phú). File chỉ có tên — không SĐT/địa chỉ; giá riêng từng đại lý (lv19, vv) CHƯA nhập.
- Test: scripts/kiemTraNhapKhach.ts (FILE_KHACH=… để chạy thêm với file thật).

## Tên khách VIẾT HOA (19/12/2026)
- Truong.vietHoa (DanhMuc): ô hiện chữ hoa (text-transform) và lamSach lưu `vietHoa()` = gộp khoảng trắng + toLocaleUpperCase('vi-VN'). Bật cho KhachHang.Ten → áp cho Thêm khách, Sửa khách, popup thêm khách trong form đơn.
- Nhập Excel: tên cũng VIẾT HOA. Khách cũ đã lưu chữ thường KHÔNG tự đổi (chỉ đổi khi ai đó mở Sửa và Lưu).
- File gửi Vicky: Danh_sach_khach_hang_import.xlsx (sheet "Khách hàng": Tên khách / SĐT / Địa chỉ / Nhóm khách / Khu vực), 187 đại lý.

## Đổi tên khách cũ sang VIẾT HOA (19/12/2026)
- Màn Khách hàng: khi còn khách tên chưa viết hoa, hiện thanh "Có N khách hàng tên chưa viết hoa · [Viết hoa N tên]" cho người có quyền sửa khách (`suakhach`).
- Bấm → xác nhận → sửa từng khách bằng suaKemNhatKy (MoTa "Viết hoa tên khách hàng", lưu tên cũ) → hoàn tác được từ nhật ký. Không đổi rules.
- Đơn / hoá đơn cũ giữ tên khách đã chép lúc tạo (TenKhach) — KHÔNG đổi.

## Chi tiết chứng từ công nợ trong Chi tiết khách (19/12/2026)
- Bấm mã HĐ / TTHĐ / PT / PC ở các tab Nợ cần thu, Lịch sử bán hàng, Thanh toán theo hoá đơn, Phiếu thu/chi → hộp `HopChungTu` (ChiTietKhach.tsx) thay vì nhảy tab.
- Hoá đơn: ngày giờ, trạng thái, người giao/xe, dòng hàng "SL đvt × giá", vỏ, tiền hàng/cọc/cần trả, trả khi giao TM/CK, ghi nợ, các phiếu thu trừ sau (bấm mở phiếu), còn nợ + tình trạng, ghi chú giao, nút Gửi/lưu hoá đơn.
- Phiếu: ngày, loại, lý do, người lập, ghi chú, TM/CK (trạng thái CK), tổng, "Trừ vào" (bấm mở hoá đơn), In phiếu. Esc / bấm nền để đóng. Chỉ đọc.

## Sửa hoá đơn: thêm / bỏ sản phẩm (19/12/2026)
- suaHoaDonLogic.apDong(cu, moi, spMoi): thêm dòng mới nếu có trong danh mục (máy chủ đọc SanPham trong transaction: Ten, DonVi, CoVo, GiaBan; ngưng bán → từ chối). Dòng mới SoLuongDon 0, GiaDon = GiaBan (giá cao hơn vẫn cần quyền doigia — chỉ kiểm khi chưa chốt như cũ).
- Bỏ dòng = số 0. Dòng không có trên đơn (SoLuongDon 0) về 0 → xoá khỏi hoá đơn; dòng có trên đơn giữ lại với 0 (giao thiếu, chưa chốt phải ghi lý do).
- Đã chốt: tinhSuaSauChot tính Giam theo dòng CŨ (dòng bị bỏ = giảm hết) → "hàng khách trả lại" cộng kho; thêm sản phẩm KHÔNG trừ kho (giống tăng số lượng sau chốt trước đây); chênh tiền → công nợ, bình có vỏ đổi → nợ vỏ.
- Chưa chốt: chốt chuyến tính theo phiếu mới — thêm sản phẩm không có trên xe sẽ thành lệch khi đếm hàng về.
- UI FormSuaHD: ô "➕ Thêm sản phẩm" (tìm tên / mã hàng), nút ✕ / ↺ từng dòng. Không đổi rules.

## 19/12/2026 — Bỏ chốt chuyến cuối ngày + khoá số lượng của tài xế
- **Tự chốt chuyến**: tài xế bấm "🏁 Xong giao, về kho" → app chờ mọi phiếu giao lên máy chủ (`waitForPendingWrites`) rồi gọi callable `tuChotChuyen`. Máy chủ chốt như `ketThucChuyen` nhưng KHÔNG đếm: hàng còn lại để trên xe (DeLai), ghi công nợ, DoiSoatChuyen, NopTien. Mất mạng thì tự thử lại khi có mạng; lỗi thì có nút "Thử lại".
  - `functions/src/index.ts`: tách thân `ketThucChuyen` thành `chotChuyen(nguoi, data, khongDem)`; `tuChotChuyen` cho tổ xe của chuyến (hoặc người có quyền xuatkho) gọi; chuyến đã HoanThanh → `{DaChot:true}` (kể cả khi kho chốt tay cùng lúc).
  - Màn thủ kho đếm vẫn còn làm đường dự phòng (chuyến kẹt ở VeKho).
- **Khoá số lượng** (`GiaoHang.tsx`): giao theo đơn thì ô số lượng chỉ đọc = số trên đơn (lấy thẳng từ đơn, không từ state). Không thêm sản phẩm. Muốn giao thêm/bớt → kho/sales sửa đơn. Chỉ còn ô tick "Không giao được đơn này" (cả đơn = 0, bắt buộc lý do). Giá vẫn như cũ (giảm giá / tăng giá theo quyền doigia). Đơn tại chỗ không đổi.
- Hệ quả: không còn đếm hao hụt mỗi ngày; sửa hoá đơn luôn đi đường "đã chốt" (chênh → công nợ).

## 21/12/2026 — Mở nhiều tab cùng lúc
- Mỗi mục menu có địa chỉ riêng `#m=<Tên mục>` (`duongMuc` / `mucTuDuong` trong `MenuNgang.tsx`). Mục menu (menu ngang + bảng Menu điện thoại) là thẻ `<a href>`: bấm thường mở trong tab hiện tại; Ctrl/⌘/chuột giữa/chuột phải "Mở trong tab mới"/giữ lâu trên điện thoại → tab mới đúng mục.
- Nút "⧉ Mở tab mới" cạnh tiêu đề mục (chỉ màn ≥900px).
- `App.tsx`: `ghiDuong` pushState khi đổi mục; nghe `popstate` → nút Quay lại của trình duyệt/điện thoại về mục trước; tải lại trang giữ nguyên mục. Firestore đã dùng `persistentMultipleTabManager` nên nhiều tab chạy song song được.
- Chỉ ghi mục menu, chưa ghi bộ lọc / dòng đang mở trong mục.

## 21/12/2026 — Đổi xe cho đơn đã gán (kể cả chuyến đang giao)
- Callable `doiChuyenDon` (quyền `dieuphoi`): đơn `DaGan`, CHƯA có PhieuGiao, chuyến cũ LapKeHoach/DaXuatKho/DangGiao → chuyển sang chuyến **LapKeHoach** khác, hoặc trả về chờ gán (`Moi`). Cập nhật DonIds hai chuyến, ChuyenId/XeGan đơn, ghi NhatKyThayDoi.
- Không chuyển vào chuyến đã xuất kho: hàng của đơn chưa lên xe đó. Xe đúng đã đi → tạo chuyến sau cho xe đó rồi chuyển.
- Hàng của đơn đã lên xe cũ nằm lại xe cũ (hàng còn trên xe lúc tự chốt). Luật PhieuGiao kiểm `DonHang.ChuyenId` → tài xế xe cũ (kể cả đang offline) không ghi giao đơn đã chuyển.
- UI `DieuPhoi.tsx`: nút "⇄ Đổi xe" ở từng đơn chưa giao; chuyến đang chạy hỏi xác nhận + nhắc gọi tài xế; đơn đã giao hiện nhãn trạng thái.

## 21/12/2026 — Phiếu kiểm kho + Lịch sử kiểm / chỉnh tồn
- Callable `kiemKho` (quyền `datton`): nhiều dòng `{SanPhamId, ThucTe}` + vỏ rỗng (tuỳ chọn) + lý do. Số sổ đọc trong transaction lúc lưu. Mã KK000001 (BoDem/KiemKho). Ghi `PhieuKiemKho` (mọi dòng đã đếm, Truoc/ThucTe/Lech, SoLech); dòng lệch → TonKho, `DieuChinhTon` (có PhieuKiemId, MaPhieu) + nhật ký. Hàng KM tồn chung bị từ chối (đếm trên mã gốc).
- `src/screens/KiemKho.tsx`: `FormKiemKho` (ô trống = không đếm, nháp lưu localStorage `dpk-kiemkho-nhap`, xác nhận liệt kê dòng lệch) và `LichSuTon` (7/30/90/365 ngày, tìm; phiếu kiểm mở ra bảng sổ/thực tế/lệch; điều chỉnh lẻ từ DieuChinhTon không có PhieuKiemId).
- Kho: nút "📋 Kiểm kho" ở tab Tồn kho; tab + mục menu "Lịch sử kiểm / chỉnh tồn" (quyền kho). Rules: PhieuKiemKho đọc `kho`, ghi false.

## 22/12/2026 — Đổi xe sang chuyến ĐANG CHẠY (chuyển cả hàng)
- Vicky báo chưa đổi xe được: bản trước chỉ cho chuyển sang chuyến chưa xuất kho, nên khi xe đúng cũng đang chạy thì danh sách trống.
- `doiChuyenDon` giờ nhận chuyến đích DaXuatKho / DangGiao (khi chuyến cũ cũng đã xuất). Xe khác nhau → chuyển hàng của đơn (quy mã gốc tồn chung) từ TrenXe/PhieuXuat xe cũ sang xe mới; kiểm xe cũ còn đủ (TrenXe − phiếu giao của chuyến). Cùng xe → không đụng hàng. Từ chối khi một bên có HangDaChuyen.
- Điều phối: danh sách chọn có chuyến đang chạy ("đang chạy — chuyển cả hàng"), xác nhận nhắc gọi cả hai tài xế.

## 22/12/2026 — Rà UX/UI toàn bộ trang
Đo tự động 31 mục × điện thoại 390 + laptop 1366, màn tài xế, 17 form / chi tiết, dữ liệu mẫu 14 ngày.
- **Thứ tự đơn đặt** (`locDon`): quá hạn → chưa giao (ngày gần nhất trước) → đã xong (mới nhất trước). Trước đây đơn đã giao cũ nhất đứng đầu.
- **Đang tải thì không mở form**: kiểm kho, nhập, huỷ, đặt tồn, xuất kho, tạo chuyến đợi đủ số liệu (`.dang-tai`). Trước đây hiện tồn 0 / "Chưa có xe" khi mạng chậm. Màn mới có form dựa trên số liệu phải theo cách này.
- Laptop: `--chinh` #0062d6, `--chu-phu` #566074 (đủ tương phản 4.5:1); thanh đầu vẫn #0070f4. Chữ nhỏ tối thiểu 12.5px.
- Điện thoại: vùng chạm ≥ 40px, nhãn tab 11.5px, ô tiền 2 cột (`.tien-hai`) không gãy số, thanh nút tạo đơn còn 2 hàng, bảng Chi phí hết tràn.
- Nút đỏ đặc chỉ dành cho bước xác nhận cuối; nút mở đầu (Bỏ khỏi chuyến, Huỷ chuyến, Không thấy, Huỷ phiếu nhập) dùng `nut-vien nut-nguy-vien`.
- Danh sách hàng hoá: cột tên đứng yên; dưới 1600px bỏ cột Ngày tạo; điện thoại bỏ ĐVT, Giá vốn.
- Chưa làm: Nhập hàng / Xuất huỷ sang lọc trái + bảng; gộp 3 mục tồn kho gần giống nhau (chờ Vicky quyết).

## 22/12/2026 — Số "Trên xe": xem nguồn, nhận về kho; thủ kho đi giao
- Vicky báo giao xong hết mà vẫn thấy hàng trên xe (+1, −10). Hai lỗ hổng từ khi bỏ đếm (tự chốt): (1) đơn sửa tăng SAU khi xe đi → phiếu xuất không đổi, giao đủ thì xe âm, kho ghi dư; (2) hàng không giao được nằm lại xe, chuyến sau vẫn xuất đủ theo đơn → treo mãi.
- `chotChuyen` không đếm: xe âm → `buXeAm` trừ bù kho + cộng vào phiếu xuất, xe về 0. Hàng DƯ vẫn để trên xe (chưa đổi quy tắc).
- Callable `nhanHangTuXe` (quyền `xuatkho`): xe không còn chuyến chạy → nhận hàng dư về kho theo số đếm, hoặc trừ bù khi âm. Ghi DieuChinhTon + nhật ký; tổng kho + xe không đổi.
- `tuChotChuyen` nhận `KetThucThay` (quyền `xuatkho`): kết thúc chuyến DangGiao thay tài xế; vẫn từ chối khi còn đơn chưa có phiếu.
- `NguonTrenXe.tsx` + `chuoiChuyen` / `nguonChuyen` (`lib/tonKho.ts`): bấm số Trên xe → từng xe → chuyến, ngày → từng đơn đặt / giao và lý do lệch. Lùi tới chuyến khởi hành lúc xe còn 0, tối đa 45 ngày.
- Tồn kho, Hàng hoá: phiếu giao của chuyến đang chạy lấy theo ChuyenId, không giới hạn 7 ngày.
- Thủ kho: chọn được làm tài xế / phụ xe ở Điều phối, có tab "Chuyến của tôi". Không đổi firestore.rules (luật dựa vào ToXeUids).
- Còn hở: sửa hoá đơn SAU khi chốt mà tăng số thì không trừ kho / xe.

## 22/12/2026 — UX theo cỡ màn hình: laptop nhỏ, điện thoại, fold
- **Mốc duy nhất 900px** cho máy tính ↔ điện thoại (`.chi-may-tinh`, `.chi-dien-thoai`, ngăn lọc `.dh2-trai`). Trước đây bảng đổi ở 700px còn menu đổi ở 900px, nên fold mở ngang (884px) có cột lọc + bảng rộng, khuất cột tiền. Riêng `.chi-may-tinh-flex` (nút Xuất Excel/Cột) vẫn hiện từ 700px.
- 600–899px (fold mở): danh sách thẻ 2 cột; thẻ đang mở chi tiết trọn hàng.
- ≤599px: Sổ quỹ bỏ dạng 4 cột, số tiền trên / tồn dưới; chi tiết đơn chỉ còn tên, SL, giá bán, thành tiền.
- ≤430px: bảng nợ khách (`.bang-the` + `data-nhan`) tên một dòng, số có nhãn dòng dưới.
- ≤380px (fold gập): form giao và phiếu xuất cho tên hàng một dòng riêng; ô số 2 cột; hộp Đổi xe hết tràn.
- 900–1279px: ẩn tên công ty trên thanh menu (chỉ còn logo) vì trước bị menu đè lên và trang tràn ngang.
- Dòng phụ của thẻ đơn/hoá đơn xuống tối đa 2 dòng, không cắt mất biển số.
- Khối CSS nằm cuối `src/index.css`, mục "Rà soát theo cỡ màn hình".

## 22/12/2026 — Màn giao hàng của tài xế
- **Bấm Giao là cuộn tới form** (`src/lib/cuonToi.ts`, chừa đúng thanh đầu trang). Trước đây form mở ra nằm dưới màn hình.
- **Cách trả tiền phải bấm chọn**: Tiền mặt / Chuyển khoản / Nợ hết / Trả một phần. Thay quy ước 15/12 "để trống = khách nợ" vì quên nhập là thành nợ. Dữ liệu ghi (`TT`) không đổi dạng.
- Chọn đủ tiền thì số thu **bám theo số phải thu**, kể cả khi sửa số vỏ sau đó (trước: nút "Đủ" giữ số cũ, chênh lệch cọc vỏ thành nợ).
- Số phải thu, cách trả, lỗi và nút Lưu dính đáy màn hình. Huỷ khi đã nhập thì hỏi lại. Vỏ có nút − / +.
- Danh sách: khách chưa giao ở trên (giữ số thứ tự chuyến), khách đã ghi gom vào mục gập. Có nút Gọi, Đường (Google Maps, chỉ gửi địa chỉ), hàng mỗi món một dòng, tiền hàng của đơn.
- Đầu thẻ chuyến: thanh tiến độ, "Tiền mặt đang giữ". Chọn ngày xem chuyến cũ chuyển xuống cuối trang.

## 22/12/2026 — Bán tại kho + số hoá đơn VAT
- **Bán tại kho**: menu Đơn hàng → Bán tại kho, hoặc Hóa đơn → "+ Tạo hoá đơn" (quyền `xuatkho`). Dùng lại `FormGiao` với `banKho`; ghi bằng callable `banTaiKho` (logic `functions/src/banKhoLogic.ts`), cần mạng. App tự sinh mã phiếu nên gửi lại không ra hoá đơn thứ hai.
- Là `PhieuGiao` có `TaiKho: true, TaiCho: true, DonId: null, MaHD`. Số HD lấy chung bộ đếm `BoDem/DonHang`. Trừ `TonKho`, cộng vỏ, ghi `CongNoKhach` ngay trong một giao dịch. Sổ kho không đủ: hỏi lại, đồng ý thì tồn âm. Khách lẻ không nợ tiền / nợ vỏ.
- **Quầy kho** = `Chuyen/KHO_{ngày}_{uid}_{số}` (XeId `KHO`, HoanThanh, ToXeUids rỗng): gom tiền mặt người bán cầm → kế toán nhận ở "Nhận tiền tài xế". Đã nộp mà bán tiếp thì mở số kế. Màn nào liệt kê chuyến theo ngày phải lọc `laQuayKho`.
- Sửa: kho luôn theo số trên hoá đơn (thêm → trừ kho). Huỷ: hàng về kho, trả vỏ, đảo nợ; tiền mặt chưa nộp → trả khách, đã nộp → trừ nợ (khách lẻ: chặn).
- Nhập – xuất – tồn có dòng "Bán tại kho" (`bienDongTu`, tham số `banKho`).
- Thủ kho không có quyền `ketoan` thì màn Hóa đơn chỉ hiện hoá đơn bán tại kho.
- **Hoá đơn VAT**: `PhieuGiao.HDVat {So, Ngay, Boi, TenNguoi, Luc}` do callable `ghiHoaDonVAT` ghi (quyền `ketoan`, có nhật ký). App chỉ ghi lại số, KHÔNG phát hành HĐĐT. Cột `soVat` dùng `themSau: true` → người đã tự chọn cột vẫn được bật một lần.
- **Khách cần VAT** (22/12/2026): ô tích trong form bán tại kho + thông tin xuất gõ tay → `PhieuGiao.CanVAT`, `TTVat` (≤300 ký tự). Tích / bỏ sau khi bán: callable `danhDauVAT` (quyền `ketoan`; hoặc `xuatkho` nếu là hoá đơn bán tại kho), có nhật ký, khoá khi đã có `HDVat`. `choVAT(h)` = cần mà chưa xuất → chip "N cần xuất VAT" và bộ lọc ở màn Hóa đơn. Form giao của tài xế chưa có ô này; kế toán tích trong chi tiết hoá đơn.

## 22/12/2026 — Bảng Hóa đơn: mỗi mặt hàng một dòng
- Cột "Hàng hoá" chỉ còn tên; thêm cột Số lượng, Đơn giá (tự bật cùng Hàng hoá) và Thành tiền món (tắt sẵn). `DinhNghiaCot.layDong` = cột theo dòng con; `BangCot` gộp ô (rowSpan) các cột chung, mỗi hoá đơn một `<tbody>`.
- Excel (`hangExcel`): mỗi món một hàng, chữ chung lặp lại, SỐ chung (tổng tiền…) chỉ ở hàng đầu để cộng cột không bị nhân lên.
- Điện thoại: mỗi món một dòng "tên — SL × giá" dưới thẻ hoá đơn khi cột Hàng hoá bật.

## 22/12/2026 — Chuyến cũ quên bấm "Xong giao, về kho" không chặn xe nữa
- Lỗi thực tế: xe 60K-726.61, đơn chuyến cũ đã giao hết nhưng chuyến vẫn `DangGiao` → chuyến mới bị chặn; nút về kho lại chỉ hiện cho tổ xe chuyến cũ.
- `batDauGiao` gọi `ketThucChuyenQuen`: chuyến `DangGiao` khác của xe, MỌI đơn đã có phiếu (hoặc đã huỷ) → tự chốt như "Kết thúc thay". Chỉ khi chuyến cũ là ngày trước, hoặc người bấm thuộc tổ xe chuyến cũ. Cùng ngày khác tổ: vẫn chặn (máy kia có thể còn phiếu thu nợ chưa gửi).
- Còn đơn chưa có phiếu: báo tên khách, ngày, tài xế của chuyến cũ.
- Điều phối: thẻ "Chuyến ngày cũ chưa kết thúc" + nút Kết thúc chuyến (quyền `xuatkho`).

## 22/12/2026 — Form giao hàng: lại dùng ô nhập "Số tiền thu" (Vicky yêu cầu)
- Bỏ 4 nút (Tiền mặt / Chuyển khoản / Nợ hết / Trả một phần). Nay: ô **Số tiền thu** + nút **Đủ** + chọn **Tiền mặt / Chuyển khoản**. Phần thiếu tự ghi nợ.
- `traGo`: '' = chưa nhập (lưu sẽ hỏi "Ghi khách NỢ HẾT …?"), null = đã bấm Đủ (bám số phải thu khi sửa vỏ), chuỗi số = nhập tay.
- Có tiền thu mà chưa chọn TM/CK: không cho lưu (không mặc định tiền mặt, tránh sai số tiền tài xế phải nộp).
- Dùng chung cho Bán tại kho.

## 22/12/2026 — Sao chép hoá đơn cũ thành đơn đặt hàng
- Nút **Sao chép thành đơn mới** ở chi tiết Hoá đơn và hộp hoá đơn trong hồ sơ khách (quyền `donhang`). `src/lib/chepDon.ts`.
- Chép: khách (tên, địa chỉ mới nhất), hàng, số lượng ĐÃ GIAO, giá đã bán, điểm giao hộ. KHÔNG chép: tiền, vỏ, xe, ghi chú, ngày. Hoá đơn "không giao được" → số đã đặt. Khách lẻ → phải chọn khách.
- Giá giữ theo hoá đơn cũ; khác giá bán hiện tại thì nhắc + nút "Dùng giá hiện tại". Hàng / khách đã ngưng: nhắc, không chặn. Nhắc cả khi sao chép từ đơn đặt.

## 22/12/2026 — Vị trí GPS + ảnh nhà khách
- `ViTriKhach/{mã khách}` {Lat, Lng, SaiSo, Nguon, DiaChi…}, `AnhNhaKhach/{mã khách}` {Anh jpeg data URL ≤ 200k ký tự}. Lưu theo KHÁCH, không theo đơn. `lib/viTri.ts`, `lib/layViTri.ts`, `components/NhaKhach.tsx`.
- Tài xế: nút 📍 / 📷 trên thẻ đơn, chỉ hiện khi còn thiếu; lưu lần đầu (mất sóng vẫn được). Sai số GPS > 100 m không nhận. Đổi / bỏ: quyền `suakhach` hoặc `xuatkho`, kèm nhật ký (rules chặn).
- Nút Đường: có tọa độ → dẫn đúng điểm; chưa có → theo địa chỉ chữ như cũ. Không dùng khoá Google Maps.
- Hồ sơ khách: dán tọa độ / link dài Google Maps. Link rút gọn (maps.app.goo.gl) không đọc được — app hướng dẫn chép số.
- Khách đổi địa chỉ sau khi lưu → nhắc. Đơn giao hộ nhiều điểm: không dùng vị trí đại lý, chưa lưu vị trí từng điểm.

## 22/12/2026 — Lọc "Chưa có vị trí" + vị trí từng điểm giao hộ
- Danh sách khách: lọc "Vị trí trên bản đồ" (Tất cả / Chưa có / Đã có), cột chọn thêm "Vị trí bản đồ" (có trong Excel). Lọc tính nhà của khách, không tính các điểm giao hộ.
- Điểm giao hộ: mã `{mã đại lý}__{băm tên + địa chỉ}` trong cùng `ViTriKhach` / `AnhNhaKhach` (`maDiemGiao`). Cùng tên + địa chỉ (không phân biệt dấu, hoa thường) ở đơn sau thì tự nhận lại; đổi tên hoặc địa chỉ = điểm mới.
- Thẻ tài xế: mỗi điểm có nút 📍 / 📷 / Gọi / Đường riêng; đơn giao hộ bỏ nút Đường về nhà đại lý. Hồ sơ đại lý: "Xem N điểm" (gom từ các đơn).

## 22/12/2026 — Chọn điểm giao hộ cũ khi lên đơn
- Bật "Giao hộ nhiều điểm" trong form đơn → khối "Điểm đã giao trước đây" (`ChonDiemCu.tsx`): gom từ mọi đơn chưa huỷ của đại lý (`gomDiemGiao`), điểm gần đây trước, hiện 8, còn lại gõ tìm. Bấm = điền tên, SĐT, địa chỉ; ô "Hàng giao điểm này" để trống cho người lên đơn ghi.
- Đơn lưu tạm (nháp) nay giữ cả các điểm giao hộ đang nhập.

## 22/12/2026 — Tổng quan: Top 10 khách đang nợ nhiều nhất
- `TopNoKhach.tsx`, người có quyền Báo cáo thấy. Nợ tiền hiện tại (`CongNoKhach.NoTien`), không theo kỳ chọn; kèm tổng nợ, số khách nợ, tỉ trọng của 10 khách (cộng trên máy chủ). "Xem tất cả" → Công nợ khách (hoặc báo cáo khách nếu không có quyền kế toán).

## 22/12/2026 — Top khách nợ: số ngày nợ + tô đỏ quá hạn
- Mỗi khách ghi số ngày của khoản nợ cũ nhất chưa trả (`tuoiNoTheoKhach`, trả nợ cũ trước). Nợ chỉ có từ đầu kỳ: ghi "chưa rõ ngày", không tô đỏ; có cả đầu kỳ lẫn hoá đơn: "hơn N ngày".
- Hạn nợ chung `CaiDat/HanNo.SoNgay`, mặc định 30 (CHỜ Vicky xác nhận), Quản trị đổi ngay trong khối, có nhật ký. Chỉ để tô đỏ, không chặn bán.
- Bỏ mã khách khỏi khối này (Vicky, 22/12/2026); cột số tiền rộng cố định để các thanh thẳng hàng.

## 22/12/2026 — Nợ đầu kỳ coi như từ 01/11/2026
- Vicky chốt: nợ đầu kỳ (không có ngày hoá đơn) tính tuổi từ 01/11/2026 (`NGAY_NO_DAU_KY`, `dsKhach.ts`). Thay cho "chưa rõ ngày, không tô đỏ". Áp ở Top khách nợ và Danh sách khách (Số ngày nợ, Nợ từ ngày, bộ lọc). Chỉ là cách tính, không sửa số liệu; trả tiền vẫn trừ nợ đầu kỳ trước.
- Số ngày nợ chuyển ra cột riêng sau số tiền (22/12/2026). Nợ cũ CHƯA nhập đầu kỳ; Vicky sẽ gửi file Excel.

## Dấu "Đã sửa" + lịch sử sửa đơn / hoá đơn (22/12/2026, Vicky)
- `src/components/LichSuDon.tsx` (`NhanDaSua`, `LichSuDon`), `src/lib/lichSuDon.ts` (hàm thuần, test `scripts/kiemTraLichSuDon.ts`).
- Nhãn "✎ Đã sửa N lần" theo `SoLanSua`: Đặt hàng, Hoá đơn, hồ sơ khách, Tồn kho → Trên xe.
- Lịch sử từng lần: Quản trị đọc `NhatKyThayDoi`; người có `baocao`/`suahd`/`huyhd` đọc `PhieuGiaoSua` (chỉ hoá đơn). Người khác chỉ thấy lần sửa cuối + khác gì so với `DongBanDau`. KHÔNG nới rules.
- Đổi xe có dòng trong lịch sử nhưng không tăng `SoLanSua`.
- Bấm "Lưu thay đổi" mà không đổi gì: không ghi, đơn không bị đánh dấu.
- Trên xe: "đơn sửa sau khi xe đi" chỉ gắn khi số của chính mặt hàng đó khác lúc tạo đơn.

## Lịch sử nhập xuất từng mặt hàng — thẻ kho (22/12/2026, Vicky)
- Tồn kho → nút "Lịch sử nhập xuất" dưới tên hàng (quyền `kho`). `src/components/TheKho.tsx`, tính ở `src/lib/theKho.ts` (test `scripts/kiemTraTheKho.ts`).
- Mỗi lần kho / xe đổi là một dòng, xếp theo giờ MÁY CHỦ ghi (`TaoLuc` / `Luc`), số còn tính lùi từ số hiện tại. Chứng từ mới đổi `TonKho` / `TrenXe` thì phải thêm vào `lapTheKho`.
- Tô vàng: máy bù kho khi chốt (giao nhiều hơn xuất), sửa hoá đơn đã chốt mà hàng không về kho, đếm lệch, số lúc đặt tồn không khớp chứng từ.
- "Đưa tồn về 0" cũng xoá số trên xe nhưng không để lại chứng từ đọc được → số TRÊN XE trước lần đó không dò được.
- "Nhận về kho" cộng thêm vào tồn: kho đã đếm rồi thì phải đặt lại tồn sau khi nhận. Chưa có cách xoá số trên xe mà giữ nguyên kho (chờ Vicky quyết).

## Sửa tiền đã thu gõ sai (23/12/2026, Vicky)
- Nút "Sửa số tiền" trong phiếu thu (Khách hàng → Phiếu thu/chi), "Sửa tiền thu" trong hoá đơn. `src/components/SuaTienThu.tsx`, máy chủ `suaTienThu`, quy tắc `functions/src/suaThuLogic.ts` (có test). KHÔNG nới rules.
- Quyền: TTHD… (tiền thu khi giao) cần `suahd`; PT-… (phiếu thu nợ) cần `thuno`. Bắt buộc lý do, có lịch sử sửa.
- Một lần sửa làm khớp: phiếu, nợ khách, `Chuyen.NopTien.PhaiNop`. Kế toán đã nhận tiền: số đã nhận giữ nguyên, chênh lệch tính lại; tick "Tiền thật kế toán đã nhận đúng theo số mới" (quyền `nhantien`) thì đổi cả số đã nhận → sổ quỹ đổi theo.
- CK đã xác nhận: chỉ người có `thuno` đổi, và phải xác nhận lại. "Không thấy" rồi sửa CK: gỡ phần đã cộng vào nợ.
- Đã vào sổ thì lần sửa nằm trong "chưa soát" ở Kế toán (`PhieuGiaoSua`, `LaTienThu`, `LaPhieuThu`). Phiếu ghi trùng: sửa về 0, phiếu vẫn còn trong danh sách.
- Khách lẻ: chỉ đổi giữa tiền mặt và CK, tổng phải đúng hoá đơn. `DoiSoatChuyen.TienMatPhaiNop` giữ số lúc chốt.
- Phòng ngừa: form giao hàng và thu nợ hỏi lại khi tiền dưới 1.000đ hoặc lẻ dưới 500đ (`hoiTienLa`, `src/lib/so.ts`), trừ khi đúng bằng số phải thu.
- Sửa kèm: phiếu thu / sổ nợ của hoá đơn trả đủ, chuyến đã chốt, không còn ghi nhầm "chờ chốt chuyến" (`useNoKhach`).

## Nhận tiền tài xế: đếm trước, số sau (23/12/2026, Vicky)
- `src/screens/NhanTien.tsx`, máy chủ `nhanTienNop` (Buoc `dem` / `nhan`), quy tắc `functions/src/nhanTienLogic.ts` (có test). Kế toán nhập số đếm được, app mới hiện số phải nộp.
- `Chuyen.NopTien.Dem = {LanDau, Gan, SoLan}`: lần đếm đầu giữ lại dù đếm lại. Lệch thì bắt buộc lý do (`LyDoLech`). Lệch hoặc số nhận khác lần đếm đầu → có dòng trong nhật ký.
- Khi lệch: liệt kê tiền mặt từng phiếu, đẩy phiếu nghi gõ sai lên đầu, sửa ngay tại chỗ (`SuaTienThu`); số đếm giữ nguyên.
- Rules SIẾT: app không còn ghi thẳng `NopTien`, chỉ máy chủ.
- Giấu số phải nộp với người có quyền `nhantien` (trừ Quản trị) ở Tổng quan và kết quả chốt chuyến. Quầy bán thêm hàng sau khi đếm → phải đếm lại.

## Tài xế còn thiếu tiền + nộp bù (23/12/2026, Vicky)
- Mục "Tài xế còn thiếu tiền" ở màn Nhận tiền tài xế (`src/screens/TaiXeThieu.tsx`), quy tắc `functions/src/nopBuLogic.ts` (có test), máy chủ `nopBuTaiXe` / `huyNopBu` (quyền `nhantien`).
- Thiếu của chuyến = `NopTien.PhaiNop − SoNhan − DaBu`. Sửa phiếu thu gõ sai thì số thiếu tự đổi. Nộp bù trừ chuyến cũ nhất trước, không nộp quá số thiếu.
- Mỗi lần nộp là một phiếu `NopBu` (chỉ máy chủ ghi). Vào sổ quỹ tiền mặt NGÀY NỘP BÙ; số đã nhận của chuyến không đổi. Huỷ cần lý do, phiếu huỷ vẫn còn trong danh sách.
- Tiền dư chuyến này KHÔNG tự bù thiếu chuyến kia, chỉ có lời nhắc. Chưa có xoá nợ / trừ lương (chờ Vicky quyết).
- Tài xế thấy số còn thiếu ở chuyến của mình; Tổng quan nhắc người có quyền nhận tiền.

- 23/12/2026: hộp chi tiết hoá đơn / phiếu thu mở từ hồ sơ khách có dòng Khách (tên, SĐT).

## Ngăn "Cột hiển thị" (23/12/2026, Vicky)
- `NutCot` (`src/components/ChonCot.tsx`) mở ngăn cố định bên phải, gắn vào body (điện thoại: từ dưới lên): tìm cột, chọn theo nhóm, nút cố định ở chân. Bảng đổi ngay khi tick. Trước đây hộp đặt theo khung chứa, trang dài thì rơi xuống cuối trang và bị cắt. Dùng chung 5 màn.

## Thu nợ: tick chọn hoá đơn (23/12/2026, Vicky)
- Nút "Thu nợ" ở hồ sơ khách (tab Nợ cần thu + Thanh toán theo hoá đơn), quyền `thuno`. Cùng form `src/screens/ThuNo.tsx` với Công nợ khách và tài xế.
- Tick đơn → tiền tự cộng; gõ số tiền → chia vào đơn đã tick, cũ trước; sửa từng dòng để thu một phần. Phần dư trừ đơn cũ nhất. Đơn của chuyến chưa chốt không tick được. Hình thức: tiền mặt / chuyển khoản / cả hai.
- Số ngày nợ (`tuoiNoTheoKhach`) đọc `PhieuThu.PhanBo`: trả đơn mới, bỏ đơn cũ thì vẫn tính ngày từ đơn cũ.
- Màn Hoá đơn: "Còn cần thu" vẫn tính LÚC GIAO, chưa trừ tiền thu nợ về sau.

## Khách theo dõi vỏ, không tính cọc (23/12/2026, Vicky — công ty liên kết, đại lý Đại Phúc)
- Ô tick `KhachHang.KhongCocVo` trong hồ sơ khách. Tick → giá cọc coi như 0 cho khách đó (tài xế giao + bán tại kho): thiếu vỏ ghi nợ vỏ, dư vỏ trừ sổ vỏ (âm = công ty giữ dư vỏ của khách), không thu / hoàn tiền.
- Hoá đơn cũ đã tính cọc: khung "hoá đơn cũ còn tính tiền cọc vỏ" ở hồ sơ khách → `boCocVoHoaDon` (quyền suahd), quy tắc `functions/src/boCocVoLogic.ts`. Đảo cả nợ tiền, nợ vỏ, cọc vỏ, tiền cọc; ghi lịch sử sửa + nhật ký.
- Sửa lỗi form danh mục: lưu xong ô nhập về giá trị CŨ, bấm Lưu lần nữa là ghi đè ngược.

- 24/12/2026: bảng Công nợ khách bỏ cột "Cọc vỏ đang giữ" (cả Excel); khách chỉ còn tiền cọc, không nợ tiền / vỏ thì không hiện. Nợ tiền đã gồm cọc / trừ tiền vỏ trên hoá đơn. Tên lấy từ hồ sơ khách, trùng tên thì kèm mã. Máy chủ vẫn lưu CocVo / TienCoc.

## Ngày thanh toán khi thu nợ (24/12/2026, Vicky)
- Form thu nợ văn phòng có ô "Ngày thanh toán" (mặc định hôm nay; không cho ngày sau hôm nay, không lùi quá một năm). Lưu vào `PhieuThu.Ngay` → sổ quỹ, công nợ, báo cáo vỏ theo ngày này; `TaoLuc` = giờ nhập thật. Tài xế thu: vẫn theo ngày chuyến.
- Phiếu văn phòng đã lưu: "Sửa tiền / ngày" (`suaTienThu` nhận `Ngay`), ghi lịch sử sửa + nhật ký + vào mục soát Kế toán.
- Ngày trước mốc đầu kỳ sổ quỹ: vẫn trừ nợ nhưng không vào quỹ → form cảnh báo.

## Hàng mượn NCC (26/12/2026, Vicky)
- MUA (NPP Lavie…): trả vỏ rỗng mỗi lần giao, thiếu / dư vỏ dồn vào `NoVoNCC`, cuối tháng quy ra tiền ở Công nợ NCC (đã có từ trước). MƯỢN (B2B: Lavie B2B, Ngọc An Phát, Trường Phát): sau này trả lại BÌNH ĐẦY (nước + vỏ).
- Tick "Hàng mượn" từng dòng trên phiếu nhập (`Dong[].Muon`), hoặc "Cả phiếu là hàng mượn". NCC có `HayMuon` thì tự tick. Dòng mượn: kho đầy +, không giá, không trả vỏ, không vào nợ vỏ / công nợ tiền. Sửa phiếu cũ → tick là chuyển từ mua sang mượn.
- Sổ `HangMuonNCC/{ncc}.Hang = {sp: số}`; trả bằng `PhieuTraMuon` (`traHangMuon`, huỷ `huyTraMuon`, quyền nhaphang); Admin khai số mượn cũ (`datHangMuon`, không đụng tồn). Quy tắc `functions/src/muonLogic.ts`. Chỉ máy chủ ghi.
- Trả phải đúng mặt hàng đã mượn, đúng NCC, không quá số đang mượn / tồn đầy. Phiếu mượn đã trả bớt thì không huỷ được, phải huỷ phiếu trả trước.
- Thẻ kho, nhập–xuất–tồn có dòng Mượn NCC / Trả hàng mượn. Cân vỏ: hiện số đang mượn, CHƯA trừ khỏi vỏ công ty.
- Mượn loại nào trả loại đó (Vicky chốt 26/12/2026). Cuối tháng không có hàng trả → quy ra tiền: Công nợ NCC → bấm NCC → "Quy hàng mượn ra tiền" (`quyMuonNCC`, huỷ `huyQuyMuon`, quyền trancc). Số bình × giá nhập tay (gồm nước + vỏ) cộng vào nợ NCC, sổ mượn giảm, tồn kho giữ nguyên. Sổ `QuyMuonNCC`. App KHÔNG tự quy; ba ngày cuối tháng chỉ nhắc.

- 28/12/2026: sổ cọc vỏ của khách âm (đã hoàn cọc nhiều hơn số từng cọc) từng chặn nhầm mọi phiếu thu nợ ("Khách chỉ có -28 vỏ đang cọc"). `kiemTraPhieuThu` nay coi số âm như 0: thu tiền / thu vỏ bình thường, chỉ chặn hoàn cọc.

## Link cài app (29/12/2026, Vicky)
- <https://daiphuckhang.web.app/cai-dat> (`src/CaiDat.tsx`, chọn ở `main.tsx`, xem được khi chưa đăng nhập). Tự nhận iPhone / Android / đang mở trong Zalo (`src/lib/caiDat.ts`). Android: nút "Cài app ngay". iPhone: Apple không cho nút cài từ web, chỉ có Safari → Chia sẻ → Thêm vào MH chính.
- Mã QR `public/qr-cai-dat.svg` trỏ đúng link trên; đổi tên miền thì phải tạo lại.
- Lối vào: màn đăng nhập, menu tài khoản. Bản build hỗ trợ từ Safari 15 (iPhone 6s / 7).

## Thêm đơn vào chuyến đang chạy (30/12/2026, Vicky)
- Tình huống: xe đã đi, hàng đã chất, nhưng đơn lên hệ thống thiếu. Máy chủ `themDonChuyenDangChay` (quyền dieuphoi): đơn chờ gán, cùng ngày với chuyến, chuyến DaXuatKho / DangGiao.
- `LayKho` true (mặc định): trừ TonKho (được âm + cảnh báo), cộng TrenXe + PhieuXuat. false: hàng dư đã ghi trên xe → chỉ gán, chặn nếu sổ không đủ dư (còn trên xe − đơn chưa giao). Quy tắc `themVaoXuat`, `thieuHangDu` (xuatLogic.ts).
- Lối vào: Điều phối (chọn đơn chờ → "+ Thêm N đơn vào chuyến đang giao"); form Đặt hàng, ô Xe giao có dòng "ĐANG GIAO" (`g:<id>`, luôn lấy kho). Chuyến đã xong giao: không thêm được, tạo chuyến mới.

## Gộp khách trùng (30/12/2026, Vicky: KH000021 ĐỨC DUY và KH000060 ĐỨC HUY QUẢNG BIÊN là một)
- Danh sách khách hàng → mở khách → "Gộp khách trùng" (chỉ Admin) → tìm khách kia → chọn khách GIỮ → xem trước → gộp. Máy chủ `gopKhach`, quy tắc `functions/src/gopKhachLogic.ts`, giao diện `components/GopKhach.tsx`.
- Một transaction: đổi KhachHangId + TenKhach trên mọi bộ trong `NOI_CO_KHACH` (giữ dấu ở `KhachCu`), cộng CongNoKhach (cả đầu kỳ), chép vị trí / ảnh nhà / ô trống; khách bỏ → Inactive + `GopVao`, sổ nợ về 0. Bộ sưu tập mới có KhachHangId phải thêm vào `NOI_CO_KHACH`.
- Chặn khi khách bỏ còn đơn DaGan trên chuyến DaXuatKho / DangGiao, hoặc hai bên khác nhau ở KhongCocVo. Không có nút tách lại.
- Chứng từ về muộn (máy mất sóng): mở khách đã gộp → "Gộp nốt" (gọi lại cùng cặp). Nhập đầu kỳ theo tên cũ tự vào khách giữ (`timKhach` theo GopVao).

## Gửi hoá đơn: chép được trên mọi máy; cảnh báo khách trùng tên (31/12/2026, Vicky)
- `NutAnhHoaDon`: ảnh + PDF vẽ SẴN khi mở menu; bấm Chia sẻ gọi `navigator.share` ngay, không await gì trước (iPhone từ chối nếu hết lượt bấm). Chữ ký tải quá 5 giây thì vẽ không có chữ ký. "Chép ảnh" và "Chép nội dung chữ" hiện trên cả điện thoại (trước chỉ máy tính). Chép / chia sẻ lỗi → hiện ảnh để nhấn giữ.
- `lib/chuHoaDon.ts`: hoá đơn, đơn đặt dạng chữ. Chi tiết đơn đặt có nút "Chép gửi Zalo".
- `lib/trungKhach.ts` (`soTrung`, `tenGon`): trùng hẳn hoặc gần giống (bỏ dấu, bỏ chữ chung, lệch 1–2 chữ cái, tên này nằm trong tên kia; số khác nhau thì không tính). Chỉ CẢNH BÁO + hỏi lại, không chặn. Dùng ở: form thêm / đổi tên khách (`ch.giong`), thêm khách khi lên đơn (nút "Chọn khách này"), nhập Excel (mặc định bỏ qua dòng gần giống), bộ lọc "Trùng tên" ở Danh sách khách hàng.

## Báo cáo "Khách lấy theo tháng" (30/12/2026, Vicky)
- Menu Báo cáo → Khách lấy theo tháng (`BaoCaoKhachThang.tsx`, logic `lib/khachTheoThang.ts`). Mỗi khách một dòng, mỗi tháng một cột (3 / 6 / 12 tháng), số lượng hoặc tiền hàng, lọc đơn vị / sản phẩm, bấm khách xem từng mặt hàng, xuất Excel.
- Nguồn: PhieuGiao đã giao. Khách đã gộp cộng vào khách được giữ. Tháng đầu chưa có hoá đơn thì bỏ cột.
- "So cùng kỳ tháng trước" = tháng này trừ tháng trước, cùng số ngày đầu tháng.

## Đơn ngày trước chưa giao được tự hiện ở Điều phối ngày sau (31/12/2026, Vicky)
- Điều phối (hôm nay trở đi) có nhóm "Ngày trước chưa giao" (`lib/donCu.ts`): đơn Moi có ngày giao cũ hơn (không giới hạn), đơn KhongGiao trong 7 ngày. Xem ngày đã qua thì không hiện nhóm này.
- Chỉ HIỆN. Khi gán vào chuyến, app gọi máy chủ `donSangNgay` {ChuyenId, DonIds} rồi gán như thường: đơn Moi đổi NgayGiao = ngày chuyến (giữ `NgayGiaoGoc`); đơn KhongGiao tạo đơn MỚI cùng nội dung (`GiaoLaiTu`, đơn cũ có `GiaoLaiDon`) vì phiếu giao mang id của đơn.
- `donSangNgay` {DonIds, Bo:true}: khách không lấy nữa → `KhongGiaoLai`, thôi hiện. Đơn Moi thì huỷ ở Đặt hàng.
- Đơn đã lên giao lại thì `huyHoaDon` chặn huỷ phiếu "không giao được" cũ (kẻo hai đơn).
- Đơn cũ KHÔNG tự vào chuyến mới theo "xe dự kiến"; điều phối tự tích.

## Hoá đơn bán tại kho như Đặt hàng, lùi ngày, ảnh phiếu giao (31/12/2026, Vicky)
- Form bán tại kho (`GiaoHang.tsx`, nhánh `banKho`): chọn từng mặt hàng bằng `components/ChonSanPham.tsx` (dùng chung với Đặt hàng), bố cục 2 cột `.fd-luoi`. Form tài xế giữ thứ tự cũ; hai form dùng chung các khối oVo / oTien / oKy / oAnh.
- `banTaiKho` nhận `Ngay` (`docNgayBan`): trống = hôm nay, lùi tối đa 31 ngày, không tương lai. Doanh thu, công nợ, quầy `KHO_{ngày}` theo ngày bán; TonKho trừ NGAY lúc ghi (kiểm kho sau ngày bán thì tồn có thể bị trừ hai lần — form có nhắc). `TaoLuc` / `GioMay` vẫn là giờ ghi thật, `ghiKhacNgay` để không ghép giờ vào ngày khác.
- Ảnh phiếu giao giấy: `AnhPhieuGiao/{mã phiếu}__{13 số giờ máy}`, tối đa 3 ảnh (app chặn), JPEG ≤ 400 000 ký tự. Chụp trong form giao (cùng batch, mất sóng vẫn được) hoặc bổ sung ở "Đã ghi" / chi tiết hoá đơn. Chỉ thêm; xoá cần quyền suahd + nhật ký. `huyHoaDon` xoá luôn ảnh (đơn giao lại dùng cùng mã phiếu). Không bắt buộc chụp.

## Hoá đơn trên điện thoại: chọn thời gian ngay ngoài màn (02/01/2027, Vicky)
- Ô thời gian (`chonKy` trong `HoaDon.tsx`) trên điện thoại nằm dưới ô tìm; laptop vẫn ở cột lọc trái. Trước đó nằm trong ngăn "Bộ lọc" nên đầu tháng ("Tháng này" chỉ có 1 ngày) tưởng mất hoá đơn.
- Kỳ trống: ghi rõ từ ngày – đến ngày, có nút "7 ngày" / "Tháng trước". Có hoá đơn nhưng bị ô tìm / lọc che: nút "Bỏ tìm và lọc".
- Cùng ngày làm cho **Sổ quỹ** và **Chi phí** (`components/ChonKy.tsx`): điện thoại có ô thời gian ngoài màn, laptop giữ ở cột trái; thêm "Hôm qua", "Tuỳ chỉnh" từ ngày – đến ngày; kỳ trống có nút xem khoảng khác. Kiểm quỹ vẫn tính từ đầu kỳ, không theo kỳ đang lọc.

## Hoá đơn ghi theo ngày giao thật (02/01/2027, Vicky)
- Lỗi: hoá đơn lấy `Chuyen.Ngay`. Chuyến lên cho 02/01 mà chạy từ 01/01 → hoá đơn ghi 02/01, xem ngày 01/01 không thấy.
- `batDauGiao`: chuyến có ngày SAU hôm nay → chuyến, phiếu xuất, đơn (chưa huỷ) đổi về hôm nay; số chuyến nối tiếp chuyến hôm nay của xe (`chuyenChaySom` trong `giaoLaiLogic.ts`); giữ `NgayGoc` / `NgayGiaoGoc`. App hỏi lại tài xế trước khi bắt đầu. Luật "ngày hoá đơn = ngày chuyến" giữ nguyên, không nới.
- Chuyến ngày TRƯỚC mà giờ mới chạy: giữ ngày cũ như trước (có thể là ghi bù) — chưa hỏi lại Vicky.
- `suaNgayHoaDon` (quyền `suahd`, Hoá đơn → Sửa ngày, `SuaNgayHD.tsx`): sửa ngày hoá đơn đã lỡ ghi, một cái hoặc cả chuyến; không quá hôm nay, lùi tối đa 31 ngày; chỉ đổi ngày hoá đơn + ngày giao của đơn. Bán tại kho bị chặn vì gắn tiền quầy theo ngày.
