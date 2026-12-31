# CueFlow V4 — Hướng dẫn làm việc trong repository

Áp dụng từ thư mục gốc. Trả lời và viết báo cáo bằng tiếng Việt, giữ nguyên tên API, lệnh và đường dẫn. Ưu tiên thay đổi nhỏ, có thể kiểm chứng và đúng phạm vi được giao.

## 1. Bắt đầu mỗi nhiệm vụ

1. Đọc yêu cầu mới nhất của Product Owner (PO), hướng dẫn trong thư mục liên quan và task hiện hành nếu có. Xác định đầu ra, tiêu chí nghiệm thu và phần ngoài phạm vi. Với yêu cầu đơn giản, thực hiện trực tiếp.
2. Kiểm tra trạng thái thực của nhánh và thay đổi có sẵn bằng các lệnh sau ở gốc repo.

   ```powershell
   git status --short --branch
   git diff
   git diff --cached
   ```

3. Đọc mã và tài liệu liên quan trước khi sửa. Giữ nguyên thay đổi của người dùng, kể cả file chưa được Git theo dõi. Nếu công việc giao nhau, tích hợp phần tương thích. Chỉ hỏi khi có xung đột thực sự cần PO quyết định.
4. Khi PO điều chỉnh hành vi sản phẩm, ưu tiên yêu cầu đã xác nhận gần nhất so với mô tả cũ. Nêu rõ điểm thay đổi và cập nhật kiểm thử, tài liệu liên quan trong phạm vi task. Nếu chỉ được yêu cầu phân tích hoặc review, trả kết quả mà không sửa file.

## 2. Ai làm gì

- **PO** quyết định nghiệp vụ, trải nghiệm, phạm vi và nghiệm thu.
- **ChatGPT** lập kế hoạch, nghiên cứu, soạn task, đề xuất kiến trúc và đánh giá kết quả.
- **Codex** đọc repo, triển khai, kiểm thử, sửa lỗi và lưu báo cáo theo task. Chủ động hoàn thành các bước khả dụng. Không yêu cầu PO tự tạo thư mục hay chạy lại thao tác mà Codex có thể thực hiện.
- **Claude Web** phản biện độc lập khi PO yêu cầu hoặc khi cần quyết định kỹ thuật quan trọng. Không phụ thuộc Claude để hoàn thành task thường lệ. Khi được yêu cầu, chuẩn bị một prompt ngắn, tự đủ ngữ cảnh, nêu phương án, bằng chứng và câu hỏi. PO chuyển tiếp qua chat. Không giả định Claude có quyền đọc repo, chạy lệnh hoặc tạo file. Chỉ ghi nhận review sau khi nhận được phản hồi thật.

## 3. Nguồn tham chiếu và vị trí tài liệu

- `docs/product/PRODUCT.md` là bản phạm vi sản phẩm dùng chung. Không sao chép vào từng milestone.
- `docs/design/CueFlow-V4.4/` tham chiếu bố cục và phong cách. Các nút, phím tắt, tương tác và dữ liệu mẫu chỉ là minh họa cho đến khi được xác nhận. Không đưa logic giả lập vào ứng dụng thật. Không sửa prototype để thay cho sửa ứng dụng.
- `docs/development/V4.01-foundation.md` mô tả nền tảng Desktop, build và smoke test. Quyết định kiến trúc và nghiên cứu dùng chung nằm trong `docs/architecture/`.
- Task có mã dùng `docs/milestones/Mxx/<ID>/`. Ví dụ `docs/milestones/M01/M01.02B/TASK-M01.02B.md`. Theo tên file hiện có. Với task mới, dùng `TASK-<ID>.md`, `REPORT-<ID>.md`, `scripts/` và `evidence/` khi cần. Không tạo thư mục rỗng, di chuyển tài liệu cũ hay tạo báo cáo riêng cho mọi sửa đổi nhỏ.
- Phân biệt đề xuất, kết quả đo và quyết định đã duyệt. Kết quả thử nghiệm không tự động trở thành kiến trúc hoặc ngưỡng nghiệm thu. Với task nghiên cứu, giữ thử nghiệm tách khỏi mã sản phẩm trừ khi được giao tích hợp.

## 4. Ranh giới triển khai

