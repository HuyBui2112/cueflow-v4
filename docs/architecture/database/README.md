# Thiết kế dữ liệu CueFlow V4

[Mô hình nghiệp vụ](../data-model.md) đã được PO duyệt với 35 quyết định và sáu nguyên tắc A1–A6. Desktop dùng 26 bảng trong [cueflow-storage](../../../crates/storage/sql), gồm 23 bảng Project v4 và 3 bảng catalog v2. Các schema đủ 59 bảng ở đây chỉ dùng cho thử nghiệm thiết kế.

Đợt 3 thêm document, branch, draft, revision và tag_link. Mỗi tài liệu khởi tạo một mốc và nhánh main. Mỗi nhánh giữ một nháp trên đầu nhánh, kể cả khi đã chốt. Ghi nháp cần đúng phiên, head và generation. Lịch sử lần theo parent_id. Ghi chú dùng JSON v1 trong draft.payload và revision.settings. Các bảng thư mục, tag, liên kết tag, nhóm nguồn, mặc định luồng và thao tác tệp hiện chỉ có cấu trúc.

Đợt 4 lưu bản dựng trong trường timeline của JSON. Tài liệu v3 chưa có trường này được đọc như bản dựng trống. Khi chốt, cùng giao dịch ghi track, clip, binding, dependency, path_hop và note trước khi khóa revision. Khôi phục đọc snapshot và dựng lại các dòng con ở mốc mới. Ba bảng effect, keyframe và transition có cấu trúc cùng trigger bảo vệ, chưa có engine. Mỗi clip chọn luồng hình và tiếng đầu tiên phù hợp theo chỉ số, offset 0. Chưa giải quyết chọn nguồn OCR/ASR hoặc timeline lồng.

Biên clip là phân số microgiây rút gọn, truyền dưới dạng cặp số nguyên an toàn cho JavaScript. Từ chối giá trị vượt miền biểu diễn. Vùng giữ và vùng gốc thuộc hệ nguồn. Timeline dùng khoảng nửa mở, điểm nối thuộc clip phải. Dấu mốc theo microgiây nguyên. Lịch sử dựng giữ tối đa 100 thao tác trong bộ nhớ cho từng nhánh, xóa khi phục hồi hoặc đóng Project. [Hướng dẫn thao tác](../../../README.md) và [quy tắc dựng](../video-editor.md).

1. [ERD khái niệm](01-conceptual.md) xác định đối tượng và quyền sở hữu dữ liệu.
2. [ERD logic](02-logical.md) mô tả quan hệ, số lượng và ràng buộc.
3. [Từ điển dữ liệu](03-dictionary.md) giải thích 378 cột trong 59 bảng.
4. [Phản biện theo tình huống](04-review.md) đối chiếu quyết định nghiệp vụ với các ca dễ gây sai dữ liệu.
5. [Thiết kế vật lý](05-physical.md) đề xuất SQLite, trình bày giao dịch, nâng cấp, phục hồi và cách chạy kiểm tra.

Bước tiếp theo là [kiến trúc triển khai lưu trữ và Project](06-persistence-project.md), gồm các đợt migration và kế hoạch dùng lại dữ liệu V3.

Khi duyệt, cần xem xét riêng việc dùng một catalog cục bộ và một database cho mỗi Project, giới hạn một bên ghi tại một thời điểm và các quy tắc phải thực thi trong core. Hai script SQL chỉ khởi tạo database thử mới.
