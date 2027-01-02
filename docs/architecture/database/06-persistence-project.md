# 06 · Kiến trúc triển khai lưu trữ và Project

**Đề xuất chờ PO duyệt.** Áp dụng [P1–P5](../project-asset-library.md), [R1–R5](../revision-recovery.md) và [thiết kế vật lý](05-physical.md). Mốc đầu kết thúc khi người dùng tạo Project trống, sửa tên, đóng hẳn Desktop và mở lại đúng dữ liệu kể cả khi mất catalog.

## 1. Ranh giới Rust

- React nhận ProjectService qua props. Adapter TypeScript trong `apps/desktop/src/application/` gom IPC. Giao diện chỉ giữ thông tin hiển thị và mã phiên, không giữ kết nối hay gửi SQL.
- Command Tauri trong `apps/desktop/src-tauri/` chọn thư mục, chuyển DTO, lấy phiên đang mở và gọi use case. Mọi thao tác đĩa chạy ngoài luồng UI. Khi thoát, đợi đóng phiên hoặc báo lỗi.
- `cueflow-core` chứa Project, ProjectId, kiểm tra tên, settings và module application thuần Rust. Use case nhận cổng theo hành vi như tạo Project, đọc thông tin và lưu thay đổi trong phiên. Trả lỗi có kiểu. Chưa tách thêm crate application. Core không nhận đường dẫn của hệ điều hành để quyết định danh tính.
- Thêm duy nhất `cueflow-storage` khi triển khai. Phụ thuộc core, sở hữu kết nối SQLite, khóa, migration, ánh xạ hàng sang domain và thao tác thư mục. Desktop lắp hai crate. Server sau này có thể triển khai lại cổng. Worker nhận đầu vào đã chốt và trả kết quả cho bên giữ quyền ghi.
- Mỗi lệnh thay đổi nghiệp vụ tương ứng một phương thức nguyên tử. Ví dụ đổi tên kiểm tra tên sau khi bỏ khoảng trắng biên, giữ nguyên ID và thư mục, cập nhật title và updated_ms cùng giao dịch, yêu cầu đúng một hàng. Chỉ sau commit mới cập nhật catalog. Không tạo repository cho từng bảng.

### Chọn thư viện

| Lựa chọn                       | Lợi ích                                                                                      | Chi phí trong mốc đầu                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| rusqlite với bundled và backup | SQL trực tiếp, giao dịch đồng bộ trên một luồng, kiểm soát phiên bản SQLite và Online Backup | Biên dịch SQLite native, tự quản hàng đợi, migration và ánh xạ kiểu                   |
| SQLx với SQLite                | API async, hỗ trợ migration và kiểm tra truy vấn khi có metadata                             | Phải quản runtime và metadata cho hai schema. Pool không giải quyết quyền ghi Project |
| Diesel                         | Kiểu truy vấn và công cụ migration                                                           | Thêm ánh xạ schema, vẫn cần SQL riêng cho trigger và quy trình sao lưu                |

Đề xuất rusqlite. Chỉ chốt phiên bản sau khi đối chiếu Cargo.lock, MSRV, libsqlite3-sys và thử build Windows. Kiểm tra STRICT, JSON, WAL, trigger, backup trên binary Rust. Kết quả Node chưa chứng minh các tính năng này trên Rust.

## 2. Hợp đồng phiên và lỗi

| Lệnh IPC đề xuất              | Điều kiện và kết quả                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| list_projects                 | Đọc registry, trả tình trạng và tên gần nhất. Không tự tạo lại Project mất nguồn                               |
| create_project / open_project | Nhận đích đã chọn ở Desktop. Trả projectId, sessionId mới, title, settings và cảnh báo catalog nếu có          |
| update_project                | Nhận sessionId và trường được phép sửa. Trả snapshot đã commit. Không nhận SQL, ID thay thế hay đường dẫn DB   |
| close_project                 | Ngừng nhận ghi mới, giải quyết nháp, đợi ghi đã nhận, đóng DB rồi nhả khóa. Yêu cầu xác nhận nếu chưa lưu được |

