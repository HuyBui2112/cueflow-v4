# CueFlow V4.4

Mở index.html bằng Chrome hoặc Edge trên máy tính. Mọi tệp đều cục bộ, không cần máy chủ.

## Dùng thử

1. Bấm thẻ dự án để mở. Mở menu ••• trên thẻ để đánh dấu, đổi tên, xóa hoặc xem thư mục. Khi đổi tên, Enter để lưu, Esc để hủy. Trong Thư mục có nút lưu JSON. Menu Sắp xếp có lọc đánh dấu, thùng rác và mở JSON. Mở thư mục tạo dự án mới từ các tệp media được chọn.
2. Trong Video Editor, nhấn + cạnh ô tìm kiếm để nhập tệp. Bấm thumbnail để nối vào track hoặc kéo thả đến thời điểm muốn chèn. Tệp SRT giữ thời gian gốc. Để tạo bản dựng mới, bấm + cạnh tab tài liệu.
3. Bấm clip trên timeline để mở đúng bảng thuộc tính bên phải. Chọn tab ngang để đổi nhóm công cụ. Track V2 dành cho ảnh, V1 cho video. Lời gốc và Nhạc nền dùng chung bảng âm thanh. Dùng biểu tượng phụ đề để viết câu mới.
4. Kéo thân để di chuyển, kéo cạnh để chỉnh thời lượng. Space phát hoặc dừng, S tách, Delete xóa, phím trái/phải tua một khung ở 30 fps. Ctrl+C/V sao chép giữa tài liệu cùng studio, Ctrl+Z/Y hoàn tác và làm lại trong tab hiện tại.
5. Nút SRT tải phụ đề, không chứa kiểu chữ. Lưu vào kho giữ bản dựng và thông số. Mở từ kho để dùng ở studio khác. Các màn hình 56 thao tác dùng dữ liệu minh họa.

## Cài đặt và studio

Mở biểu tượng bánh răng để vào Cài đặt. Chọn mục ở thanh bên trái. Cấu hình tự lưu trên trình duyệt. Nút Quay lại hoặc phím Esc đưa bạn về studio trước đó.

Năm studio dùng kho media ở trái, vùng xem trước ở giữa, tab thuộc tính ở phải và timeline phía dưới. Workflow dùng vùng giữa để xem thứ tự các bước. Trong Video Editor, bấm clip để đổi nhóm thuộc tính tương ứng. Các tab chạy thử dịch vụ dùng dữ liệu minh họa.

## Giới hạn

Trạng thái dùng localStorage. Xuất JSON để sao lưu. JSON không nhúng media. Nhập lại tệp cùng tên và kích thước sau khi tải lại trang. Chỉ mở JSON của mình.

Khung xem trước 16:9 dùng tọa độ thiết kế 1920 × 1080. Phông chữ phụ thuộc máy. Lớp cùng track chồng nhau ưu tiên clip thêm sau. Tách tiếng tạo track tham chiếu từ video. Waveform mẫu có sẵn. Với âm thanh nhập vào track Lời gốc, thử tính waveform cho tệp tối đa 32 MiB và 15 phút. Định dạng phát tùy trình duyệt.

Các hiệu ứng được xem trước trong Video Editor. Chưa có render MP4, OCR, ASR, TTS, AI/MCP, worker thật hay biên tập Remotion.

## Tệp

- index.html khởi tạo ứng dụng
- style.css giao diện
- layout.js thư viện dự án, trang cài đặt và tab của các studio
- app.js trạng thái, các studio, timeline
- editor.js thư viện, thuộc tính và ghép lớp khi xem trước
- cases.js 56 tình huống mô phỏng
- scenes.jpg hình mẫu

## V4.3 · Subtitle Studio

1. Mở một bản dựng trong Subtitle Studio hoặc tạo tài liệu mới. Ở bước OCR / ASR, nhập một hoặc hai tệp SRT (UTF-8). Mỗi lần nhập nguồn sẽ tạo lại Visual và Voice trong tài liệu, hãy lưu bản trước khi thay thế. Nguồn được ghép theo giao thời gian lớn nhất, có thể cần điều chỉnh thủ công khi một câu ứng với nhiều đoạn.
2. Kiểm định bằng cách chọn OCR, ASR hoặc tự sửa rồi xác nhận từng câu.
3. Nhập bản dịch, gửi duyệt. Voice theo Visual cho tới khi sửa lời đọc riêng.
4. Duyệt hoặc trả sửa kèm lý do. Chỉnh văn bản sau khi duyệt sẽ mở lại câu.
5. Biên tập mốc, lời hiển thị và lời đọc. Kiểm tra lỗi và tải SRT từng track. Cảnh báo theo ngưỡng gợi ý riêng của prototype. Việc duyệt là trạng thái cục bộ, không có phân quyền hoặc đồng bộ nhóm.

Alt + ↑/↓ đổi câu. Ctrl + Enter xác nhận, gửi hoặc duyệt theo bước. Nút phát ở đầu bảng bên phải phát riêng đoạn được chọn. Nhận dạng, dịch tự động và TTS chưa có dịch vụ thực.

## Tài liệu tham khảo thiết kế

- https://docs.kdenlive.org/en/user_interface/monitors.html
- https://aegisub.org/docs/latest/translation_assistant/
- https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/list-errors.md
- https://docs.weblate.org/en/weblate-2026.6/workflows.html
- https://github.com/pbakaus/impeccable

## V4.4 · Bố cục và thao tác

- Thư viện có chế độ lưới và danh sách. Thời lượng trên ảnh bìa lấy từ bản dựng đang chọn.
- Kéo đường phân cách trên timeline để đổi chiều cao, nhấp đúp để đặt lại. F mở rộng vùng xem, Esc thu lại. Nhấn ? để tra phím tắt.
- Kiểm định đánh dấu đoạn nằm giữa tiền tố và hậu tố trùng nhau của hai kết quả OCR và ASR. Đây là so sánh văn bản, không đánh giá độ chính xác.
- Ảnh cảnh và dải khung hình mẫu dùng ảnh tĩnh minh họa. Phông Be Vietnam Pro được đóng gói cục bộ theo giấy phép SIL OFL trong OFL.txt.
