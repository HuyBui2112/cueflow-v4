# Quan hệ dữ liệu giữa các Studio

**PO đã duyệt I1–I4 ngày 02/01/2027.** Áp dụng [P1–P5](project-asset-library.md), [E1–E6](video-editor.md) và [S1–S6](subtitle-studio.md). Tài liệu này xác định ai được sửa dữ liệu, bên nhận phải biết gì và cách xử lý khi hai bên không còn cùng phiên bản.

## 1. Ai giữ bản chính?

| Dữ liệu                                                           | Nơi chịu trách nhiệm                    | Quyền của bên sử dụng                                                                                                     |
| ----------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Đăng ký trên máy, vị trí Project                                  | Project Manager                         | Mở theo ID. Đổi tên hoặc chuyển vị trí không đổi định danh tài liệu.                                                      |
| Phiên bản nguồn, stream, liên kết lại, tệp sinh ra                | Asset Library của Project               | Studio chọn phiên bản và luồng. Các lần đặt giữ thông số riêng. Không tự thay nội dung tệp.                               |
| Cắt ghép, tốc độ, lựa chọn hình và tiếng, lớp hiển thị            | Video Editor                            | Studio khác đọc revision và yêu cầu hình hoặc tiếng theo vùng. Đề nghị sửa dựng phải quay lại tài liệu dựng.              |
| Bằng chứng OCR/ASR, lời, duyệt, timing cue, liên kết Visual–Voice | Subtitle Studio                         | Video Editor đặt track đã chọn, đổi vị trí cả lần đặt và kiểu hiển thị. Sửa câu cụ thể mở đúng cue trong Subtitle Studio. |
| Tri thức đã duyệt, phạm vi áp dụng                                | Project, qua thao tác quản lý Knowledge | Dịch dùng snapshot. Có thể gửi đề nghị bổ sung, không cập nhật âm thầm từ một lần dịch.                                   |
| Định nghĩa workflow, lần chạy, kết quả chờ nhận                   | Điều phối trong Project                 | Studio khởi chạy hoặc nhận kết quả. Worker chỉ ghi kết quả vào phạm vi của lần được giao.                                 |
| Thiết lập kết nối agent/MCP                                       | Cài đặt trên máy                        | Project giữ hướng dẫn và tên cấu hình cần dùng. Không mang theo khóa xác thực.                                            |

Thư viện liệt kê tài nguyên và tài liệu. Không nhân đôi nội dung cho từng Studio. Một waveform xuất hiện ở hai nơi vẫn là cache của cùng nguồn, luồng và cấu hình. Đóng tab không xóa tài liệu hoặc chuyển quyền sở hữu.

## 2. Ba cách chuyển giao

| Ý định người dùng | Quy tắc dữ liệu                                                              | Khi bên nguồn thay đổi                                                                            |
| ----------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Dùng lại          | Thêm tham chiếu đến phiên bản đã chọn và thông số lần dùng                   | Hiện bản mới khả dụng nếu có. Không tự đổi theo đầu nhánh.                                        |
| Tạo bản riêng     | Tạo tài liệu và ID phần tử mới, giữ nguồn media chung, ghi quan hệ xuất phát | Sửa một bên không ghi ngược sang bên kia.                                                         |
| Xuất tệp          | Ghi tệp và thông tin lần giao. Khi dùng lại, đăng ký đúng tệp theo P1        | Không tự ghi lại tệp bên ngoài. SRT nhập lại là lần nhập mới, không tự nhận lại trạng thái duyệt. |

Trước khi nhận, kiểm tra cùng Project, phiên bản tồn tại, loại đầu vào, cơ sở thời gian, luồng và quyền ghi. Việc xem lịch sử hoặc sửa văn bản không nhất thiết cần media online. Yêu cầu trỏ sang Project khác phải từ chối. Chuyển bằng tệp ngoài là lựa chọn riêng của người dùng.

### Thông tin tối thiểu cho mỗi lần giao

