# CueFlow V4

- Dùng PowerShell 7, pnpm workspace và Cargo workspace. Kiểm tra git status và git diff trước khi sửa.
- Đặt tên package theo @cueflow/* và cueflow-*. Giữ TypeScript strict.
- Nghiệp vụ thuộc Project. Vietsub là một workflow. Giữ cueflow-core độc lập với Tauri, React và các transport của Server hoặc Worker.
- UI nhận service qua props. Đặt lời gọi IPC ở src/application và đăng ký command tại src-tauri.
- Chỉ đọc V3 và cueflow-references. Kiểm tra license trước khi tái sử dụng mã.
- Chạy pnpm verify. Khi sửa bootstrap, chạy thêm pnpm build và smoke test theo docs/development/V4.01-foundation.md. Không commit nếu chưa được yêu cầu.
