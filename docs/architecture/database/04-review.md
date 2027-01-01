# 04 · Phản biện ERD bằng quy trình thực tế

Mục tiêu là tìm lỗi bội số, mất căn cứ hoặc điều kiện chuyển sai trạng thái trước khi viết DDL. Các tình huống là ví dụ thiết kế. Kết quả chạy SQL được ghi riêng ở [bước 05](05-physical.md). Nhãn SQL nghĩa là có phần cưỡng chế ở database. Nhãn Core nghĩa là quy tắc ứng dụng phải kiểm tra trước khi chốt. Chưa triển khai core cho các quy tắc đó.

## 1. Những phương án bị loại qua phản biện

| Phản ví dụ                                       | Phương án dễ gây lỗi                          | Điều chỉnh trong mô hình logic                                                                       | Nơi kiểm tra                                                          |
| ------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| A1 và A2 lồng cùng B7/B3 ở tốc độ khác nhau      | Chỉ giữ nguồn và ID clip cuối                 | dependency và path_hop theo thứ tự, ID lần đặt có revision. Giây 24 của X5 xuất hiện ở giây 9 và 32. | SQL giữ hai đường, Core đối chiếu phép chiếu và liên tục giữa các cấp |
| Cùng một tệp thoại được dùng hai lần lệch nhau   | Lấy asset_id làm khóa của binding như V3      | Khóa theo lần đặt và vai trò. Phiên bản và chỉ số luồng là một cặp.                                  | SQL                                                                   |
| Gỡ Project A còn B dùng hình sạch từ A           | Xóa toàn bộ thư mục                           | B chỉ giữ tham chiếu ngoài. Catalog lưu dấu vết nơi dùng, A2 bảo vệ tệp thiếu căn cứ.                | SQL giới hạn phân loại, Core và adapter kiểm tra quyền trên đĩa       |
| SRT có số dòng trùng và timing đảo               | Chỉ lưu cue hợp lệ rồi mất bản gốc            | Capture tồn tại trước khi tạo cue. Giữ nguyên văn và lỗi. Cue có ID riêng.                           | SQL kiểm tra vùng hợp lệ, Core xử lý encoding và lỗi                  |
| O7, O8 khớp A4, V1 và V2 cùng đọc bằng W1        | Dùng một FK một–một giữa các track            | align_member, part_cue và start_link tách biệt. Đồng bộ đầu chỉ giữa W1 và V1.                       | SQL giới hạn cặp, Core kiểm tra ý nghĩa và biên                       |
| Câu cắt qua hai clip, chỉ nhận vùng đầu          | Ghi mốc thuộc hai timeline lên một phiên bản  | Mỗi phiên bản có một subtitle_basis. Giữ phần chưa nhận ở bản cũ. Chặn giao nhóm chưa giải quyết.    | SQL giới hạn căn cứ, Core kiểm tra phạm vi                            |
| Đổi quan hệ sau khi dịch xong một cảnh hồi tưởng | Ghi đè tên nhân vật và xưng hô trên một hồ sơ | Mốc truyện, chủ thể niềm tin, thời kỳ và ngữ cảnh đã dùng được giữ riêng.                            | SQL giữ chủ thể và revision, Core kiểm tra quyền thấy                 |
| Workflow đổi model sau khi đóng ở giữa khối      | Dùng phần trăm để tiếp tục                    | Phân biệt cấu hình job và attempt. Xác minh khối hoàn tất, model, nguồn và cấu hình.                 | Core và adapter                                                       |
| Worker mất liên lạc đúng lúc hủy                 | Tự đưa mọi job interrupted vào hàng đợi       | Giữ intent, thu hồi quyền, chỉ xác nhận cancelled sau đối chiếu.                                     | SQL và Core                                                           |
| Visual ghi xong, Voice bị khóa                   | Một cờ thành công chung cho cả lần giao       | Từng export_file có đích và trạng thái riêng. Thử lại từ cùng revision.                              | SQL và adapter                                                        |

## 2. Duyệt ngược từ sản phẩm

1. Chọn Visual.srt từng xuất. Đi từ export_file sang export_batch đến revision đã giao. Không lấy branch.head_id hiện tại.
2. Từ cue ra part_cue, phần lời, đơn vị nghĩa và quyết định đúng phiên bản. Khi có nhiều nguồn, truy tất cả liên kết theo thứ tự. Nếu đã nhập SRT mới, không suy duyệt từ tên hoặc số cue.
3. Từ phần lời tìm mốc OCR/ASR, capture, evidence, dependency và đường đi tới stream. Liên kết tới tệp đã mất vẫn có ích để giải thích vì sao chưa thể xem lại hình.
4. Từ đơn vị nghĩa xem người nói, người nghe, bối cảnh và snapshot. Bản sửa tri thức mới không được xuất hiện trong lần giao cũ.
5. Khi có kết quả máy, truy result → attempt → job → job_input và phiên bản workflow của run. Nguồn nhập thủ công không cần tạo lịch sử engine giả.

## 3. Kiểm tra phạm vi quyết định

| Nhóm          | Điều phải giữ khi đưa vào ứng dụng                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| P1–P5, A2     | Một tệp thư viện máy, một Project riêng, kho ảo, chính sách giữ, relink và thay nguồn độc lập, gỡ khác xóa.         |
| E1–E6, A3     | Timeline độc lập, thứ tự track, dồn đoạn có chủ ý, thời gian chính xác, nguồn bằng chứng và phiên bản xuyên Studio. |
| S1–S6         | Capture thô, ghép nhiều chiều, lời chung, cặp đầu tùy chọn, duyệt theo phạm vi, phân biệt nháp và giao.             |
| K1–K4, A5     | Chọn tri thức đúng thời kỳ, chiều giao tiếp, lịch sử và bộ lọc trước khi gửi agent.                                 |
| I1–I4         | Một chủ sửa chính, chuyển vùng có gốc, không đọc vòng, cập nhật có xác nhận.                                        |
| R1–R5, A1     | Nháp, undo theo phiên, mốc bất biến, chống ghi đè, ghi tệp có khả năng phục hồi và backup.                          |
| W1–W5, A4, A6 | Tách lần thử, nhánh thủ công, dừng thật, chống ghi trùng và xác minh quyền trước khi gửi ra ngoài.                  |

## 4. Giới hạn để PO cân nhắc

- Lưu trạng thái đầy đủ của một mốc nghiệp vụ giúp truy lại đơn giản. Đổi lại, chi phí lưu nhiều phiên bản của hàng nghìn cue cần được đo. Bản đầu không tạo revision sau từng phím. Chưa quyết định tự xóa lịch sử.
- Tách file ngăn khóa ghi giữa các Project nhưng không cung cấp giao dịch nguyên tử trên hai file hay đảm bảo tìm mọi nơi dùng ở máy khác. Cần đối chiếu lại catalog khi mở.
- Phiên bản bất biến bảo vệ lời trong Project. Không thể khôi phục byte tệp ngoài đã mất. Hệ thống cần báo rõ phạm vi backup.
- Không có số đo về đồng bộ media, crash thật, chi phí I/O hay tương thích engine. Những điều này cần kiểm chứng độc lập. Chưa phát sinh nhu cầu dùng ProductionItem bắt buộc, graph database hoặc worker phân tán.

Tiếp theo · [05 · Thiết kế vật lý](05-physical.md)
