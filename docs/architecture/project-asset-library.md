# Project và Asset Library

**PO đã duyệt P1–P5 ngày 01/01/2027.** Tài liệu bổ sung cho [mô hình dữ liệu](data-model.md) và [phạm vi sản phẩm](../product/PRODUCT.md). Chưa chọn hệ quản trị cơ sở dữ liệu hay triển khai chức năng.

## 1. Phương án đề nghị

Mỗi Project quản lý một thư viện dùng chung cho các Studio. Khi chọn một mục trong thư viện, người dùng cần biết nó đến từ đâu, đang được dùng ở đâu và điều gì sẽ xảy ra khi gỡ nó. Ba câu hỏi này áp dụng cả cho tệp bên ngoài, bản dựng chưa render và sản phẩm do CueFlow tạo.

**Đã chốt** theo PO và PRODUCT.md

- Danh mục ứng dụng và dữ liệu từng Project tách riêng. Mở một Project tại một thời điểm, cho phép nhiều tài liệu. Project mới có thể trống.
- Nhập bằng tham chiếu, không sao chép nguồn. Giữ dữ liệu khi mất liên kết. Gỡ khỏi kho không xóa tệp gốc. Liên kết lại đúng nguồn một lần cho mọi nơi sử dụng trong Project.
- Người dùng tự chia hoặc ghép đoạn theo mạch nội dung. Video Editor hoạt động độc lập. Subtitle Studio nhận bản dựng trực tiếp. Giữ kết quả OCR và ASR ban đầu khi kiểm định.

**Phạm vi phê duyệt** gồm năm quyết định ở mục 7. Các mục 2–5 diễn giải cách áp dụng. Tên thư mục, cấu trúc bảng và trường dữ liệu cụ thể vẫn là đề xuất kỹ thuật. Mục 6 liệt kê các ca chưa chạy.

Tiêu chí quyết định cách lưu là quyền sở hữu, khả năng sử dụng lại và hậu quả nếu mất dữ liệu. Ví dụ cùng là WAV, một tệp do người dùng nhập thuộc nguồn ngoài, một bản thoại tách bằng công cụ có thể là kết quả cần giữ, còn dữ liệu vẽ dạng sóng có thể tạo lại.

## 2. Project và cấu trúc lưu trữ

| Phạm vi           | Dữ liệu                                                                                                                                     | Khi chuyển máy                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Danh mục trên máy | projectId, vị trí thư mục, tên và ảnh xem trước lưu tạm, ghim, lần mở gần nhất, trạng thái                                                  | Đăng ký lại theo ID đọc từ Project. Có thể dựng lại danh mục.                            |
| Project           | id, tên, mô tả, tiêu đề gốc, ngôn ngữ nguồn và đích nếu có, coverAssetId, createdAt, updatedAt, schemaVersion, mặc định dựng, chỉ dẫn riêng | Đi theo Project. Cho phép đổi tên hiển thị mà không đổi ID hay thư mục.                  |
| Nội dung Project  | Kho, quan hệ nguồn, tài liệu và phiên bản, tri thức, duyệt, workflow, tiến độ, tham số và lịch sử xuất                                      | Giữ nguyên ID nội bộ. Kiểm tra nguồn và điều kiện tiếp tục công việc trước khi chạy lại. |
| Riêng máy         | Ánh xạ ổ đĩa, cache, vị trí công cụ, cấu hình agent/MCP và thông tin xác thực                                                               | Thiết lập lại khi cần. Không đóng gói khóa, model hay đường dẫn công cụ vào Project.     |

### Bố trí vật lý minh họa

```text
<project>/
  project.db          Dữ liệu nghiệp vụ, tham chiếu và lịch sử
  media/              Media do CueFlow tạo và cần giữ
  checkpoints/        Tiến độ cần để tiếp tục tác vụ
  exports/            Vị trí xuất gợi ý, người dùng có thể chọn nơi khác

<cache-root>/<projectId>/
  proxies/
  thumbnails/
  waveforms/
```

Chỉ tạo thư mục khi phát sinh dữ liệu. Tên project.db minh họa một điểm mở Project. Dùng đường dẫn tương đối cho tệp do Project quản lý. Với nguồn ngoài, giữ vị trí đã biết và có thể nhóm theo thư mục gốc để đổi ổ đĩa hàng loạt. Vị trí vật lý không quyết định quyền xóa. Một video người dùng tự đặt trong thư mục Project vẫn là nguồn được bảo vệ. Tách cache khỏi dữ liệu phải sao lưu. Không đưa tệp media lớn vào DB.

