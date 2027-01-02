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

Chạy `cargo test -p cueflow-storage` để kiểm tra lưu trữ trên dữ liệu tạm. Đợt đầu chỉ hỗ trợ Project trống, chưa nhập media hay dữ liệu V3.

- [Lệnh, kiến trúc và smoke test](docs/development/V4.01-foundation.md)
- [Khảo sát OpenCut và OpenTimelineIO](docs/architecture/open-source-references.md)
