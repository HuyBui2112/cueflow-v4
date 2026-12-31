# Giao Codex · M01.02B · Thử nghiệm trên Windows

Đọc [PRODUCT.md](../../../product/PRODUCT.md), [README.md](../M01.02A/README.md), [test.py](../M01.02A/test.py) và [evidence](../M01.02A/evidence/) trước. Chỉ làm trong thư mục thử nghiệm độc lập trên ổ E. Không thay đổi code ứng dụng, media gốc hoặc cài toàn hệ thống. Ghi lại phiên bản công cụ và thành phần thiếu. Không tải video cá nhân lên mạng.

1. Chạy lại test.py và lưu cả stderr. Nếu thiếu melt, tách riêng nhánh FFmpeg và ghi rõ phần bỏ qua. Kiểm tra đủ 18 mốc khi có hai engine. Điều tra cảnh báo MLT với PCM và container khác, giữ log trước và sau.
2. Mở rộng bộ thử bằng video có timestamp biến thiên và âm thanh 44,1/48 kHz. Thử tốc độ 0,8×, 1×, 1,25×. Đặt thêm điểm cắt lệch biên frame và thử giữ cao độ. Dùng PTS nguồn và số hữu tỉ làm chuẩn. Ghi quy tắc làm tròn, không giả định VFR có fps cố định.
3. Lưu hai đoạn bằng tham chiếu đường dẫn và khoảng thời gian, đóng rồi mở lại. So sánh mốc SRT dự kiến với hình và tiếng thực tế quanh điểm nối. Với preview, tua ngẫu nhiên và phát xuyên điểm nối. Nếu chưa có trình preview thì đánh dấu chưa đo.
4. Đo trên máy thực với một đoạn Vietsub, sau đó một nguồn dài nếu có. Ghi RAM, VRAM, dung lượng tạm, thời gian tua và sai lệch đầu/giữa/cuối. Chỉ cần nguồn hình và lời gốc đồng bộ cho phần này.
5. Trả báo cáo, lệnh tái hiện, số đo CSV, log và danh sách lỗi chưa giải quyết. Tách kết quả đo khỏi đề xuất chọn engine. Không đánh dấu đạt nếu chỉ có mã thoát 0. Không mở rộng sang UI, OCR hay TTS trong bài thử này.