| Thao tác          | Hành vi đề nghị                                                                                                                                                                                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tạo và mở         | Chỉ đánh dấu sẵn sàng sau khi khởi tạo thành công. Đọc ID và phiên bản dữ liệu trước khi ghi. Nếu DB mới hơn khả năng đọc, dừng mở ghi. Tách lỗi không mở được Project khỏi lỗi thiếu một số nguồn.                                                                               |
| Di chuyển         | Đóng Project, chuyển nguyên thư mục, mở tại vị trí mới. Khi ID cũ còn đăng ký, cho chọn cập nhật vị trí. Nếu cả hai bản cùng tồn tại, giữ nguyên đến khi người dùng xác định bản cần mở.                                                                                          |
| Nhân bản độc lập  | Cấp projectId mới, giữ liên kết nội bộ trong phạm vi bản sao. Hai bản có thể dùng chung nguồn ngoài. Không để cache hoặc job của bản này ghi vào bản kia.                                                                                                                         |
| Sao lưu công việc | Chụp DB nhất quán cùng phiên bản tệp được quản lý và checkpoint cần giữ. Lập danh sách nguồn ngoài và đầu ra chưa được sao lưu. Không gọi đây là bản sao đầy đủ media.                                                                                                            |
| Mở trên máy khác  | Khôi phục thư mục và đăng ký lại. Đổi thư mục gốc nguồn, xem trước từng kết quả khớp. Báo phần còn thiếu. Tạo lại cache. Chưa có chức năng gom nguồn ngoài tự động.                                                                                                               |
| Gỡ khỏi danh mục  | Bỏ đăng ký trên máy, cho mở lại từ đĩa. Không đụng tới dữ liệu Project.                                                                                                                                                                                                           |
| Xóa Project       | Tách khỏi thao tác gỡ. Tạm dừng job trước. Hiển thị danh sách và dung lượng dữ liệu sẽ mất. Chỉ cho xóa DB và dữ liệu nội bộ đã xác định quyền sở hữu sau xác nhận riêng, ưu tiên có thể phục hồi. Giữ nguồn ngoài, bản xuất và tệp không nhận diện. Không xóa đệ quy cả thư mục. |

## 3. Mô hình thư viện và cách tổ chức

**Asset Library là cách nhìn chung** trên các tài nguyên dùng được. Một bản dựng xuất hiện trong kho bằng tham chiếu đến Document. Không tạo thêm video giả hay sao chép dữ liệu timeline. Tài liệu phụ đề và các track cũng có thể được chọn từ kho mà không phải xuất SRT.

| Đối tượng đề nghị   | Dữ liệu tối thiểu                                                                             | Ý nghĩa                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Asset               | id, projectId, displayName, kind, origin, currentVersionId                                    | Danh tính ổn định của một tài nguyên dạng tệp, mở rộng định nghĩa Asset trong data-model.md để bao gồm media do Project tạo. |
| AssetVersion        | id, assetId, locator, fingerprint, size, mtime, duration, streams, availability, producerRef? | Nội dung và thông tin để tìm lại. Mỗi phiên bản có thể đổi vị trí. Thay nội dung tạo phiên bản khác.                         |
| Stream              | versionId, index, type, codec, timeBase, duration, thông số hình hoặc tiếng                   | Phân biệt nhiều luồng, ví dụ thoại Trung và nhạc nền trong cùng một tệp.                                                     |
| MediaBinding        | id, targetRef, role, versionId, streamIndex?, offsetUs, active                                | Chọn luồng theo vai trò cho nhóm nguồn hoặc lần dùng cụ thể. Một phiên bản có thể xuất hiện trong nhiều binding.             |
| Document / Revision | documentId, kind, revisionId, inputRefs                                                       | Bản dựng và tài liệu phụ đề. Lần xử lý đã chạy phải ghi đúng revision đầu vào.                                               |
| Artifact            | id, runId?, inputRefs, settings, outputRef, state                                             | Ghi nguồn gốc kết quả. Nếu đầu ra là media tái sử dụng, outputRef trỏ tới AssetVersion đã tạo, cùng một tệp vật lý.          |
| Folder / Tag        | folderId, parentId, name / tagId, name                                                        | Thư mục ảo lồng nhau, một vị trí chính mỗi mục, nhiều tag. Cùng một tài nguyên có thể thuộc nhiều bộ lọc.                    |