Một luồng sở hữu kết nối ghi Project, xử lý tuần tự qua hàng đợi hữu hạn. Khi chuyển Project, hoàn tất đóng phiên cũ trước. Kiểm tra sessionId cả lúc thực thi để loại yêu cầu đến muộn kể cả mở lại cùng ID. Khi có Worker, tạm dừng theo khả năng, lưu checkpoint và đánh dấu việc chưa rõ kết quả trước khi đóng.

Giữ khóa độc quyền của hệ điều hành trên file khóa trong thư mục Project suốt phiên, thêm khóa theo ProjectId trên máy để phát hiện hai bản sao khác đường dẫn. Chuẩn hóa đường dẫn và nhận diện cùng file qua alias. File khóa còn trên đĩa không chứng minh phiên còn sống. Nếu tranh chấp, trả ProjectBusy, không cướp khóa. Không giữ transaction suốt phiên. Catalog dùng giao dịch ngắn độc lập. Áp dụng PRAGMA ở [mục mở và nâng cấp](05-physical.md) cho từng kết nối, giới hạn chờ khóa và trả Busy khi hết hạn.

Phân biệt InvalidInput, StaleSession, ProjectBusy, WrongDatabase, NewerSchema, IdentityConflict, PermissionDenied, DiskFull và Corrupt. Trả mã ổn định, thao tác thất bại và khả năng thử lại. Giữ chi tiết SQL và đường dẫn riêng khỏi thông báo gửi ngoài máy. Nếu commit chưa rõ kết quả, đọc lại theo ID trước khi thử lại.

## 3. Bố trí và phục hồi

```text
<app-data>/catalog.db
<project>/project.db
<project>/media/
<project>/checkpoints/
<project>/exports/
<cache-root>/<projectId>/{proxies,thumbnails,waveforms}/
<backup-root>/<projectId>/<snapshotId>/
```

Chỉ tạo thư mục khi cần. Nguồn nhập vẫn ở ngoài theo tham chiếu. Media nội bộ dùng đường dẫn tương đối, chặn thoát thư mục qua junction hoặc symlink khi ghi và dọn. Chỉ cache được phép tái tạo tùy ý. Bản xuất thuộc người dùng. Backup nằm ngoài cây Project, ghi rõ cùng ổ không bảo vệ trước hỏng ổ.

1. **Tạo.** Sinh UUID và thư mục tạm cùng ổ, tạo DB mới, migration và hàng gốc, kiểm tra đúng một Project, đóng kết nối rồi đổi tên thư mục không ghi đè. Giữ khóa theo ID qua bước công bố. Mở lại và ghi registry. Nếu dừng trước công bố, chỉ nhận diện thư mục tạm do ứng dụng tạo để phục hồi. Nếu sau công bố, mở trực tiếp để đăng ký lại.
2. **Mở.** Không bật CREATE. Đọc application_id, user_version và ID trước mọi thay đổi, giữ khóa và kiểm tra lại sau khi lấy khóa. Từ chối DB lạ, bản mới hơn hoặc sai cấu trúc. Nếu vị trí cũ còn tồn tại với cùng ID, báo conflict để chọn phục hồi hoặc nhân bản theo R5. Nếu vị trí cũ mất, xác nhận liên kết lại. Project là nguồn chuẩn khi tên catalog cũ.
3. **Nâng cấp.** Chuỗi migration riêng cho từng loại DB. Snapshot bằng Online Backup trước nâng cấp, giữ danh sách và bản sao tệp nội bộ cần thiết, kiểm tra khả năng mở bản sao. Mỗi bước kiểm tra phiên bản đầu vào, BEGIN IMMEDIATE, DDL và chuyển dữ liệu, foreign_key_check, integrity_check và bất biến nghiệp vụ, tăng user_version cuối cùng rồi commit. Lỗi rollback toàn bước và dừng mở, không hạ phiên bản. Khi khởi động lại tiếp tục từ bước đã commit. Giữ nguyên migration đã phát hành.
4. **Khôi phục.** Phục hồi vào đích mới, kiểm tra manifest, DB và media, báo ngoài phạm vi với nguồn tham chiếu. Chỉ chuyển registry khi đã xác nhận. Không chép riêng file DB đang dùng WAL. Lỗi ghi catalog sau commit trả cảnh báo đồng bộ, không chạy lại lệnh nghiệp vụ.

