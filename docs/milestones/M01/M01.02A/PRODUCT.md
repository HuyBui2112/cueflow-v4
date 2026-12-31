# CueFlow V4 — Phạm vi sản phẩm

M01.01 · Bản 0.1 · 31/12/2026

Mục tiêu đầu tiên là hoàn thành một đoạn Vietsub từ video có phụ đề tiếng Trung gắn cứng, sửa được từng câu, tạo lời đọc và xuất kết quả mà không cần xuất video trung gian giữa các studio.

## 1. Sáu quyết định đã xác nhận

| Mã | Quyết định | Hệ quả cho sản phẩm |
|---|---|---|
| 1B | Dùng cá nhân trước, có thể thương mại hóa sau | Theo dõi nguồn, phiên bản và giấy phép của thư viện, bộ mã hóa và mô hình trước khi phân phối. Chưa cần tài khoản hay thanh toán. |
| 2C | Database thư viện chung và database riêng từng dự án | Thư viện quản lý danh sách và vị trí dự án. Mỗi dự án giữ tài liệu, timeline, tài nguyên, quy trình và tiến độ riêng. |
| 3B | Chỉ tham chiếu tệp nguồn | Nhập media không tạo bản sao và không có tùy chọn sao chép khi nhập. Cache, proxy và đầu ra phải được phân biệt với nguồn. |
| 4B | Hướng đến nhóm thao tác dựng phổ biến của CapCut Desktop | Hỗ trợ nhiều track, video, ảnh, âm thanh và phụ đề. Các tính năng cụ thể sẽ được chốt theo từng đợt. |
| 5 | Có hỗ trợ plugin | Dự kiến thử thay một worker nhận dạng trước khi thiết kế cơ chế cài đặt plugin rộng hơn. |
| 6C | Ưu tiên đưa Vietsub vào dùng sớm trên nền tảng có thể mở rộng | Kiểm chứng luồng xuyên studio trước khi hoàn thiện toàn bộ hiệu ứng, Remotion và tự động hóa. |

## 2. Những nguyên tắc đã thống nhất từ các vòng trước

- Mở CueFlow vào Workspace. Có thể tạo, xem, đổi thông tin và xóa dự án. Mỗi dự án mới bắt đầu trống. Chỉ mở một dự án tại một thời điểm.
- Trong dự án, mỗi studio có tab riêng và có thể mở nhiều tài liệu. Kho media dùng chung cho video, ảnh, âm thanh, SRT và bản dựng chưa xuất. Một tài nguyên có thể xuất hiện ở nhiều tài liệu.
- Video Editor lưu bản dựng để Subtitle Studio dùng trực tiếp. Subtitle Studio phụ trách OCR và ASR cục bộ. Voice Studio nhận SRT hoặc lời nhập riêng và phụ trách TTS cục bộ.
- Workflow Studio điều phối ở cấp dự án. Cấu hình AI Agents và MCP dùng chung trong Cài đặt. Hướng dẫn riêng theo workflow thuộc dự án.
- Khi đóng không gian làm việc, các tác vụ phải tạm dừng. Cần thiết kế cách lưu tiến độ cho worker không hỗ trợ dừng giữa một đoạn.
- V4.4 chỉ định hướng bố cục và phong cách. Không suy ra quy tắc nghiệp vụ từ nút bấm, dữ liệu mẫu hay hành vi mô phỏng. Yêu cầu mới nhất được chủ sản phẩm xác nhận được ưu tiên. Ghi lại thay đổi và cập nhật kiểm thử liên quan ngay cả sau nghiệm thu.

## 3. Đề xuất cho bản Vietsub đầu tiên

Dùng một đoạn thật có giọng nói, nhạc nền, chữ gắn cứng và ít nhất một câu OCR khác ASR. Bắt đầu bằng nhập SRT sẵn có để kiểm tra trọn luồng trong lúc phát triển worker. Nghiệm thu nhận dạng cục bộ riêng trước khi coi luồng tự động đã hoàn thành.

