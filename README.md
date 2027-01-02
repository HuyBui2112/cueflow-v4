# CueFlow V4

Nền tảng sản xuất nội dung theo Project. V4.01 chạy Desktop trên Windows.

Dùng PowerShell 7, Node 24 qua fnm, pnpm 10.34.10, Rust stable MSVC x64 kèm rustfmt, MSVC Build Tools với Windows SDK và WebView2 Runtime.

```powershell
fnm use
pnpm install
pnpm dev
```

Chạy từ gốc repo. Dùng `pnpm verify` để kiểm tra và `pnpm build` để tạo file EXE.

## Project trên Desktop

Nhập tên, chọn **Tạo Project** rồi chọn thư mục cha trên ổ cục bộ. CueFlow tạo thư mục riêng `CueFlow-<UUID>` chứa `project.db`. Dùng **Lưu tên** để đổi tên hiển thị. Thư mục và ID giữ nguyên. Đóng Project trước khi chuyển sang Project khác.

Sau khi khởi động lại, chọn Project trong **Gần đây** hoặc dùng **Mở thư mục** để chọn thư mục chứa `project.db`. Danh sách gần đây nằm trong `%LOCALAPPDATA%\com.cueflow.desktop\catalog.db`. Khi mất catalog, mở trực tiếp từng Project để đăng ký lại. Không sao chép riêng file DB đang mở hoặc dùng schema thử trong docs để tạo Project.

## Thư viện nguồn

Mở Project, chọn **Nhập tệp** để thêm video, âm thanh, ảnh hoặc SRT bằng tham chiếu. Video, âm thanh và ảnh cần `ffprobe` trong PATH. Kiểm tra bằng `ffprobe -version`. EXE chưa kèm FFmpeg. SRT được đăng ký như nguồn, chưa chuyển thành cue hay nhập trạng thái duyệt của V3.

- Thư viện hiển thị tên, đường dẫn, dung lượng, codec và thời lượng nếu có. Nhập lại cùng tệp không tạo thêm mục. Nếu nội dung trùng ở đường dẫn khác, có thể dùng mục hiện có hoặc giữ riêng.
- **Kiểm tra nguồn** đọc lại nội dung để đối chiếu SHA-256. Nhập và kiểm tra tệp lớn có thể mất thời gian. Khi mở Project, thư viện kiểm tra nhanh kích thước và thời gian sửa, đối chiếu lại nếu có dấu hiệu thay đổi hoặc đã mất liên kết.
- Dùng **Liên kết lại** sau khi di chuyển tệp. Chỉ nhận cùng nội dung và loại nguồn. **Gỡ** chỉ bỏ tham chiếu trong Project. Muốn dùng SRT từ V3, chọn tệp trực tiếp và giữ nguyên nguồn trên đĩa.
- Khi mở database đợt 1, ứng dụng sao lưu cạnh file gốc dưới tên `project.v1-<UUID>.backup` hoặc `catalog.v1-<UUID>.backup` trước khi nâng cấp lên phiên bản 2. Bản cũ không mở được database đã nâng cấp. Bản sao chỉ chứa dữ liệu SQLite.

Chạy `cargo test -p cueflow-storage` để kiểm tra trên dữ liệu tạm. Để thử nguồn thật, đặt biến môi trường `CUEFLOW_SAMPLE_FILES` thành danh sách ít nhất hai đường dẫn tệp cách nhau bằng dấu chấm phẩy trên Windows, rồi chạy `cargo test -p cueflow-storage local_sources -- --ignored`. Thử nghiệm chỉ đọc các nguồn và dùng Project tạm.

- [Lệnh, kiến trúc và smoke test](docs/development/V4.01-foundation.md)
- [Khảo sát OpenCut và OpenTimelineIO](docs/architecture/open-source-references.md)