- **Tổ chức** — Mở kho trống, cho tự tạo thư mục. Gợi ý bộ lọc theo loại, vai trò, nguồn gốc, thiếu tệp, đang dùng hoặc chưa dùng. Đổi tên, chuyển thư mục và gắn tag chỉ sửa metadata. Khi bỏ thư mục, đưa mục con về thư mục cha. Không tự tạo thư mục theo số tập.
- **Vai trò** — Tách loại audio/video khỏi vai trò thoại, nền, hình sạch hoặc tham chiếu. Mỗi đích chỉ có một lựa chọn mặc định đang hoạt động cho một vai trò. Người dựng vẫn có thể trộn nhiều track. Chỉ dùng offset cho nguồn cùng tốc độ và khớp thời gian. Nếu đã cắt hoặc đổi tốc độ, cần ánh xạ timeline.
- **Nơi sử dụng** — Từ một nguồn tra được clip, tài liệu, phiên bản còn giữ, job và đầu ra liên quan. Phân biệt đầu vào còn cần để mở lại với dấu vết lịch sử chỉ dùng để tra cứu. Tính trạng thái đang dùng từ quan hệ thực thay vì một cờ người dùng tự đặt.
- **Quyền sở hữu** — Tách origin (nhập hoặc sinh ra), quyền quản lý tệp, tình trạng truy cập và tình trạng còn phù hợp với đầu vào. Ví dụ, một tệp thoại cũ vẫn đọc được dù bản dựng mới đã thay đổi.

### A2 · Quyền quản lý và lưu giữ tệp

Xét ba thuộc tính riêng cho từng tệp ở phiên bản đang dùng. Nguồn gốc mô tả cách có tệp. Quyền quản lý xác định bên có thể quản lý vòng đời tệp. Chính sách lưu giữ giới hạn những thao tác được phép. Quyền quản lý chỉ áp dụng trong phạm vi Project tương ứng.

| Ví dụ                                                 | Nguồn gốc                          | Quyền quản lý    | Lưu giữ                                                       |
| ----------------------------------------------------- | ---------------------------------- | ---------------- | ------------------------------------------------------------- |
| Video người dùng đặt trong thư mục Project            | Nhập                               | Bên ngoài        | Bảo vệ, chỉ gỡ tham chiếu                                     |
| Thoại tách hoặc hình sạch do A tạo                    | Sinh ra                            | Project A        | Cần giữ, không dọn cùng cache                                 |
| Cùng hình sạch được B nhập                            | Nhập vào B, giữ dấu vết A nếu biết | B chỉ tham chiếu | B không xóa tệp của A                                         |
| Proxy do A tạo                                        | Sinh ra                            | Project A        | Có thể tái tạo nếu còn nguồn và không có phụ thuộc cần bảo vệ |
| SRT hoặc video đã xuất, kể cả nằm trong thư mục dự án | Xuất                               | Người dùng       | Bảo vệ sau khi giao                                           |

**Ca C02.** Trước khi dọn hoặc xóa A, kiểm tra quyền quản lý, chính sách lưu giữ, các tham chiếu còn sống trong A và các tham chiếu ngoài đã biết. Nếu B dùng clean.mp4, hiển thị B trong danh sách ảnh hưởng và giữ tệp đó khi xóa A. Không gộp tài liệu A và B. B vẫn dùng tệp ngoài theo P1. Nếu xóa B trước thì chỉ gỡ tham chiếu của B.

Không thể bảo đảm phát hiện Project chưa đăng ký, ngoại tuyến hoặc ở máy khác. Khi không xác minh được, hiển thị giới hạn kiểm tra và mặc định giữ những kết quả sản xuất đó. Không diễn giải “không tìm thấy nơi dùng” thành quyền xóa. Tệp không rõ chủ, tệp đã bị thay nội dung và tệp được bảo vệ không được xóa hàng loạt. Nếu một tệp thuộc nhiều nhóm, ưu tiên chính sách bảo vệ cao hơn. Không suy từ tên, đường dẫn hoặc đuôi tệp.