| Nhóm        | Cần biết                                                                                                | Nếu thiếu                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Căn cứ      | projectId, documentId và revisionId hoặc assetId và versionId, vai trò, phạm vi                         | Không tự lấy phiên bản mới nhất. Chỉ rõ tài liệu hoặc nguồn phải chọn.                                              |
| Ánh xạ      | Gốc thời gian, khoảng [đầu, cuối), clipId, vùng nguồn, stream, offset, tốc độ, PTS và time base khi cần | Chặn phần không ánh xạ được. Phân biệt khoảng trống có chủ ý với nguồn bị thiếu.                                    |
| Mục đích    | OCR, ASR, hiển thị, phối âm, xem xét hay xuất, trạng thái nháp hoặc đã duyệt                            | Không tự dùng nháp thay bản duyệt. Không dùng proxy mất chữ để nhận dạng.                                           |
| Ghi kết quả | Đích, revision đích dự kiến, ID thao tác, đầu vào và cấu hình đã dùng                                   | Nếu đích đã đổi, giữ kết quả riêng để so sánh. Khi cùng thao tác được gửi lại, trả kết quả đã ghi thay vì nhân đôi. |

Các thông tin này có thể được tra theo tham chiếu bất biến. Không cần sao chép toàn bộ timeline hay truyền toàn bộ video qua IPC. Với tài liệu có thay đổi chưa lưu, tạo mốc ổn định cho phần được giao trước khi bắt đầu. Nếu lưu thất bại, báo rõ và không giả định bản trên đĩa giống màn hình.

### A3 · Nhận diện từng lần dùng xuyên bản dựng

Mỗi phụ thuộc phải trả lời được bốn câu hỏi. Bên nào dùng phiên bản nào, dùng để làm gì, dùng phần nào và qua những lần đặt nào? Một đầu vào có thể phục vụ nhiều mục đích. Tách phần phải tính lại khỏi phần chỉ cần người dùng xem xét.

| Mục đích  | Thông tin ảnh hưởng                                     | Khi thay đổi                                                                         |
| --------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Thời gian | Vùng giữ, vị trí, tốc độ, offset và biên nối            | Tính lại ánh xạ và rà cue giao biên.                                                 |
| Hình      | Phiên bản hình, luồng, vùng OCR và lớp thực sự được đọc | Rà bằng chứng hình trong vùng ảnh hưởng.                                             |
| Tiếng     | Luồng, vùng và phép trộn thực dùng                      | Rà ASR nếu tín hiệu đưa vào nhận dạng đã đổi.                                        |
| Văn bản   | Phiên bản lời và phần lời được dùng                     | Rà Visual, Voice hoặc cả hai theo S3.                                                |
| Ngữ cảnh  | Phiên bản tri thức, mốc truyện và lựa chọn theo lượt    | Kiểm tra cả quy tắc mới có thể thay lựa chọn cũ theo K3.                             |
| Trình bày | Font, vị trí, màu, hiệu ứng dùng ở đầu ra               | Rà bố cục và bản xuất. Chỉ tác động OCR nếu nằm trong hình đầu vào OCR.              |
| Truy vết  | Nguồn xuất phát và lịch sử quyết định                   | Giữ dấu vết. Liên kết chỉ để tra cứu không tự buộc chạy lại hoặc tạo vòng tính toán. |

**Ca đối chiếu C03.** Tại bản A lần lưu 4, clip A1 và A2 cùng đặt bản B lần lưu 7. Trong B, clip B3 đọc giây 20–30 của phiên bản nguồn X5. Hai đường sử dụng là A4/A1 → B7/B3 → X5 và A4/A2 → B7/B3 → X5. Giữ phiên bản và ID lần đặt ở từng cấp, kể cả khi hai nhánh ra cùng một frame. Không dùng tên hiển thị để nhận diện.

Giả sử B3 bắt đầu ở giây 0 của B, tốc độ 1×. A1 phát B từ giây 0 tại giây 5 với tốc độ 1×. A2 phát cùng vùng tại giây 30 với tốc độ 2×. Giây 24 của X5 xuất hiện ở giây 9 và 32 trên A. Dời A2 chỉ ảnh hưởng lần thứ hai. Nếu điều tra X5, phải tìm được cả hai. Khi nhận B8 thay B7 cho A2, A1 tiếp tục dùng B7.

Tại từng cấp, lấy giao với vùng được đặt rồi mới chuyển thời gian sang cấp tiếp theo theo E4. Giữ các đoạn riêng qua điểm cắt, chuyển cảnh và các lớp cùng hoạt động. Không suy ra một đường duy nhất từ playhead. Nếu mất quan hệ cha sau tách hoặc gộp thì đưa vào danh sách cần chọn lại theo I4.

## 3. Ví dụ hai chiều Video Editor ↔ Subtitle Studio

