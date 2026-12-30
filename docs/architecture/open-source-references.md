# Khảo sát mã nguồn cho CueFlow V4

Đường dẫn tính từ gốc từng repo tham khảo. Chỉ đọc mã tại hai revision dưới đây. Chưa sao chép mã hay thêm dependency từ hai dự án.

## OpenCut — e668010

README.md mô tả bản viết lại. OpenCut Classic ở repo riêng, ngoài phạm vi khảo sát. LICENSE dùng MIT, cần giữ thông báo bản quyền và giấy phép khi phân phối bản sao hoặc phần đáng kể.

- **REFERENCE ONLY** — `apps/desktop/src/shell.rs` và `panels/{timeline,preview,browser,inspector}.rs` cho thấy cách chia vùng làm việc. Các panel là struct không có trường dữ liệu. Chưa thấy mô hình track/clip, timeline store, undo/redo, danh mục asset hay playback trong các panel này.
- **ADAPT** — `apps/web/src/components/ui/button.tsx` minh họa tổ chức biến thể React/Tailwind. Nếu cần có thể áp dụng cách tổ chức, lưu ý phụ thuộc Base UI, class-variance-authority và alias nội bộ.
- **NOT SUITABLE** — Nhúng shell GPUI 0.2.2 (Cargo.toml) vào React/Tauri sẽ kéo theo một hệ UI khác. `crates/media/setup/{setup.ts,ffmpeg.json}` chỉ phục vụ thiết lập FFmpeg. Chưa có pipeline render có thể dùng ngay.

## OpenTimelineIO — 8d601ce

LICENSE.txt dùng Apache-2.0. Khi phân phối cần xem NOTICE.txt, giữ thông báo áp dụng, kèm giấy phép và đánh dấu file đã sửa. Kiểm tra riêng license dependency.

- **USE DIRECTLY** — Định dạng trao đổi `.otio` và API đọc/ghi chính thức trong `src/opentimelineio/{serialization,deserialization}.h` là ứng viên dùng qua adapter C++ nếu cần tương tác với phần mềm dựng khác. Cần cầu nối FFI hoặc tiến trình riêng cho Rust. Chưa kiểm chứng build liên kết.
- **ADAPT** — Trong `src/opentimelineio/`, đối chiếu `timeline.h` → `stack.h` (các lớp song song) → `track.h` (thứ tự thời gian) → `clip.h`, `gap.h`, `transition.h`. Dùng `src/opentime/rationalTime.h` và `timeRange.h` làm mẫu biểu diễn giá trị kèm tốc độ và khoảng thời gian để tránh làm tròn sớm.
- **REFERENCE ONLY** — `mediaReference.h`, `externalReference.h`, `missingReference.h` gợi ý tách tham chiếu khỏi file và giữ clip khi mất nguồn. `composition.h` và `trackAlgorithm.h` hữu ích khi đối chiếu phép chỉnh sửa. React có thể nhận dữ liệu hiển thị qua Tauri, còn Rust quản lý thay đổi theo Project.
- **NOT SUITABLE** — Mô hình trao đổi thiếu trạng thái chọn, lịch sử undo/redo, quản lý kho asset, giải mã, playback và render video. Không đưa OTIO vào core ở V4.01. CMakeLists.txt và .gitmodules liệt kê RapidJSON, Imath, minizip-ng và pybind11 cho phần binding Python. Đánh giá chi phí đóng gói theo tính năng cần dùng trước khi tích hợp.