## 4. Kết quả từ cùng một video được quản lý thế nào?

Các hàng dưới đây phân loại kết quả nếu có. Không đưa thêm engine tách tiếng, xóa chữ hay TTS vào phạm vi triển khai.

| Kết quả                           | Lưu ở đâu                                                                      | Hiển thị và dùng lại                                                                              | Khi dọn dữ liệu                                                             |
| --------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Video, ảnh, audio, SRT nhập ngoài | Tệp gốc tại chỗ, DB giữ tham chiếu                                             | Mục nguồn trong kho. Có thể dùng ở nhiều tài liệu.                                                | Chỉ gỡ liên kết. Không xóa tệp.                                             |
| Giọng nói đã tách                 | media/ nếu CueFlow sinh, tham chiếu nếu nhập ngoài                             | Asset audio vai trò thoại. Dùng cho sóng thoại, nghe đối chiếu, ASR.                              | Giữ khi dọn cache, kể cả khi có thể chạy tách lại.                          |
| Nhạc nền đã tách                  | Như giọng nói                                                                  | Asset audio vai trò nền, trộn độc lập.                                                            | Như giọng nói.                                                              |
| Hình đã xóa phụ đề cứng           | Nếu là hiệu ứng thì lưu tham số trong revision. Nếu đã sinh tệp thì lưu media/ | Hiệu ứng theo bản dựng hoặc Asset video vai trò hình sạch. Vẫn giữ hình có chữ cho OCR.           | Bảo toàn phiên bản và nguồn có chữ.                                         |
| Proxy                             | Cache theo phiên bản nguồn và cấu hình                                         | Ẩn khỏi danh sách nội dung, báo trạng thái proxy trên nguồn. Dùng để dựng nhẹ.                    | Tạo lại được. Cảnh báo nếu nguồn đang mất và đây là bản xem duy nhất.       |
| Waveform, thumbnail               | Cache theo phiên bản, luồng và thông số tạo                                    | Hiển thị trên giao diện, không tạo mục Asset. Tắt tiếng nhúng vẫn xem được sóng thoại.            | Tạo lại khi cần.                                                            |
| OCR, ASR                          | DB giữ bản thô, mốc, engine, model, thiết lập, nguồn và phiên bản              | Hai track của tài liệu phụ đề. Truy cập từ kho qua tài liệu. Có thể lấy lại làm căn cứ kiểm định. | Không dọn cùng cache. Chạy lại tạo kết quả riêng, không ghi đè phần đã sửa. |
| Bản dựng chưa render              | Document và Revision trong DB                                                  | Mục bản dựng trong kho. Chọn trực tiếp làm đầu vào cho Studio khác.                               | Giữ revision đang được tham chiếu.                                          |
| Visual.srt, Voice.srt, video xuất | Vị trí xuất đã chọn và lịch sử trong DB                                        | Xem trong danh sách đầu ra. Khi chọn dùng lại trong kho, liên kết chính tệp đã xuất.              | Giữ tệp khi gỡ liên kết hoặc xóa Project.                                   |

**Điểm quan trọng cho Vietsub** — Nếu hình xuất đã xóa chữ, OCR phải đọc phiên bản hình còn chữ theo cùng các đoạn cắt và tốc độ. Nếu video đã tắt tiếng nhúng, ASR vẫn có thể đọc luồng thoại gốc. Lưu riêng lựa chọn hình cho OCR, tiếng cho ASR và bản dựng làm mốc. Không tự lấy hình sạch, tiếng đã trộn hoặc proxy chất lượng thấp để thay cho bằng chứng bị thiếu. Nếu một đoạn không có nguồn tương ứng, báo đúng khoảng cần xử lý.

## 5. Nhập trùng, mất nguồn và thay thế

