# M01.02C · Codex Windows · Kiểm chứng preview

Mục tiêu là xác định đường hiển thị khả thi và đo độ trễ thật trên laptop Windows. Chỉ làm một vòng thử độc lập, chưa xây dựng editor. Claude Web không cần tham gia.

## Phạm vi

Đọc AGENTS.md, docs/product/PRODUCT.md, docs/milestones/M01/M01.02B/REPORT-M01.02B.md và REPORT-M01.02C.md cùng thư mục này. Dùng PowerShell 7. Xem git status và git diff trước khi sửa. Bảo toàn thay đổi của người dùng. Lưu script mới trong scripts/windows/, số liệu trong evidence/windows/ và báo cáo REPORT-M01.02C-WINDOWS.md tại M01.02C. Giữ nguyên dữ liệu Linux và M01.02B. Tách thư mục chạy tạm trên ổ E khỏi Git. Không thay đổi ứng dụng, cài toàn hệ thống, đưa media riêng lên mạng hoặc commit/push. Chỉ dùng công cụ có sẵn hoặc phụ thuộc cục bộ được phép theo repo.

## Thực hiện theo thứ tự

1. Chạy python scripts/timing.py từ M01.02C. Đối chiếu 72 dòng, 15 biên, sai số tổng mẫu. Nếu sẵn PyAV, chạy thêm scripts/seek.py và lưu CSV riêng cho Windows. Thiếu PyAV không chặn phần sau.
2. Tạo mẫu preview độc lập, ưu tiên Tauri 2/WebView2 sử dụng dependency đã có. Nếu không thực hiện được, thử Edge độc lập, ghi rõ môi trường thay thế. Dùng nguồn tự tạo có số khung hoặc mã màu nhận diện được, PTS đã biết và xung âm. Thêm một nguồn Vietsub nếu có. Đo seek trong phiên mở. Không spawn FFmpeg cho từng bước kéo chuột.
3. Thực hiện 5 lượt làm nóng, 30 đích rải đều và ngẫu nhiên có seed. Kéo nhanh 10 chuỗi, mỗi chuỗi 20 đích cách nhau khoảng 16 ms rồi thả. Ghi thời điểm yêu cầu, thời điểm khung đúng được chuyển đến compositor, PTS thực và đích, số khung cũ xuất hiện sau kết quả mới. Với HTMLVideoElement dùng requestVideoFrameCallback và mediaTime khi hỗ trợ. Đăng ký trước seek, có timeout. Sự kiện seeked không đủ chứng minh đã trình bày. Đích cùng khung cần ghi riêng. Không dùng kết quả decoder để điền số đo giao diện.
4. Thử bản dựng tham chiếu hai khoảng [13,4013) và [7973,11973) ms trên nguồn VFR của B hoặc nguồn tương đương có PTS đã lưu. Phát xuyên điểm nối 3 lần ở 1×. Nếu có thể, thêm 0,8× và 1,25×. Hiển thị cue từ join-*.srt. Không render trước toàn timeline để thay cho preview. Khi chưa có bộ ghép, ghi rõ giới hạn. Kiểm tra riêng trường hợp thả trước, tại và sau biên. Nếu đo tiếng qua Web Audio, ghi vị trí phép đo. Không suy ra thời điểm loa phát từ currentTime. Thử pause, đổi tài liệu và đóng khi đang seek để phát hiện callback cũ.
5. Ghi P50, P95, số lượng, timeout, đích sai, độ lệch từng mốc, khung bỏ, bộ nhớ khi có thể. Báo cáo timeout riêng, không xóa lần lỗi. Mốc khảo sát ban đầu là P95 từ nhả chuột tới khung đúng ≤150 ms sau làm nóng trên mẫu 720p và không có kết quả cũ ghi đè sau khi thả. Mốc 150 ms chỉ để so sánh, chưa phải tiêu chuẩn PO. Nếu thiếu phần cứng hoặc API, chuyển phần đó sang BLOCKED hoặc NOT TESTED và hoàn thành phép đo còn lại.

## Bàn giao

Báo cáo ghi phiên bản, cấu hình, lệnh chạy, độ phân giải, codec, nguồn thời gian, CSV từng lượt, log đã ẩn đường dẫn cá nhân và trạng thái PASS/FAIL/BLOCKED/NOT TESTED. Phân biệt decode, compositor và âm thực tế. Đề xuất giữ WebView2 hay cần thử bề mặt native dựa trên số liệu. Nếu dữ liệu chưa đủ, nêu đúng phép đo còn thiếu. Không mở thêm vòng tối ưu tự động.

Chạy pnpm verify theo AGENTS.md và kiểm tra diff. Nếu Prettier báo lỗi ở tài liệu cũ, liệt kê riêng. Không sửa tài liệu ngoài phạm vi để làm xanh kết quả. Không đưa output/, binary, cache hay media vào Git.