- Nghiệp vụ thuộc Project. Vietsub là một workflow. Giữ `crates/core` (`cueflow-core`) độc lập với React, Tauri và transport của Server hoặc Worker. Đặt quy tắc dùng chung ở core, tách truy cập thiết bị, IPC và hiển thị khỏi logic nghiệp vụ.
- UI React nhận service qua props. Đặt lời gọi IPC tại `apps/desktop/src/application/`. Đăng ký command tại `apps/desktop/src-tauri/`. Giữ command mỏng và kiểm tra đầu vào ở ranh giới thích hợp.
- Giữ TypeScript strict. Đặt tên package theo `@cueflow/*` và crate theo `cueflow-*`. Giữ `pnpm-lock.yaml` và `Cargo.lock`. Tránh thay dependency hoặc đổi cấu trúc workspace ngoài mục tiêu task.
- Với V3 và `cueflow-references`, chỉ đọc. Kiểm tra nguồn, phiên bản và giấy phép trước khi tái sử dụng mã, model hay tài sản. Ghi rõ phần chưa xác minh khi có ảnh hưởng đến khả năng phân phối.
- Không tự triển khai một engine, dịch vụ nền hay hệ thống plugin chỉ vì đã xuất hiện trong roadmap.

## 5. Khi làm việc với dự án và media

- Mỗi lần mở một project. Mỗi studio có thể mở nhiều tài liệu. Kho media dùng chung trong project. Tách ID tài nguyên khỏi từng lần sử dụng trên timeline. Bản dựng có thể được tham chiếu trước khi render.
- Nhập bằng tham chiếu tới file gốc. Bảo toàn nguồn khi chỉnh sửa, gỡ liên kết hoặc dọn cache. Nếu mất nguồn, giữ lại tham chiếu để liên kết lại. Khi đóng workspace, tạm dừng công việc và bảo toàn tiến độ theo khả năng của worker.
- Với thay đổi thời gian, ghi rõ đơn vị, time base, quy tắc biên và làm tròn. Kiểm tra trước, tại và sau điểm nối. Đo riêng hình, tiếng và cue so với timeline. Phân biệt thời gian giải mã và thời gian hiển thị. Không suy ra độ chính xác toàn video từ vài đoạn mẫu.
- Trên máy PO, ưu tiên ổ E cho dữ liệu thử, cache và tệp tạm. Không ghi cứng đường dẫn cá nhân vào mã. Không đưa media riêng, model, cache, binary sinh ra từ build, thông tin xác thực hoặc log chứa dữ liệu riêng lên Git hay dịch vụ ngoài.

## 6. Kiểm tra trước khi bàn giao

Từ gốc repo, dùng PowerShell 7 trên Windows, Node theo cấu hình repo, pnpm workspace và Cargo workspace. Kiểm tra `README.md` và `package.json` nếu lệnh hoặc phiên bản thay đổi.

1. Chạy kiểm thử sát với phần sửa. Thêm ca hồi quy cho lỗi có thể tái hiện. Khi sửa UI, kiểm tra trực tiếp luồng bị ảnh hưởng, gồm trạng thái trống hoặc lỗi nếu liên quan.
2. Sau thay đổi trong repo, chạy `pnpm verify`. Nếu không thể chạy, nêu lý do và thực hiện các kiểm tra độc lập khả dụng. Lệnh này nối `pnpm check`, `pnpm lint`, `pnpm test` bằng `&&`. Nếu dừng sớm, chạy riêng các bước còn lại khi có thể. Hiện `pnpm test` chạy Cargo tests. Báo cáo riêng kiểm thử UI và script thí nghiệm.
3. Khi sửa bootstrap, chạy thêm `pnpm build` và smoke test theo `docs/development/V4.01-foundation.md`. Không tuyên bố đã kiểm tra Windows hoặc WebView2 nếu chỉ chạy trên môi trường khác.
4. Kiểm tra `git diff --check`, `git diff --stat` và `git status --short`. Rà riêng file mới và phần staged. Chỉ định dạng file thuộc phạm vi. Nếu có lỗi ngoài phạm vi, nêu bằng chứng và trạng thái thực của toàn bộ lệnh. Không vô hiệu hóa kiểm tra để đạt PASS.

## 7. Bàn giao và Git

- Tóm tắt kết quả, file đã đổi, kiểm tra đã chạy, lỗi còn lại và quyết định cần PO chốt. Dùng PASS cho kiểm tra đạt, FAIL cho kiểm tra đã chạy và sai tiêu chí, BLOCKED khi thiếu điều kiện, NOT TESTED khi chưa thử. Không biến kết quả mô phỏng thành kết quả đo thật.
- Với benchmark, ghi môi trường, nguồn thử đã ẩn thông tin riêng, lệnh tái hiện, số mẫu, đơn vị và giới hạn. Giữ nguyên bằng chứng cũ. Lưu lần chạy mới ở vị trí riêng khi cần so sánh.
- Chỉ commit khi được yêu cầu. Chọn đúng file, kiểm tra `git diff --cached` và giữ phần staged không liên quan ngoài commit. Dùng Conventional Commits theo lịch sử repo, ví dụ `test(M01.02C): measure preview seek latency`.
- Chỉ push khi được yêu cầu. Không tự reset, xóa thay đổi, viết lại lịch sử hoặc ghi đè dữ liệu của người dùng. Phân biệt rõ đã sửa cục bộ, đã commit và đã push.
