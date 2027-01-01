# 02 · ERD logic và ràng buộc

[Kế thừa mô hình khái niệm](01-conceptual.md). Các sơ đồ chia theo luồng đọc. Tên lặp lại chỉ cùng một đối tượng. Bội số mô tả dữ liệu hợp lệ sau khi chốt. Trong lúc tạo nhánh hoặc nhập một nguồn lỗi, một số tập con có thể rỗng.

## 1. Danh tính, quyền sở hữu và lịch sử

```mermaid
erDiagram
  PROJECT ||--o{ DOCUMENT : owns
  DOCUMENT ||--|{ BRANCH : contains
  BRANCH ||--o| DRAFT : edits
  DOCUMENT ||--o{ REVISION : versions
  REVISION o|--o{ REVISION : parent
  REVISION o|--o{ BRANCH : head
  PROJECT ||--o{ ASSET : manages
  ASSET ||--|{ ASSET_VERSION : versions
  ASSET_VERSION ||--o{ STREAM : contains
  FOLDER o|--o{ FOLDER : parent
  FOLDER o|--o{ DOCUMENT : groups
  FOLDER o|--o{ ASSET : groups
  TAG ||--o{ TAG_LINK : labels
```

- Mỗi Project có không gian định danh và tệp riêng. Tham chiếu qua ranh giới ứng dụng phải mang projectId. Bên nhận đối chiếu với Project đang mở trước khi giải ID cục bộ. Không tạo khóa ngoại từ danh mục máy sang Project. Bản sao độc lập cấp ID Project mới và vô hiệu quyền thực hiện cũ.
- Identity ổn định qua đổi tên, di chuyển và sắp lại. Một phiên bản tài nguyên chỉ đổi locator hoặc tình trạng truy cập khi xác minh cùng nội dung. Thay byte có chủ đích tạo phiên bản mới. Vị trí nội bộ tính từ thư mục Project. Thư mục ảo không được tạo chu trình.
- Nhánh giữ mốc rẽ cố định và đầu hiện hành riêng. Nhánh mới có thể bắt đầu trống. Revision thuộc một tài liệu, có tối đa một cha trực tiếp. Khi phục hồi, cha là đầu hiện hành, liên kết truy vết ghi nguồn phục hồi. Mốc của nhánh khác cùng tài liệu có thể làm gốc rẽ.
- Phân biệt ID ổn định của phần tử qua các lần lưu và khóa xuất hiện trong một revision. Thí dụ cue có khóa ghép (revision, id). Sửa lời giữ id, tách gộp tạo id mới và lưu nguồn gốc. Tên, số SRT, thời gian và vị trí trong mảng không bảo đảm duy nhất.

## 2. Bản dựng và đầu vào theo vùng

```mermaid
erDiagram
  REVISION ||--o{ TRACK : orders
  TRACK ||--o{ CLIP : contains
  ASSET_VERSION o|--o{ CLIP : supplies
  REVISION o|--o{ CLIP : nested
  CLIP ||--o{ BINDING : chooses
  STREAM ||--o{ BINDING : feeds
  CLIP ||--o{ EFFECT : styles
  EFFECT ||--o{ KEYFRAME : animates
  CLIP ||--o{ TRANSITION : left
  CLIP ||--o{ TRANSITION : right
  REVISION ||--o{ DEPENDENCY : consumes
  DEPENDENCY ||--o{ PATH_HOP : follows
  CLIP ||--o{ PATH_HOP : traverses
```

| Quy tắc    | Điều kiện                                                                                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loại nguồn | Media và ảnh dùng một phiên bản tệp. Bản dựng lồng và Visual dùng một revision đã chốt phù hợp. Chữ tạo tại chỗ có nội dung riêng. Bản dựng không được chứa chính nó theo chu trình đọc.                                   |
| Thời gian  | Khoảng nửa mở, tốc độ dương. Mốc dựng chính xác là phân số µs tối giản. Mốc người dùng nhập có mẫu 1. Không so bằng số thực. Đầu bên phải sở hữu điểm nối. VFR tra PTS gốc theo time base luồng.                           |
| Vùng dùng  | Với video và audio, vùng giữ nằm trong vùng chia. Độ dài dựng bằng độ dài vùng giữ chia tốc độ hiệu lực. Ảnh tĩnh và chữ có độ dài độc lập. Một track chỉ chồng khi có chuyển cảnh khai báo hợp lệ.                        |
| Nguồn phụ  | Chọn mặc định từ nhóm nguồn khi thêm clip, chốt binding riêng cho lần dùng. Offset dương nghĩa là luồng bắt đầu muộn. Khi đã cắt khác nhau, phải ánh xạ từng vùng. Không dùng độ lệch để thay tốc độ.                      |
| Lớp        | Lớp hiển thị thừa hưởng khoảng của lần đặt. Thuộc tính tĩnh đi theo clip. Biến đổi có keyframe là hiệu ứng có thứ tự và thời gian cục bộ. Không lưu thêm đồng hồ độc lập cho lớp.                                          |
| Đường dùng | Một phụ thuộc có đúng một đầu vào trực tiếp, một mục đích và một phạm vi. Mỗi bước của đường dẫn giữ revision, clip và thứ tự. Đích bước trước phải dẫn tới revision bước sau. Phân biệt truy vết với phụ thuộc tính toán. |

