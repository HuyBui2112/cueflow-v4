# CueFlow V4 — Phạm vi sản phẩm

M01.01 · Bản 0.1 · 31/12/2026

Mục tiêu đầu tiên là hoàn thành một đoạn Vietsub từ video có phụ đề tiếng Trung gắn cứng, sửa được từng câu, xuất phụ đề và văn bản lời đọc mà không cần xuất video trung gian giữa các studio.

## 1. Sáu quyết định đã xác nhận

| Mã  | Quyết định                                                    | Hệ quả cho sản phẩm                                                                                                               |
| --- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1B  | Dùng cá nhân trước, có thể thương mại hóa sau                 | Theo dõi nguồn, phiên bản và giấy phép của thư viện, bộ mã hóa và mô hình trước khi phân phối. Chưa cần tài khoản hay thanh toán. |
| 2C  | Database thư viện chung và database riêng từng dự án          | Thư viện quản lý danh sách và vị trí dự án. Mỗi dự án giữ tài liệu, timeline, tài nguyên, quy trình và tiến độ riêng.             |
| 3B  | Chỉ tham chiếu tệp nguồn                                      | Nhập media không tạo bản sao và không có tùy chọn sao chép khi nhập. Cache, proxy và đầu ra phải được phân biệt với nguồn.        |
| 4B  | Hướng đến nhóm thao tác dựng phổ biến của CapCut Desktop      | Hỗ trợ nhiều track, video, ảnh, âm thanh và phụ đề. Các tính năng cụ thể sẽ được chốt theo từng đợt.                              |
| 5   | Có hỗ trợ plugin                                              | Thiết kế cơ chế plugin ở giai đoạn sau.                                                                                           |
| 6C  | Ưu tiên đưa Vietsub vào dùng sớm trên nền tảng có thể mở rộng | Kiểm chứng luồng xuyên studio trước khi hoàn thiện toàn bộ hiệu ứng, Remotion và tự động hóa.                                     |

## 2. Những nguyên tắc đã thống nhất từ các vòng trước

- Mở CueFlow vào Workspace. Có thể tạo, xem, đổi thông tin và xóa dự án. Mỗi dự án mới bắt đầu trống. Chỉ mở một dự án tại một thời điểm.
- Trong dự án, mỗi studio có tab riêng và có thể mở nhiều tài liệu. Kho media dùng chung cho video, ảnh, âm thanh, SRT và bản dựng chưa xuất. Một tài nguyên có thể xuất hiện ở nhiều tài liệu.
- Video Editor lưu bản dựng để Subtitle Studio dùng trực tiếp. Subtitle Studio phụ trách OCR và ASR cục bộ. Tạm hoãn tổng hợp giọng nói (TTS) cho đến khi Voice Engine sẵn sàng.
- Workflow Studio điều phối ở cấp dự án. Cấu hình AI Agents và MCP dùng chung trong Cài đặt. Hướng dẫn riêng theo workflow thuộc dự án.
- Khi đóng không gian làm việc, các tác vụ phải tạm dừng. Cần thiết kế cách lưu tiến độ cho worker không hỗ trợ dừng giữa một đoạn.
- V4.4 chỉ định hướng bố cục và phong cách. Không suy ra quy tắc nghiệp vụ từ nút bấm, dữ liệu mẫu hay hành vi mô phỏng. Yêu cầu mới nhất được chủ sản phẩm xác nhận được ưu tiên. Ghi lại thay đổi và cập nhật kiểm thử liên quan ngay cả sau nghiệm thu.

### Project và Asset Library

