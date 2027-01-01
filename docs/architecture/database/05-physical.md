# 05 · Thiết kế vật lý đề xuất và bằng chứng thử nghiệm

**Phương án cho Desktop, ngày 02/01/2027.** Chọn SQLite cho bản thử. Phù hợp với một người dùng, một phiên ghi, nhiều tài liệu mở và khả năng chuyển nguyên Project. Không cần cài dịch vụ. Chưa chọn thư viện SQLite cho Rust, chưa tích hợp vào ứng dụng. DDL là migration mẫu dành cho database mới, không áp dụng lên dữ liệu người dùng.

## 1. Bố trí

| Tệp                                   | Nguồn khởi tạo                                  | Phạm vi                                                                                                                                      |
| ------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Thư mục dữ liệu ứng dụng / catalog.db | [catalog-001.sql](sql/catalog-001.sql)          | 3 bảng đăng ký, trạng thái xem và dấu vết tham chiếu ngoài trên máy. Có thể dựng lại từ các Project người dùng mở.                           |
| Thư mục mỗi Project / project.db      | [project-001.sql](sql/project-001.sql)          | 56 bảng. Một hàng project làm gốc, tối đa một Project trên mỗi file. ID còn lại có phạm vi file.                                             |
| media, checkpoints, exports           | [Quyền và lưu giữ](../project-asset-library.md) | Chỉ DB và metadata vào SQLite. Tệp media, cache, model, khóa xác thực và bản xuất nằm ngoài. Checkpoint dạng nhỏ có thể lưu trong completed. |

**59 bảng, 378 cột** là kích thước thiết kế bao phủ nghiệp vụ đã duyệt. Số bảng không phải số crate hay số màn hình. Chưa có quyết định triển khai tất cả tính năng cùng một milestone. Không thiết kế kho dữ liệu dùng chung nhiều người trên network share. Nếu sau này cần nhiều máy ghi đồng thời, xem lại mô hình quyền ghi khi thiết kế Server theo N05.

### Chọn cách biểu diễn

- SQLite STRICT. Dùng SQLite có STRICT, JSON tích hợp, hỗ trợ chỉ mục từng phần và trigger. Bản thử chạy SQLite 3.54.1 đi kèm Node. Kiểm tra tính năng trên thư viện Rust thực tế trước khi đóng gói Windows. Không mặc định SQLite của hệ điều hành đủ tính năng.
- Mốc nghiệp vụ chỉ thêm, có thể chốt bản đầy đủ. Giai đoạn đầu ưu tiên truy vấn được từng phần tử và ràng buộc FK. Đổi lại, dữ liệu lặp giữa các lần lưu cần đo trước khi chọn mức chia sẻ. Không lưu media dạng BLOB hoặc ghi revision theo từng phím.
- Dùng int64 cho mốc, PTS, tử và mẫu. Core dùng số chính xác, rút gọn và kiểm tra tràn trước khi ghi. Nếu không biểu diễn được thì từ chối giao dịch có thông báo. Tại IPC dùng chuỗi số nguyên cho giá trị vượt miền an toàn của JavaScript. Trong JSON dùng chuỗi cho số nguyên lớn. Không dùng REAL làm căn cứ so biên.
- Phần tử có ID, quan hệ cần tra ngược hoặc vòng đời riêng dùng dòng có khóa. Tham số hiệu ứng, snapshot và cấu hình có cấu trúc biến thiên dùng JSON. SQL chỉ kiểm tra cú pháp JSON. [Hợp đồng thuộc tính](03-dictionary.md) thuộc trách nhiệm core.
- Migration này có các trigger lặp cho từng bảng con vì SQLite không có chính sách bất biến dùng chung mọi bảng. Khi thêm bảng thuộc revision, phải bổ sung bảo vệ INSERT, UPDATE cả hai phía và DELETE. Không cho adapter dùng INSERT OR REPLACE để cập nhật dữ liệu đã chốt.

## 2. Mở và nâng cấp