1. D1 gồm clip A, clip B và một lần lặp B2 của cùng nguồn B. Người dùng chọn vùng [8, 20) giây chứa B, mốc giao là đầu vùng. Lần đầu, nguồn B ở [10, 22), tốc độ 1×. Lưu clipId của B.
2. Hình nhận dạng còn chữ, hình xuất đã xóa chữ. Thoại có offset +0,2 giây so với nguồn B. Tại giây thứ 2 của vùng, đọc timeline 10, nguồn hình 12 và luồng thoại 11,8. Khoảng không có lời hợp lệ được giữ. Mất tệp thoại thì báo thiếu, không thay bằng nhạc.
3. Subtitle Studio đổi cue vùng [2, 3) thành [10, 11) trên timeline D1 đúng một lần. Giữ thông tin gốc vùng. Hai lần đặt B và B2 không dùng chung liên kết cue. Tạo S1, duyệt rồi đặt toàn vùng phụ đề [8, 20) lên D2 tại giây 8. Câu trên vẫn hiện ở [10, 11).
4. D2 đọc Visual của S1. S1 lấy bằng chứng từ D1. Có thể duyệt đường phụ thuộc D2 → S1 → D1 vì tất cả đều là phiên bản đã lưu. Không để S1 tự lấy đầu nhánh D2 có chữ của chính S1 làm nguồn OCR.
5. Sửa lỗi chính tả tạo S2. Mở D2 vẫn thấy S1. Xem các thay đổi rồi chấp nhận để tạo D3 dùng S2. Nếu người dựng dời lần đặt phụ đề thêm 1 giây, chỉ hình xuất dời đi 1 giây. Mốc kiểm định trong S2 không đổi.

### Cập nhật trong trường hợp có phụ thuộc vòng

Phân biệt cạnh cần đọc nội dung để tính kết quả với liên kết chỉ phục vụ truy vết. Kiểm tra vòng trên các phiên bản thực cần đọc, kể cả qua bản dựng lồng nhau. Cấm bản nháp tự lấy chính nó làm đầu vào. Khi làm phụ đề lại từ D3, chọn các lớp hình và tiếng gốc cần thiết, bỏ lớp chữ vừa đặt theo E5. Nếu chỉ có video đã trộn sẵn, báo giới hạn cho người dùng. Không giả định luôn có hình sạch hoặc thoại tách riêng.

## 4. So sánh và nhận thay đổi theo vùng

Phân biệt **có phiên bản mới**, **phụ thuộc thực đã đổi**, **thiếu dữ liệu** và **chưa duyệt**. Một bản cũ đã giao vẫn đúng với căn cứ của nó. Không dùng một cờ lỗi chung để quyết định chạy lại.

1. So các phiên bản được chọn theo ID lần đặt và quan hệ tách hoặc gộp. Lấy giao của vùng nguồn cũ với phần còn giữ trong bản mới. Nếu một vùng có nhiều ứng viên, hiển thị từng lần dùng thay vì chọn theo tên tệp.
2. Chiếu phần còn lại sang timeline mới bằng tốc độ và điểm đặt của từng clip. Đánh dấu riêng phần giữ nguyên, dịch mốc, đổi nội dung, bị cắt mất, mới thêm hoặc chưa rõ. Khi tách qua điểm cắt, giữ nguyên lời để người dùng quyết định.
3. Đối chiếu từng kênh thực dùng theo bảng dưới. Tổng hợp danh sách cue và nơi sử dụng. Cho nghe, xem trước và xác nhận phạm vi. Khi chỉ nhận một phần, mỗi phiên bản phụ đề vẫn dùng đúng một trục thời gian. Giữ phần chưa nhận trên bản cũ và hiển thị liên kết đối chiếu ở bản mới. Không chép mốc cũ vào trục mới rồi coi như đã khớp.
4. Trước khi ghi, kiểm tra đầu nhánh chưa đổi từ lúc xem trước. Nếu thay đổi, tính lại khác biệt. Lưu phiên bản mới và căn cứ từng phần hoặc hủy trọn thao tác. Không thay các tệp đã xuất.