Thứ tự chốt các mốc đọc được ngăn vòng. Trong mỗi mốc vẫn phải kiểm tra đường đi lồng nhau và mọi đoạn nguồn thực dùng theo [A3](../studio-integration.md). Tìm kiếm ngược bắt đầu từ nguồn, theo từng lần đặt rồi xét giao với vùng thay đổi.

## 3. Lời, bằng chứng và tri thức

```mermaid
erDiagram
  REVISION ||--o| SUBTITLE_BASIS : anchors
  CAPTURE o|--o{ CUE : imports
  TRACK ||--o{ CUE : contains
  CUE ||--o{ EVIDENCE : observes
  ALIGNMENT ||--|{ ALIGN_MEMBER : groups
  CUE ||--o{ ALIGN_MEMBER : links
  CUE ||--o{ CUE_ORIGIN : derived
  TRANSLATION_UNIT ||--|{ UNIT_PART : orders
  UNIT_PART ||--o{ PART_CUE : maps
  CUE ||--o{ PART_CUE : references
  CUE ||--o| START_LINK : voice
  CUE ||--o| START_LINK : visual
  SCENE ||--o{ TURN : contains
  TURN ||--o{ PARTICIPANT : assigns
  CHARACTER ||--o{ PARTICIPANT : acts
  TURN o|--o{ TRANSLATION_UNIT : frames
  TRANSLATION_UNIT ||--o| CONTEXT_SNAPSHOT : uses
  CONTEXT_SNAPSHOT ||--o{ CONTEXT_ITEM : selects
  KNOWLEDGE_VERSION ||--o{ CONTEXT_ITEM : supplies
  STORY_POINT ||--o{ SCENE : anchors
```

- Mỗi phiên bản phụ đề chỉ dùng một cơ sở thời gian. Với SRT ngoài chưa xác minh, giữ bản thô và ghi gốc khai báo. Không ghép bằng chứng vào media nếu chưa chọn chính xác lần dùng. Mỗi cảnh có thể chứa nhiều lượt. Mốc tiết lộ giữa cảnh được gắn ở lượt.
- Một nhóm đối chiếu cần ít nhất một cue OCR hoặc ASR. Có thể chỉ có một phía. Một đơn vị nghĩa gồm nhiều phần có thứ tự. Bảng nối phần lời với cue giữ riêng thứ tự trong cue và trong phần lời. Vai trò phân biệt căn cứ, mốc, Visual và Voice. Liên kết mốc đầu là lựa chọn một cặp, không suy ra từ quan hệ nghĩa.
- Câu, phần lời, lượt và đối chiếu thuộc cùng revision phụ đề. Bản thô có thể tới từ lần nhận trước cùng tài liệu. Bằng chứng ghi đoạn timeline và đoạn nguồn. Khi cập nhật, đóng băng phiên bản mới và để phần chưa nhận trên bản cũ.
- Đề xuất dùng một loại tài liệu cho trình tự truyện. Mỗi revision của nó chốt thứ tự mốc, nhân vật, tên và các nhận định. Mỗi nhận định có loại, hướng, người giữ niềm tin nếu cần, phạm vi và mốc được tiết lộ. Snapshot ngữ cảnh trỏ đúng các nhận định đã chọn cùng giá trị thực dùng. Duyệt tri thức độc lập với duyệt lời.
- Quyết định duyệt là sự kiện chỉ thêm. Chốt mốc trước khi duyệt. Khi tái sử dụng lời không đổi, tham chiếu căn cứ duyệt trước và kiểm tra lại phần nghĩa, nguồn và bối cảnh. Không sao chép cờ approved sang bản đã đổi. Các Finding có lịch sử xử lý, Marker và Annotation không tự trở thành lỗi.

## 4. Thực thi và giao kết quả

```mermaid
erDiagram
  REVISION o|--o{ RUN : workflow
  RUN ||--o{ STEP_RUN : executes
  STEP_RUN ||--o{ MANUAL_DECISION : resolves
  STEP_RUN ||--o{ JOB : dispatches
  JOB ||--|{ JOB_INPUT : fixes
  JOB ||--o{ ATTEMPT : retries
  ATTEMPT ||--o{ CHECKPOINT : records
  ATTEMPT ||--o{ RESULT : produces
  RESULT ||--o{ ACCEPTANCE : receives
  REVISION ||--o{ EXPORT_BATCH : delivers
  EXPORT_BATCH ||--|{ EXPORT_FILE : requires
```

Một định nghĩa quy trình là tài liệu version hóa. Các bước và điều kiện trong định nghĩa đóng băng khi chạy. StepRun ghi diễn biến thực tế, kể cả bước thủ công. Lần chạy trực tiếp không cần định nghĩa. Không lưu Worker như chủ dữ liệu. Phiên worker là thông tin của một lần thử.

Bốn trạng thái A4 có chủ sở hữu riêng. Một lần thử chỉ có quyền xuất kết quả khi còn hiện hành. Mỗi kết quả logic có khóa (job, vai trò, vùng chuẩn hóa). Gửi lại cùng kết quả trả xác nhận cũ. Nội dung khác cùng khóa phải tách để rà. Lần giao có một hay nhiều tệp đích. Thành công khi mọi tệp bắt buộc đã được xác minh. Phân biệt tệp hoàn tất với quyết định duyệt nội dung.

Tiếp theo · [03 · Từ điển](03-dictionary.md)