1. Khi tạo mới, dùng thư mục tạm cùng ổ với đích, kiểm tra đích chưa tồn tại. Chạy đúng migration 001 trong transaction. Riêng Project phải khởi tạo hàng project và xác minh đúng một hàng trước khi công bố thư mục. Script mẫu không gán ID thay người dùng.
2. Khi mở file có sẵn, kiểm tra application_id trước khi ghi. Catalog là 0x43463443, Project là 0x43463450. Từ chối file lạ hoặc file có user_version cao hơn mức hỗ trợ. Không chạy lại 001 để sửa file lạ. Kiểm tra ID Project trùng theo P1.
3. Mỗi kết nối bật foreign_keys và recursive_triggers. Đề nghị WAL trên đĩa cục bộ, synchronous FULL và khóa chờ hữu hạn. Chỉ một phiên ứng dụng được ghi theo R3. WAL cho phép đọc snapshot cũ trong khi đang ghi, không tự ngăn hai ứng dụng lần lượt ghi. Cần kiểm soát phiên tại adapter.
4. Đề nghị migration kế tiếp là 002 tăng tuần tự. Kiểm tra chuỗi phiên bản và tạo backup xác minh được trước khi đổi. Trong giao dịch nâng cấp, áp thay đổi, kiểm tra số lượng và quan hệ, chạy foreign_key_check cùng integrity_check rồi tăng user_version. Nếu lỗi thì rollback, giữ phiên bản cũ. Không sửa nội dung migration đã phát hành. Chưa có migration 002 hoặc importer V1–V3.
5. Chỉ đăng ký ở catalog sau khi Project đã hợp lệ. Nếu bước này bị ngắt, cho đăng ký lại từ thư mục. Tránh giao dịch giả định nguyên tử qua hai file. Khi xóa, kiểm tra quyền A2 và phụ thuộc trước, giữ bản xuất và tệp chưa rõ quyền.

## 3. Ranh giới giao dịch

| Lệnh nghiệp vụ                 | Ghi trong cùng giao dịch Project                                                                                                     | Khi có xung đột                                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Tự lưu                         | So nhánh, base_id, generation hiện hành, ghi nháp với generation tiếp theo                                                           | Không có đúng một dòng đổi thì hủy và cho so sánh. Không xóa nháp mới khi phản hồi cũ đến muộn.                                              |
| Chốt bản                       | Tạo revision mở, ghi phần tử, đường dùng, kiểm tra core rồi đổi sealed thành 1. Kiểm tra đầu nhánh và generation trước khi dời head. | Hủy toàn bộ, không để mốc mở tồn tại sau khi đóng bình thường.                                                                               |
| Duyệt                          | Xác minh revision đã chốt, tính thứ tự review.sequence_no tiếp theo dưới khóa ghi, thêm sự kiện                                      | Lấy quyết định theo thứ tự ghi, không dựa vào đồng hồ của worker. Không sửa bản đã duyệt.                                                    |
| Giao việc                      | Ghi công việc cùng đầu vào cố định. Khi nhận việc, chuyển running và cấp một attempt có quyền.                                       | Không gửi lệnh ra ngoài trước khi xác nhận lưu. Không giữ giao dịch mở trong lúc gọi engine.                                                 |
| Tạm dừng, hủy hoặc mất kết nối | Ghi intent và state hợp lệ, thu hồi quyền khi cần. Xác minh checkpoint trước khi tiếp tục.                                           | Chỉ nhận kết quả đúng quyền và điều kiện. Yêu cầu hủy thắng nếu Project đã ghi trước khi nhận kết quả.                                       |
| Nhận kết quả vào nhánh         | Xác minh phạm vi và editor hiện không có thay đổi chưa lưu. Chốt mốc mới, đổi head có điều kiện, thêm acceptance cùng giao dịch.     | Nếu sai căn cứ, giữ kết quả pending để rà. Không xóa nháp người dùng. Chỉ loại nháp sau khi tích hợp thành công hoặc có lựa chọn bỏ rõ ràng. |
| Xuất                           | Tạo batch, liệt kê từng đích và ID thao tác trước khi ghi tệp. Cập nhật verified sau khi xác minh đích.                              | Tệp đã thành công giữ nguyên. Thử lại riêng phần thiếu cùng revision. Nếu có thay đổi nội dung, tạo batch mới.                               |

Ví dụ điều kiện nhận trên nhánh không có nháp. Các tham số do adapter bind. Core phải xác minh bản mới thuộc đúng tài liệu, có cha đúng và nội dung khớp quyết định. Đoạn này là một phần của giao dịch lớn hơn.

```sql
UPDATE branch
SET head_id = :new_revision
WHERE id = :branch AND document_id = :document
  AND head_id IS :expected_revision
  AND NOT EXISTS (SELECT 1 FROM draft WHERE branch_id = :branch);
```

Kiểm tra đúng một dòng đổi ngay sau UPDATE. Nếu sau đó ghi acceptance thất bại, phải ROLLBACK cả giao dịch. RAISE(ABORT) của trigger chỉ hủy câu lệnh bị lỗi. Với cùng đầu ra khóa đã tồn tại, so dấu nhận diện và phạm vi trước khi trả xác nhận cũ. Không thay nội dung khi trùng khóa.

## 4. Tệp ngoài và sao lưu