| Tình huống                                    | Cách xử lý                                                                                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhập lại cùng tệp không đổi                   | Dùng lại Asset hiện có. Kéo vào timeline nhiều lần tạo các Clip độc lập.                                                                                                                          |
| Cùng tên, khác thư mục                        | Giữ riêng. Tên, kích thước và mtime chỉ hỗ trợ tìm ứng viên. Không tự gộp theo tên hoặc độ dài.                                                                                                   |
| Hai đường dẫn khác nhau, nội dung có vẻ giống | Cho xem ứng viên trùng, lựa chọn dùng lại hoặc giữ riêng. Tránh quét toàn bộ video lớn khi nhập nếu chưa cần xác minh.                                                                            |
| Mất tệp hoặc ổ đĩa offline                    | Giữ metadata, timing và mọi lần sử dụng. Cho mở phần còn lại. Chỉ chặn thao tác cần đúng nguồn đang thiếu.                                                                                        |
| Đổi tên hoặc chuyển máy, khớp đúng nội dung   | Cập nhật locator tại một nơi, giữ versionId và duyệt. Đổi thư mục gốc hàng loạt phải xem trước các trường hợp mơ hồ.                                                                              |
| Tệp ở đường dẫn cũ đã bị ghi đè               | Báo nội dung thay đổi. Nếu chưa đủ chứng cứ, yêu cầu người dùng xác nhận. Không giả định lưu revision có thể khôi phục byte nguồn ngoài đã mất.                                                   |
| Thay bằng bản khác                            | Xem trước thay đổi luồng, thời lượng, vùng vượt biên, đồng bộ và các nơi bị ảnh hưởng. Cho chọn một clip hoặc nhóm nơi dùng. Tạo phiên bản mới và giữ lịch sử. Không tự co giãn hoặc cắt mất cue. |
| Gỡ mục đang dùng                              | Hiện danh sách phụ thuộc. Cho ẩn khỏi kho trong khi giữ tham chiếu. Muốn thay hoặc tháo khỏi tài liệu phải thao tác riêng. Không xóa dây chuyền.                                                  |

Khi thay nguồn, đánh dấu cần rà theo đầu vào thực tế. Ví dụ chỉ thay nền, không đổi lời, hình hay timing thì không yêu cầu chạy lại OCR hoặc ASR đã dùng thoại riêng. Nếu ASR từng dùng bản trộn có nền cũ, kết quả đó chịu ảnh hưởng. Job trả muộn phải ghi vào đúng bản đầu vào, không thay bản đang sửa.

## 6. Các ca nghiệm thu đề xuất

**NOT TESTED** — Chưa có triển khai. Dùng các ca này để duyệt hành vi trước khi viết schema.

1. Nhập video 20 GB hai lần, dùng tại hai Studio và ba clip. Kiểm tra chỉ một nguồn, không phát sinh bản sao video, sửa trim một clip không đổi hai clip kia.
2. Ghép cuối video tổng hợp với hai tập lẻ đã bỏ intro. Tắt tiếng nhúng, dùng thoại riêng và hình sạch để xuất. Xác nhận OCR đọc đúng hình có chữ, ASR đọc đúng thoại, cả hai theo mốc sau ghép.
3. Dùng cùng tệp thoại ở hai bản dựng với offset khác nhau. Đổi offset một nơi, bản còn lại giữ nguyên. Liên kết lại đúng tệp một lần, cả hai hoạt động.
4. Chuyển ổ nguồn có hai tệp trùng tên. Chỉ cập nhật các kết quả đã khớp, giữ trường hợp mơ hồ để chọn. Đóng mở lại không mất cue hay trạng thái duyệt.
5. Thay bằng video ngắn hơn. Báo chính xác clip vượt biên, không tự đổi phần đã duyệt. Kiểm tra bản cũ báo thiếu nếu tệp gốc không còn.
6. Dọn cache sau khi đã sửa OCR. Proxy và sóng có thể tạo lại, lời thoại, hình sạch, OCR thô, câu sửa và bản xuất còn nguyên.
7. Khôi phục trên máy khác khi chưa gắn ổ media. Mở được tài liệu và biết nguồn nào thiếu. Đăng ký lại không tạo Project trùng.
8. Gỡ đăng ký rồi mở lại. Thử xóa trên Project thử nghiệm có tệp nhập bên trong thư mục, tệp ngoài và bản xuất. Cả ba loại tệp được bảo vệ.

## 7. Quyết định đã duyệt