| Thay đổi                                   | Cần kiểm tra                                                                | Có thể giữ                                        |
| ------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------- |
| Di chuyển nguồn đã xác minh trùng nội dung | Vị trí và khả năng truy cập                                                 | ID phiên bản, timing và duyệt                     |
| Thay hình gốc một đoạn                     | OCR và bằng chứng hình của đoạn đó                                          | ASR nếu luồng thoại và ánh xạ giữ nguyên          |
| Đổi nền, ASR dùng thoại riêng              | Bản phối và bản xuất mới                                                    | ASR, OCR và lời duyệt                             |
| Đổi tốc độ A từ 1,25× thành 1× rồi dồn B   | Câu trên A đổi độ dài. Câu B dời theo biên mới. Câu bắc qua điểm nối cần rà | Văn bản không đổi nghĩa, căn cứ cũ và bản đã giao |
| Đổi tên hoặc cách xưng hô đã duyệt         | Các lượt khớp phạm vi theo [K3](knowledge-context.md) và đầu ra liên quan   | Nguồn nhận dạng, câu độc lập                      |
| Đổi cách đọc số trong Voice                | Cách đọc, dự báo thời lượng, đồng bộ đầu nếu chỉnh timing                   | Visual nếu chữ và thời gian không thay đổi        |
| Chỉ thay font phụ đề trong bản dựng        | Bố cục và khả năng đọc trên hình                                            | Nội dung và quyết định duyệt nghĩa                |

### I4 khi vùng cập nhật cắt qua một nhóm lời

Giả sử hai câu Visual V1, V2 và một Voice W1 dùng chung lời đã duyệt. D1 → D2 giữ được toàn bộ V1 nhưng cắt giữa V2. Tách ba việc cần quyết định.

1. Có thể xác nhận vị trí mới của V1 mà không sửa nghĩa. Ghi rõ phần V2 bị cắt và phần W1 còn liên quan. Nếu V1 liên kết mốc đầu W1, không tự dời W1 khi chưa có ánh xạ hợp lệ.
2. Không tự cắt chữ trong W1 theo tỷ lệ. Cho mở cả nhóm trên D1, xem điểm cắt D2 rồi chọn giữ, biên tập lại hoặc loại phần không còn dùng kèm lý do. Nếu thay nghĩa, quay lại duyệt lời chung theo S3.
3. Phần độc lập ngoài nhóm có thể giao riêng. Chặn hoàn tất cả nhóm nếu còn phần chưa quyết định. Khi xác nhận xong, kiểm tra lại liên kết đầu, khoảng hợp lệ, tình trạng duyệt và lần đặt trên bản dựng đích.

Nếu người dùng hủy trước khi nhận, không đổi tài liệu. Nếu đã nhận một phần rồi mới hủy phần còn lại, giữ lại phần đã xác nhận cùng danh sách việc chưa xử lý. Khôi phục toàn bộ về bản cũ là thao tác riêng theo [R2](revision-recovery.md).

## 5. Ranh giới triển khai

Core kiểm tra tham chiếu, tính ánh xạ và ảnh hưởng một cách xác định. Lớp ứng dụng kiểm tra quyền ghi, lấy phiên bản và điều phối lưu. Adapter chịu trách nhiệm file, IPC, decoder và công cụ ngoài. React hiển thị lựa chọn và gửi ý định. Không lấy vị trí playhead, tab đang mở hoặc proxy làm căn cứ duy nhất cho thao tác chạy lâu.

Voice Studio sau này có thể nhận Voice theo revision và trả audio kèm vùng lời. Motion Studio có thể trả một tài liệu hiển thị có thời lượng. Cả hai là ví dụ kiểm tra khả năng mở rộng. Không bổ sung tính năng, engine hay giao thức mới trong đợt này.

## 6. Quyết định đã duyệt và ca kiểm tra

| Mã  | Quyết định                                                                    | Ca nghiệm thu dự kiến, chưa chạy                                                                                   |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| I1  | Mỗi loại dữ liệu có nơi sửa chính. Phân biệt dùng lại, tạo bản riêng và xuất. | Dời lần đặt không sửa cue gốc. Đổi tên trong kho không ảnh hưởng timeline. Nhập lại SRT không mang theo duyệt giả. |
| I2  | Giao vùng có hệ thời gian, lần đặt và nguồn cụ thể.                           | Thử ví dụ giây 10 với B lặp. Kiểm tra cả khi mất luồng và khi có khoảng im thật.                                   |
| I3  | Xét vòng theo phụ thuộc phiên bản thực.                                       | Mở được D2 → S1 → D1, từ chối tự tham chiếu hoặc vòng gián tiếp. Không OCR lớp chữ vừa đặt.                        |
| I4  | Rà và nhận thay đổi theo vùng, kênh và phiên bản.                             | Sửa một phần giữa hai lần xem trước. Không ghi nhầm bản hoặc tuyên bố hoàn tất khi còn vùng cũ.                    |