| Bước | Việc người dùng làm | Kết quả cần kiểm tra |
|---|---|---|
| Chuẩn bị | Liên kết video, lời gốc và nhạc nền đã tách | Giữ nguyên nguồn, waveform lấy từ lời gốc. |
| Dựng | Cắt, ghép hai đoạn, tắt tiếng video và lưu vào kho | Mở lại đúng thứ tự và thời gian trong Subtitle Studio, không cần MP4 trung gian. |
| OCR / ASR | Đọc chữ trên hình và nhận dạng lời nói | Hai track có mốc độc lập. Giữ được cả câu chỉ có ở một nguồn. |
| Kiểm định | Nghe lại, đối chiếu hình và sửa câu gốc | Bảo toàn hai kết quả nhận dạng để tra lại. Cho phép xử lý một câu bị tách thành nhiều đoạn. |
| Dịch | Viết bản tiếng Việt dựa trên câu đã kiểm định | Xem lại được câu gốc. Có thể dịch thủ công khi chưa cấu hình AI. |
| Duyệt | Chấp nhận hoặc trả câu về để sửa | Biết câu nào còn chờ và lý do trả lại. |
| Biên tập | Chỉnh thời gian, lời hiển thị và lời đọc | Xuất riêng Visual.srt và Voice.srt. Khi liên kết mốc đầu, sửa Voice cập nhật Visual, không ghi đè OCR hoặc ASR. |
| Lời đọc và xuất | Mở Voice.srt trong Voice Studio, tạo giọng và ghép với nền | Kiểm tra đồng bộ ở đầu, giữa, cuối đoạn. Không để lọt lời gốc khi đã tắt. |

Đợt sau có thể mở rộng hiệu ứng, chuyển cảnh, keyframe, Remotion, quản lý plugin và tự động hóa. Chưa chốt phạm vi chi tiết của các tính năng này.

## 4. Các tình huống cần kiểm thử trước khi mở rộng

1. Nhập cùng một video 20 GB và dùng ở hai studio. Không xuất hiện bản sao nguồn. Gỡ tham chiếu không xóa tệp gốc.
2. Đổi tên hoặc tháo ổ chứa nguồn. Dự án vẫn mở được và chỉ rõ tài nguyên bị thiếu. Khi liên kết lại đúng tệp, mọi vị trí sử dụng được khôi phục. Không tự thay thế bằng tệp trùng tên.
3. Di chuyển riêng thư mục dự án. Đăng ký lại vào thư viện và kiểm tra liên kết ngoài. Database dự án không mang theo media nguồn.
4. Đóng khi đang nhận dạng. Mở lại và tiếp tục từ điểm đã lưu, không tạo câu trùng hoặc chạy ngầm sau khi đóng.
5. Kiểm tra cùng đoạn cắt ở tốc độ 0,8×, 1× và 1,25×, gồm video có tốc độ khung hình biến đổi. Đo sai lệch giữa preview, SRT và bản xuất. Ghi số đo trước khi chốt ngưỡng.
6. Sửa bản dựng đã dùng làm phụ đề. Cần thống nhất cách cập nhật phiên bản trước khi viết chức năng này. Đề xuất giữ bản đã dùng cho tới khi người dùng chọn cập nhật.

## 5. M01.02 — Khảo sát ban đầu

Các ứng viên dưới đây chưa được chọn làm phụ thuộc. Đánh giá bằng cùng dữ liệu trên Windows, RAM 16 GB, RTX 4050 Laptop 6 GB. Chưa có kết quả đo.

| Ứng viên và tài liệu gốc | Câu hỏi cần kiểm chứng |
|---|---|
| [MLT](https://www.mltframework.org/) | Dựng nhiều track, tua và xuất cùng một timeline có giữ đồng bộ khi thay đổi tốc độ không? So với phương án tự điều phối FFmpeg về thời gian tích hợp và khả năng kiểm soát mốc. |
| [OpenTimelineIO](https://opentimelineio.readthedocs.io/en/latest/) | Tham khảo cách tách clip, khoảng thời gian và nguồn ngoài. Thử lưu rồi đọc lại hai clip cùng tham chiếu một tệp. Không dùng làm trình phát. |
| [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) | Khảo sát cách ghép OCR, nhận dạng giọng nói và sửa lỗi. Kiểm tra ranh giới phụ thuộc, giấy phép và khả năng chạy riêng trước khi quyết định tái sử dụng mã. |
| [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) và [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | Thử hai worker độc lập trên cùng đoạn. Đo lỗi chữ, câu sót, mốc lệch, thời gian và bộ nhớ. Tách lỗi chọn vùng hình khỏi lỗi nhận dạng. |

### Thử nghiệm kỹ thuật đầu tiên đề xuất

Liên kết một video và một tệp lời gốc, ghép hai đoạn không liền nhau rồi lưu bản dựng. Mở bản dựng trong Subtitle Studio, đặt ba câu SRT quanh điểm nối và kiểm tra sau khi đóng mở lại. Lặp lại ở ba tốc độ trong mục 4. Ghi nhận độ lệch từng mốc, thời gian tua, RAM, VRAM và dung lượng tệp phát sinh. Dùng kết quả để quyết định hướng Media Engine trước khi đầu tư vào giao diện chi tiết.