- Ghi ý định và đường dẫn tạm có ID. Ghi dữ liệu ngoài giao dịch trên cùng ổ đích, kiểm tra, đổi tên có bảo vệ rồi ghi trạng thái. file_operation dùng cho media quản lý, export_file dùng cho bản xuất. Sau crash đối chiếu ID, đích, dấu nhận diện và quyền. Không xóa tệp nghi vấn.
- Dùng SQLite Online Backup hoặc cơ chế snapshot tương đương. Không chép riêng project.db đang bật WAL. Chốt danh sách tệp nội bộ cùng thời điểm, giữ chúng đến khi kiểm tra xong. Báo rõ những nguồn ngoài và tệp xuất không đi kèm. Chỉ khôi phục sang vị trí riêng theo R5.
- local_view và external_use trên máy không đi theo backup Project. external_use là đầu mối cảnh báo, không phải căn cứ duy nhất để xóa. Trước khi chuyển Project, dừng worker, đóng kết nối và xác nhận không còn ghi dở.

## 5. Chỉ mục và chi phí

| Truy vấn                                       | Chỉ mục hoặc khóa                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Tìm Project gần đây, tra nơi dùng              | recent_projects, uses_by_location, asset_lookup                                                                     |
| Lấy các clip trên track                        | timeline_order, PK của track. Lọc và sắp thời gian hữu tỉ chính xác trong core. Chưa có chỉ mục giao khoảng hữu tỉ. |
| Tìm nơi chịu ảnh hưởng của nội dung và lần đặt | clip_asset, clip_source, binding_source, dependency_revision, dependency_asset, reverse_path                        |
| Tra cue và nhóm đối chiếu                      | track_range theo mốc đầu rồi lọc mốc cuối, matching và khóa của part_cue                                            |
| Rà tri thức và lời                             | context_use, utterances, review_unit, knowledge_review. Với quy tắc mới cần quét thêm những lượt chưa từng dùng.    |
| Điều phối, khôi phục                           | ready_work, one_attempt, apply_once, input_version, acceptance_target, exports_by_revision, file_recovery           |

Không thêm trước chỉ mục cho mọi cột. Chưa đo kế hoạch truy vấn khi Project lớn. Đo trên dữ liệu thực trước N01–N04.

## 6. Phân chia trách nhiệm kiểm tra

| SQLite cưỡng chế trong bản thử                                                                                    | Còn cần core và adapter                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| FK, khóa ghép, miền cơ bản, JSON hợp lệ, tối đa một Project, một nhánh chính và một attempt có quyền trên mỗi job | Tối thiểu một Project và một nhánh chính sau khởi tạo, UUID đúng phạm vi file, khóa phiên ứng dụng và ngăn thư mục vòng        |
| Bất biến mốc đã chốt và dòng con, đầu nhánh cùng tài liệu, các đầu vào revision cần thiết đã chốt                 | Loại document và track tương thích, kiểm tra biên hữu tỉ, đồng bộ luồng, vùng đọc, tham chiếu trong JSON, tính đầy đủ khi giao |
| Tách bản thô khỏi cue, kiểm tra thời gian cue, mục chỉ hiển thị không có Voice, mốc đầu cặp liên kết              | Chất lượng dịch, nghĩa chung, quyền thấy tri thức và rà lời khi bối cảnh đổi                                                   |
| Một số giới hạn vòng đời job, yêu cầu hủy, quyền trả kết quả, khóa trùng, bảo vệ nhánh có nháp khi áp dụng        | Đối chiếu worker thực, giới hạn GPU, quyền API, chống hai vùng khác khóa nhưng chồng nhau, xác minh tệp và khôi phục           |
| Ghi nhận từng tệp riêng                                                                                           | Quyền xóa trên hệ điều hành, phát hiện alias đường dẫn và liên kết ngoài Project, xác minh nguồn trước khi đọc                 |

## 7. Cách kiểm chứng

Từ gốc repo dùng Node 24 theo .node-version. Không cần cài package hoặc SQLite CLI.

```powershell
node docs/architecture/database/verify.mjs
```

[Script](verify.mjs) tạo thư mục riêng trong TEMP, tạo đúng hai DB thử và một bản sao, rồi dọn thư mục do chính nó tạo. Có thể đặt TEMP và TMP của tiến trình vào thư mục có sẵn trên E. Không mở DB người dùng. Chạy bằng Node có sẵn để kiểm tra SQL, không thêm runtime cho ứng dụng.

**Kết quả trên Windows, Node 24.22.3, SQLite 3.54.1.** 88 kiểm tra đối chiếu đạt, trong đó có việc so tên, thứ tự, kiểu lưu và khả năng NULL của các cột với từ điển. Thêm 28 thao tác sai bị từ chối như mong đợi. Kiểm tra foreign_key_check, integrity_check, rollback với kết nối đọc thứ hai, mở lại file và snapshot thành công. Dữ liệu thử tổng hợp gồm timeline lồng, nhóm lời, một nhận định, hai job và lần giao hai tệp.

**Chưa thử** mất điện vật lý, lỗi ghi file thật giữa hai bản xuất, khôi phục media đủ bộ, engine thật, IPC, dữ liệu người dùng, tốc độ hay đa máy. Bài thử không đại diện cho nghiệm thu ứng dụng.