Ngày 01/01/2027, PO đã duyệt [P1–P5](../architecture/project-asset-library.md#7-quyết-định-đã-duyệt) về lưu trữ Project, thư viện dùng chung, phân loại cache, liên kết lại hoặc thay nguồn và bảo vệ dữ liệu khi xóa Project.

### Đơn vị làm việc và vai trò của Video Editor

Ngày 01/01/2027, PO đã duyệt [E1–E6](../architecture/video-editor.md#7-quyết-định-đã-duyệt) về bản dựng độc lập, thứ tự lớp, dồn đoạn, ánh xạ thời gian, nguồn nhận dạng và cập nhật phiên bản giữa các Studio.

Trong quy trình Vietsub, người dùng tổ chức công việc theo **đoạn dựng**. Đây là phần nội dung người dùng chọn xử lý cùng nhau, có thể dài một phần tập, trọn một tập hoặc trải qua nhiều tập. Người dùng quyết định điểm cắt theo mạch cảnh và hội thoại. Khoảng 20–30 phút là thói quen làm việc của PO, không phải giới hạn thời lượng hay quy tắc chia tự động.

Một dự án có thể kết hợp video tổng hợp và các tập lẻ phát hành sau đó. Người dùng có thể chia video dài thành nhiều đoạn, bỏ intro rồi nối các tập ngắn, hoặc xử lý ngay một tập mới dù chỉ dài vài phút. Không suy ra số tập từ thời lượng hay số tệp.

Video Editor hoạt động độc lập. Người dùng có thể cắt ghép, chỉnh tốc độ, xử lý hình và tiếng trước khi làm phụ đề, chuyển bản dựng trực tiếp sang Subtitle Studio rồi tiếp tục hoàn thiện video trong Video Editor. Việc dựng video không yêu cầu tạo phụ đề. Cách tổ chức này cũng phù hợp với hướng mở rộng sang dựng video do AI tạo hoặc kết hợp lời đọc tổng hợp sau này.

### Subtitle Studio

Ngày 01/01/2027, PO đã duyệt [S1–S6](../architecture/subtitle-studio.md#7-quyết-định-đã-duyệt). Giữ từng lần nhận và nguyên văn SRT, đối chiếu nhiều–nhiều, mặc định dùng OCR và cho chọn ASR. Visual và Voice dùng chung lời đã duyệt, có thể chia cue độc lập và liên kết từng cặp mốc đầu. Theo dõi tiến độ theo đơn vị lời và bằng chứng chưa xử lý. Duyệt theo phiên bản, phân biệt bản nháp với bản hoàn tất và cho chọn gốc thời gian khi nhập, xuất.

### Quy tắc dùng chung sau phản biện

Ngày 02/01/2027, PO duyệt thêm [K1–K4](../architecture/knowledge-context.md), [I1–I4](../architecture/studio-integration.md), [R1–R5](../architecture/revision-recovery.md), [W1–W5](../architecture/workflow-execution.md) cùng [A1–A6](../architecture/data-model.md#6-quyết-định-sau-phản-biện). Phạm vi là hành vi nghiệp vụ trước ERD. Các ví dụ thuộc tính, công cụ lưu trữ và ngưỡng hiệu năng chưa phải quyết định triển khai.

- Giữ đúng góc nhìn và mốc tiết lộ khi dịch. Chỉ cập nhật phần thực sự chịu ảnh hưởng khi nguồn, bản dựng hoặc tri thức thay đổi.
- Bảo vệ tệp dùng chung. Tách hoàn tác trong tài liệu, mốc nghiệp vụ và sao lưu. Chỉ một phiên có quyền ghi Project.
- Chốt phạm vi khi bắt đầu công việc. Ghi cấu hình thực dùng. Phân biệt việc máy đã xử lý xong với việc tài liệu đã nhận và người dùng đã duyệt. Không tiếp tục job đã yêu cầu hủy khi mở lại workspace.

## 3. Đề xuất cho bản Vietsub đầu tiên

Tích hợp hai chức năng **OCR burned-in subtitles** và **Speech to text** từ mã nguồn [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) vào bước OCR/ASR. Giữ phương thức hoạt động, model và tùy chọn cấu hình của Subtitle Edit. Chỉ điều chỉnh giao diện, cách khởi chạy và trao đổi dữ liệu với CueFlow. Giữ khả năng nhập SRT riêng cho từng track.

| Bước      | Việc người dùng làm                                | Kết quả cần kiểm tra                                                                                            |
| --------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Chuẩn bị  | Liên kết video, lời gốc và nhạc nền đã tách        | Giữ nguyên nguồn, waveform lấy từ lời gốc.                                                                      |
| Dựng      | Cắt, ghép hai đoạn, tắt tiếng video và lưu vào kho | Mở lại đúng thứ tự và thời gian trong Subtitle Studio, không cần MP4 trung gian.                                |
| OCR / ASR | Đọc chữ trên hình và nhận dạng lời nói             | Hai track có mốc độc lập. Giữ được cả câu chỉ có ở một nguồn.                                                   |
| Kiểm định | Nghe lại, đối chiếu hình và sửa câu gốc            | Bảo toàn hai kết quả nhận dạng để tra lại. Cho phép xử lý một câu bị tách thành nhiều đoạn.                     |
| Dịch      | Viết bản tiếng Việt dựa trên câu đã kiểm định      | Xem lại được câu gốc. Có thể dịch thủ công khi chưa cấu hình AI.                                                |
| Duyệt     | Chấp nhận hoặc trả câu về để sửa                   | Biết câu nào còn chờ và lý do trả lại.                                                                          |
| Biên tập  | Chỉnh thời gian, lời hiển thị và lời đọc           | Xuất riêng Visual.srt và Voice.srt. Khi liên kết mốc đầu, sửa Voice cập nhật Visual, không ghi đè OCR hoặc ASR. |

Đợt sau có thể mở rộng hiệu ứng, chuyển cảnh, keyframe, Remotion, quản lý plugin và tự động hóa. Chưa chốt phạm vi chi tiết của các tính năng này.

## 4. Các tình huống cần kiểm thử trước khi mở rộng

1. Nhập cùng một video 20 GB và dùng ở hai studio. Không xuất hiện bản sao nguồn. Gỡ tham chiếu không xóa tệp gốc.
2. Đổi tên hoặc tháo ổ chứa nguồn. Dự án vẫn mở được và chỉ rõ tài nguyên bị thiếu. Khi liên kết lại đúng tệp, mọi vị trí sử dụng được khôi phục. Không tự thay thế bằng tệp trùng tên.
3. Di chuyển riêng thư mục dự án. Đăng ký lại vào thư viện và kiểm tra liên kết ngoài. Database dự án không mang theo media nguồn.
4. Đóng khi đang nhận dạng. Mở lại và tiếp tục từ điểm đã lưu, không tạo câu trùng hoặc chạy ngầm sau khi đóng.
5. Kiểm tra cùng đoạn cắt ở tốc độ 0,8×, 1× và 1,25×, gồm video có tốc độ khung hình biến đổi. Đo sai lệch giữa preview, SRT và bản xuất. Ghi số đo trước khi chốt ngưỡng.
6. Sửa bản dựng đã dùng làm phụ đề. Theo E6, giữ phụ đề trên phiên bản đã dùng, cho xem ảnh hưởng và chỉ cập nhật sau khi người dùng xác nhận.

## 5. M01.02 — Khảo sát ban đầu

Các ứng viên dưới đây chưa được chọn làm phụ thuộc. Đánh giá bằng cùng dữ liệu trên Windows, RAM 16 GB, RTX 4050 Laptop 6 GB. Chưa có kết quả đo.

| Ứng viên và tài liệu gốc                                           | Câu hỏi cần kiểm chứng                                                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MLT](https://www.mltframework.org/)                               | Dựng nhiều track, tua và xuất cùng một timeline có giữ đồng bộ khi thay đổi tốc độ không? So với phương án tự điều phối FFmpeg về thời gian tích hợp và khả năng kiểm soát mốc. |
| [OpenTimelineIO](https://opentimelineio.readthedocs.io/en/latest/) | Tham khảo cách tách clip, khoảng thời gian và nguồn ngoài. Thử lưu rồi đọc lại hai clip cùng tham chiếu một tệp. Không dùng làm trình phát.                                     |

### Thử nghiệm kỹ thuật đầu tiên đề xuất

Liên kết một video và một tệp lời gốc, ghép hai đoạn không liền nhau rồi lưu bản dựng. Mở bản dựng trong Subtitle Studio, đặt ba câu SRT quanh điểm nối và kiểm tra sau khi đóng mở lại. Lặp lại ở ba tốc độ trong mục 4. Ghi nhận độ lệch từng mốc, thời gian tua, RAM, VRAM và dung lượng tệp phát sinh. Dùng kết quả để quyết định hướng Media Engine trước khi đầu tư vào giao diện chi tiết.