| Mã  | Quyết định                                                                                                                    | Đánh đổi                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| P1  | Thư mục Project tự chứa DB và kết quả cần giữ, tham chiếu nguồn ngoài. Bản sao lưu công việc liệt kê nguồn phải chuyển riêng. | Nhẹ hơn khi di chuyển, cần mang theo nguồn nếu đổi máy.                 |
| P2  | Một thư viện hiển thị cả Asset và Document. Dùng thư mục ảo cùng tag.                                                         | Dễ tìm xuyên Studio, cần phân biệt rõ loại mục và vị trí thật trên đĩa. |
| P3  | Giữ thoại, nền, hình sạch đã tạo và dữ liệu nhận dạng. Chỉ xem proxy, waveform, thumbnail là cache trong các ví dụ trên.      | Tốn dung lượng hơn, tránh mất kết quả xử lý tốn công.                   |
| P4  | Liên kết lại đúng nguồn áp dụng cho mọi nơi. Thay nội dung phải chọn phạm vi và xem ảnh hưởng.                                | Thêm một bước khi thay nguồn, bảo vệ các bản đã duyệt.                  |
| P5  | Gỡ khỏi danh mục là thao tác thông thường. Xóa dữ liệu Project cần xác nhận riêng và bảo vệ bản xuất.                         | Sau khi xóa vẫn có thể còn tệp trên đĩa.                                |

## 8. Căn cứ đối chiếu

Đường dẫn mã tính từ gốc mỗi repo. Chỉ khảo sát, không sao chép mã. Các lựa chọn trên là đề xuất riêng cho CueFlow.

| Nguồn                                                                                                                                                                                                                                                                                                                                             | Điều xác minh được và giới hạn áp dụng                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1, bản thư mục không có Git, tools/shared.ts                                                                                                                                                                                                                                                                                                     | episodeKey hỗ trợ nhóm theo tên, originalTimings giữ mốc. Tên chỉ nên hỗ trợ nhận diện ban đầu.                                                                                                                                 |
| V2 027b719, crates/database/migrations/catalog_001.sql và series_001.sql                                                                                                                                                                                                                                                                          | Danh mục có trạng thái offline và conflict, video giữ media_path. Kế thừa cách tách danh mục, tránh lặp vị trí nguồn trên từng lần dùng.                                                                                        |
| V3 21f5528, src-tauri/migrations/series/0001_initial.sql và 0002_media.sql                                                                                                                                                                                                                                                                        | Có fingerprint, original_asset_id, stream, offset và chỉ mục duy nhất cho vai trò active mỗi đích. asset_id là khóa chính của asset_bindings nên cùng một ID không thể có hai binding độc lập. V4 đề nghị ID riêng cho binding. |
| OpenCut e668010, apps/desktop/src/panels/browser.rs                                                                                                                                                                                                                                                                                               | Browser là panel GPUI chưa chứa trạng thái kho. Không đủ căn cứ để kế thừa kiến trúc lưu trữ từ panel này.                                                                                                                      |
| OpenTimelineIO 8d601ce, src/opentimelineio/clip.h, mediaReference.h, missingReference.h                                                                                                                                                                                                                                                           | Có khóa chọn tham chiếu đang dùng, khoảng khả dụng và tham chiếu thiếu vẫn giữ metadata. Hữu ích cho trao đổi timeline. Quyền sở hữu tệp và chính sách xóa vẫn do CueFlow quyết định.                                           |
| [Final Cut Pro – Relink clips](https://support.apple.com/guide/final-cut-pro/relink-clips-to-media-files-ver26f5c8c9/mac)                                                                                                                                                                                                                         | Phân biệt clip với media, có thể liên kết lại nguồn gốc hoặc proxy. CueFlow đề nghị tách rõ việc đổi vị trí và thay nội dung.                                                                                                   |
| [Kdenlive – Folders](https://docs.kdenlive.org/en/project_and_asset_management/project_bin/project_bin_use_folders.html), [Proxy settings](https://docs.kdenlive.org/en/project_and_asset_management/project_settings/proxy_settings.html), [Archiving](https://docs.kdenlive.org/en/project_and_asset_management/file_management/archiving.html) | Thư mục lồng nhau, proxy cho dựng, nguồn gốc cho render. Đóng gói kèm media là thao tác riêng có sao chép. CueFlow hiện chỉ đề xuất sao lưu công việc và danh sách nguồn ngoài.                                                 |

Chưa đo chi phí nhận diện trùng trên tệp lớn, chưa kiểm chứng relink hàng loạt hay phục hồi checkpoint giữa hai máy. Chưa đề xuất tự động đóng gói toàn bộ media hoặc chia sẻ kho xuyên Project.