## 4. Chia schema theo phụ thuộc

Hai file 001 hiện hữu là **mẫu đích đầy đủ**. Không chạy chúng rồi gọi đó là đợt đầu. Khi triển khai, dùng chuỗi riêng trong crate storage. Từ chối mẫu thử trùng user_version bằng kiểm tra cấu trúc và lịch sử migration trước khi ghi. Các số bên dưới là thứ tự chức năng, hai DB có phiên bản độc lập.

| Đợt                  | Bảng bổ sung                                                                                                                                                                                        | Điều kiện nghiệm thu trước khi chuyển tiếp                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1. Project           | registry, local_view (catalog) và project                                                                                                                                                           | Tạo trống, đổi tên, mở lại sau thoát, dựng lại registry, từ chối phiên thứ hai |
| 2. Asset             | external_use (catalog), folder, tag, asset, asset_version, stream, source_group, source_default, file_operation                                                                                     | Nhập tham chiếu, mất và liên kết lại nguồn, không đổi ID hay xóa file gốc      |
| 3. Document          | document, tag_link, revision, branch, draft                                                                                                                                                         | Mở nhiều tài liệu, phục hồi nháp, chặn sửa revision đã chốt                    |
| 4. Editor            | track, clip, binding, effect, keyframe, transition, dependency, path_hop, note                                                                                                                      | Ghép tập lẻ, cắt nguồn dài, mở lại đúng biên và lần dùng nguồn                 |
| 5. Subtitle          | story_point, character, knowledge_version, subtitle_basis, capture, scene, turn, participant, cue, cue_origin, evidence, alignment, align_member, translation_unit, unit_part, part_cue, start_link | Nhập SRT V3, giữ bản gốc và đối chiếu từng track sau mở lại                    |
| 6. Ngữ cảnh và duyệt | context_snapshot, context_item, review, finding, finding_event                                                                                                                                      | Truy lại ngữ cảnh được dùng khi duyệt và giữ lịch sử sửa                       |
| 7. Workflow          | run, step_run, manual_decision, job, job_input, attempt, checkpoint, result, acceptance                                                                                                             | Từ chối worker mất quyền và kết quả dựa trên nháp cũ                           |
| 8. Xuất              | export_batch, export_file                                                                                                                                                                           | Phục hồi khi chỉ giao thành công một phần, không ghi đè file đã giao           |

Đợt 1 chưa có project.cover_id. Thêm cột nullable kèm FK ở đợt 2. Tạo asset và asset_version cùng bước, chèn Asset trước khi gán phiên bản hiện hành. Tương tự, thêm capture.result_id ở đợt 7. Cập nhật trigger bảo vệ khi thêm cột. Mỗi đợt đưa vào index và trigger có đủ phụ thuộc, mở rộng revision_inputs theo nhóm dữ liệu hiện có. Kiểm thử cả DB mới và DB nâng từ đợt trước với dữ liệu còn nguyên. So schema cuối theo tên, kiểu, FK, ràng buộc, hành vi và chỉ mục. Không dựa vào thứ tự cột hoặc SELECT * vì ALTER TABLE có thể đổi vị trí so với mẫu.

## 5. Dùng lại dữ liệu V3

**Khảo sát chỉ đọc tại máy PO.** Quét các file .srt kể cả file bị Git bỏ qua. Có 12 file trong .local của V3 và 91 trong workspace cạnh repo. Đếm dòng bắt đầu bằng giờ, phút, giây, dấu phẩy, ba chữ số và mũi tên thu được lần lượt 3.422 và 30.391 dòng. Có file nhóm đầu không khớp dòng nào. Đây là số dòng ứng viên, chưa loại trùng, chưa xác nhận định dạng, nguồn gốc của toàn bộ workspace hay chất lượng dịch.

