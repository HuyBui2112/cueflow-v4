# 01 · ERD khái niệm

**Bản thiết kế để PO xem xét · 02/01/2027.** Kế thừa [35 quyết định và A1–A6](../data-model.md#6-quyết-định-sau-phản-biện). Đây là đề xuất chuyển nghiệp vụ thành mô hình dữ liệu. Các quyết định về cách lưu bên dưới chưa được PO duyệt.

## Đơn vị sản xuất

Một Project có thể trống. Người làm phim có thể cắt một bản tổng hợp 75 phút thành nhiều tài liệu, dùng lại đoạn cuối rồi ghép với hai tập lẻ hoặc chỉ dựng một tập ba phút. **Tài liệu dựng giữ quyết định biên tập. Tập phim là thông tin về câu chuyện. Tệp nguồn có thể xuất hiện nhiều lần.** Không có khóa bắt buộc theo số tập, độ dài hoặc tên tệp.

```mermaid
erDiagram
  PROJECT ||--o{ ASSET : "quản lý"
  ASSET ||--|{ ASSET_VERSION : "có nội dung"
  PROJECT ||--o{ DOCUMENT : "sở hữu"
  DOCUMENT ||--o{ REVISION : "lưu mốc"
  DOCUMENT ||--|{ BRANCH : "có nhánh"
  REVISION ||--o{ TRACK : "chứa"
  TRACK ||--o{ PLACEMENT : "đặt"
  ASSET_VERSION o|--o{ PLACEMENT : "cấp media"
  REVISION o|--o{ PLACEMENT : "cấp bản dựng hoặc Visual"
  REVISION ||--o{ DEPENDENCY : "dùng đầu vào"
  REVISION ||--o{ EXPORT : "được giao"
```

Mỗi lần đặt chọn một nguồn theo loại phần tử. Chữ tạo trực tiếp có thể không dùng nguồn ngoài. Đường nối từ bản dựng đến phụ đề luôn chọn một phiên bản cụ thể. Thư viện hiển thị cả Asset và Document. Danh mục trên máy chỉ giúp tìm Project. Gỡ đăng ký không làm mất Project.

## Từ hình và tiếng tới lời Việt

```mermaid
erDiagram
  REVISION ||--o{ CAPTURE : "ghi nhận trong bản phụ đề"
  TRACK ||--o{ CUE : "chứa"
  CUE ||--o{ EVIDENCE : "đối chiếu"
  CUE }o--o{ ALIGNMENT : "ghép OCR và ASR"
  CUE }o--o{ TRANSLATION_UNIT : "làm căn cứ hoặc nhận lời"
  TURN o|--o{ TRANSLATION_UNIT : "định ngữ cảnh"
  TURN }o--o{ CHARACTER : "nói, nghe hoặc được nhắc"
  TRANSLATION_UNIT ||--o{ REVIEW : "được duyệt"
  TRANSLATION_UNIT ||--o{ CONTEXT_SNAPSHOT : "dùng ngữ cảnh"
  CONTEXT_SNAPSHOT }o--o{ KNOWLEDGE_VERSION : "chọn tri thức"
```

Một capture là lần đọc đầu vào, một cue là đơn vị thời gian, một đơn vị dịch là đơn vị nghĩa. Không suy ra quan hệ từ số thứ tự SRT. Lưu bản thô dù chưa đọc được cue nào. Khi không có OCR vẫn được chọn ASR. Một biển tên chỉ cần Visual. Bản phụ đề xuất ra ngoài không chứa quyết định duyệt, ghi chú nội bộ hay tri thức riêng.

## Từ tác vụ tới kết quả

```mermaid
erDiagram
  PROJECT ||--o{ RUN : "thực hiện"
  WORKFLOW_VERSION o|--o{ RUN : "làm căn cứ"
  RUN ||--o{ STEP_RUN : "điều phối"
  STEP_RUN ||--o{ MANUAL_DECISION : "chờ người dùng"
  STEP_RUN ||--o{ JOB : "giao việc"
  JOB ||--o{ ATTEMPT : "thử"
  ATTEMPT ||--o{ CHECKPOINT : "lưu tiến độ"
  ATTEMPT ||--o{ RESULT : "tạo"
  RESULT ||--o{ ACCEPTANCE : "được nhận theo vùng"
  DOCUMENT ||--o{ ACCEPTANCE : "nhận kết quả"
```

Dịch thủ công không cần worker. Thao tác dài chạy riêng không cần người dùng tạo workflow. Job thành công không đồng nghĩa lời đã duyệt. Khi người dùng thay đổi tài liệu lúc job đang chạy, kết quả cũ vẫn có căn cứ để đối chiếu.

## Quyền quyết định

| Câu hỏi                           | Nguồn chuẩn                                                |
| --------------------------------- | ---------------------------------------------------------- |
| Nội dung tệp nào đã được sử dụng? | Phiên bản tài nguyên và lần đặt xuyên các bản dựng         |
| Mốc nào đang sửa?                 | Đầu nhánh cùng bản nháp có căn cứ                          |
| Lời nào đã được giao?             | Phiên bản đóng băng và từng đầu ra trong lần giao          |
| Vì sao nhân vật xưng hô như vậy?  | Lượt, bằng chứng, mốc truyện và tập tri thức thực dùng     |
| Tác vụ có được tiếp tục không?    | Ý định điều khiển, lần thử hiện hành và mốc tiến độ hợp lệ |

Tiếp theo · [02 · ERD logic](02-logical.md)
