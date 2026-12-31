# M01.02D · Codex Windows · OCR, ASR và TTS cục bộ

## Phạm vi một vòng

Đọc AGENTS.md, docs/product/PRODUCT.md và REPORT-M01.02D.md. Đối chiếu quy tắc mốc ở M01.02C. Kiểm tra trạng thái và diff trước khi sửa. Dùng PowerShell 7 trên Windows. Làm trong docs/milestones/M01/M01.02D/. Không sửa ứng dụng, V3, nguồn tham khảo, bằng chứng cũ hoặc media gốc. Không commit, push. Không cần Claude Web.

Mục tiêu là chọn ứng viên cho lần tích hợp đầu, xác định có thể dùng lại gì từ Voice Engine cũ và chốt dữ liệu worker cần trả. Chưa cần xây dựng hệ thống plugin hoặc cài mọi engine để so sánh.

## A. Kiểm kê và chuẩn bị

- Kiểm tra công cụ thực có trên máy, gồm FFmpeg, Subtitle Edit, engine OCR, Whisper, Python, GPU và model đã cài ở vị trí dự án hoặc đã cấu hình. Không quét toàn ổ đĩa. Xác định đúng model đa ngôn ngữ, ngôn ngữ zh, phiên bản, backend, quyền sử dụng, chế độ offline và dependency. Không tự tải model lớn, cài toàn hệ thống, đăng nhập, gọi endpoint từ xa, gửi media đi hoặc dùng tín dụng.
- Tìm code Voice trong nguồn V2/V3 có sẵn chỉ đọc theo đường dẫn PO đã cung cấp. Tìm @cueflow/voice, provider, hàng đợi, cache, kiểm thử, chỗ nhận WAV và chỗ gọi mạng. Không in bí mật. Nếu không thấy, ghi BLOCKED cùng đường dẫn cần PO chỉ rõ, tiếp tục phần còn lại. Không suy luận từ tên CapCut rằng tổng hợp chạy offline.
- Thử python scripts/recovery.py. Script OCR và voice của Linux dùng để tham khảo, không bắt buộc cài lại trên Windows. Tạo scripts/windows/ và evidence/windows/ khi có đầu ra. Dữ liệu tạm trên ổ E ngoài repo.
- Dùng một đoạn 60–120 giây tiếng Trung gắn cứng đã được PO cho phép, kèm lời tách đồng bộ nếu có. Ghi gốc thời gian, ROI và tốc độ. Nếu chỉ có tiếng trộn, ghi thành điều kiện khác. Chọn các tình huống nền sáng, đổi câu nhanh, tên riêng, lời không có chữ và chữ không có lời. Không đưa nội dung riêng lên Git.

## B. Phép đo

1. OCR. Dùng cùng PTS, ảnh và ROI cho hai cấu hình của cùng engine khi khả dụng. Với RapidOCR thử mặc định và det_limit_side_len=128, giữ các thông số khác như nhau. Không ép giá trị này lên engine khác. Tách lỗi lấy mẫu, phát hiện vùng chữ và đọc sai. Ghi riêng ảnh rỗng, câu ngắn bị lỡ, đoạn tách/gộp. Đề xuất cách tìm lại biên bằng PTS gần thay đổi, không tính mốc từ số frame chia fps trung bình.
2. ASR. Dùng whisper.cpp hoặc faster-whisper đã có. Cùng nguồn lời, tốc độ 1×, giữ ngôn ngữ gốc, không dịch. Ghi tham số VAD, loại model, lượng tử hóa và đơn vị timestamp. Nếu có hai backend tương đương, đối chiếu trên cùng dữ liệu. Nếu thiếu engine nhưng có SRT, kiểm tra nhập SRT riêng, không ghi ASR PASS. Phân biệt audio im lặng với lỗi engine hoặc JSON.
3. Kiểm định. Giữ hai nguồn riêng. Thử quan hệ 1–n, n–1, thiếu một nguồn, lời lặp, câu vượt điểm chia. Chỉ chấm CER khi có văn bản đã được người đọc kiểm chứng riêng cho từng nguồn. Không dùng ASR làm đáp án OCR hoặc ngược lại. Ghi chính sách chuẩn hóa, tổng khoảng cách chỉnh sửa chia tổng ký tự tham chiếu, số câu sót/thừa và sai số đầu/cuối trên cặp khớp. Nếu không có chuẩn, ghi NOT TESTED cho độ chính xác và bàn giao danh sách mốc cần PO rà cục bộ.
4. Voice. Với engine offline đã xác minh, thử năm câu ngắn/dài từ dữ liệu tự soạn. Đo số mẫu giải mã, sample rate, thời lượng gồm im lặng, thời lượng mục tiêu, phần vượt và lỗi. Giữ nguyên Visual, Voice và audio gốc. Nếu thiếu engine, thay bằng WAV cục bộ để thử logic tràn khung, không coi là xác nhận engine. Chỉ rõ phần nào của engine cũ dùng lại được, phần nào phụ thuộc mạng.
5. Phục hồi. Nếu có worker thật, thử tạm dừng giữa chừng, mở lại và kiểm tra không trùng kết quả. Nếu chưa có, chỉ báo kết quả mô hình SQLite. Không mô phỏng thành công việc dừng tiến trình.
6. Hiệu năng. Ghi thời gian nạp và thời gian xử lý riêng, RTF = giây xử lý / giây nguồn, đỉnh RAM tiến trình, VRAM nền và đỉnh lấy mẫu kèm chu kỳ đo. Thử tuần tự trước. Không suy ra mức dùng GPU của một worker từ toàn bộ VRAM hệ thống. Không chạy thêm vòng tối ưu ngoài phạm vi.

## C. Bàn giao

Tạo REPORT-M01.02D-WINDOWS.md với bảng PASS, FAIL, BLOCKED, NOT TESTED, phiên bản, lệnh tái hiện, điều kiện đo, giới hạn, đề xuất và vấn đề cần PO quyết định. Tách số liệu OCR, ASR, TTS, mô phỏng và worker thật. CSV chỉ chứa ID ẩn danh, cấu hình, số đo và trạng thái. Không commit raw SRT, nội dung thoại thật, đường dẫn cá nhân, model hay binary.

Chạy pnpm verify và kiểm tra các bước bị bỏ qua nếu dừng sớm. Không sửa tài liệu cũ ngoài phạm vi. Kiểm tra diff và file mới. Không tự chuyển sang M01.02E.