Theo `cueflow-v3/src/features/subtitles/srt.ts`, Draft v1 có bốn track và dữ liệu ngoài SRT. Ưu tiên file sẵn có cho kiểm thử nội dung. Không cần phụ đề để chứng minh Project trống hoạt động.

1. **Chọn mẫu cục bộ.** Đọc trực tiếp từ đường dẫn do máy cung cấp, không ghi ngược V3, không gửi nội dung ra dịch vụ ngoài. Chọn một tập ngắn, một bản dài và cặp OCR/ASR đã xác nhận cùng nguồn khi có. Chỉ dùng phạm vi 90 giây đầu của cặp đã được PO xác nhận làm chuẩn nếu xác minh đúng cặp. Không suy ra cả file đã duyệt.
2. **Xem trước.** Lập danh sách cục bộ gồm mã nguồn, dấu nhận diện nội dung, encoding, track dự kiến, số cue, khoảng thời gian và lỗi. Xác nhận vai trò track, đoạn dựng và gốc thời gian trước khi ghi. Không ghép OCR với ASR theo số thứ tự. File không đọc được hoặc không rõ encoding phải được báo riêng, không nhập thành tài liệu trống.
3. **Chuyển dần.** Nhập vào Project thử V4 riêng. SRT có độ phân giải ms, start/end của Draft V3 là µs. Dùng số nguyên với time base tương ứng, khoảng [start, end), không nhân 1.000 hai lần. Giữ thứ tự, xuống dòng, Unicode và bản nguồn. Báo cue chồng nhau để rà, không tự dịch mốc. Lỗi cuối trước đầu phải có vị trí và lý do. Khi có bản dựng đã cắt hoặc đổi tốc độ, yêu cầu ánh xạ nguồn trước khi gắn.
4. **Giữ thông tin ngoài SRT.** raw OCR/ASR đi vào capture, các bản chỉnh sửa giữ riêng theo track. Với Draft, kiểm kê scene, sentence, pronunciation, repeated, visualOnly, approved, reviewNotes, evidence, brief và trạng thái đồng bộ. Chỉ ánh xạ khi đã xác nhận nghĩa. Không tự tạo sự kiện duyệt từ cờ validated hay approved. Liệt kê trường chưa chuyển và giữ nguyên bản cũ để đối chiếu.
5. **Nghiệm thu theo lô.** Ghi nguyên tử một tài liệu cùng nguồn gốc. So tổng cue nhận, bỏ qua và lỗi với đầu vào. Mở lại và đối chiếu từng mốc, nội dung, liên kết nguồn. Nhập lại cùng nguồn, phạm vi, track và đích không sinh bản trùng. Nguồn thay đổi cần xem diff trước khi tạo revision mới. Kiểm tra dấu nhận diện file V3 không đổi sau thử. Chỉ đưa số liệu tổng hợp vào Git, không đưa file, lời thoại, đường dẫn riêng hay DB thử.

## 6. Nghiệm thu đợt đầu trên Windows

- Chạy test Rust trên thư mục tạm riêng. Bao gồm đường dẫn Unicode, đích đã tồn tại, DB lạ, phiên bản quá mới, hai tiến trình, rollback giữa migration, lỗi cập nhật registry sau commit và mở snapshot ở vị trí khác.
- Chạy Desktop thật. Tạo Project, sửa tên, đóng ứng dụng, mở lại từ danh sách rồi mở trực tiếp với catalog thử mới. So ID, tên và settings. Gửi lại lệnh phiên cũ phải bị từ chối. Kiểm tra lỗi lưu không làm UI báo thành công.
- Chạy pnpm verify và smoke test bản đóng gói trước nghiệm thu. Đây là tiêu chí cho lần triển khai, chưa phải kết quả kiểm thử Rust/IPC hiện tại.
