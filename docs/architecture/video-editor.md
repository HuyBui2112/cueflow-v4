# Video Editor — Mô hình dữ liệu bản dựng

**PO đã duyệt E1–E6 ngày 01/01/2027.** Phạm vi phê duyệt là sáu quyết định ở mục 7. Chi tiết triển khai vẫn là đề xuất. Chưa chọn media engine hay schema lưu trữ.

## 1. Một bản dựng đi qua các Studio như thế nào?

Theo [PRODUCT.md](../product/PRODUCT.md) và [P1–P5 đã duyệt](project-asset-library.md#7-quyết-định-đã-duyệt), người dùng có thể dựng độc lập, làm phụ đề trên bản dựng chưa render và quay lại hoàn thiện video. Tệp nguồn, tập phim và đoạn làm việc có thể có ranh giới khác nhau. Không áp thời lượng tối thiểu, tối đa hay quy tắc tự chia.

**Đề nghị dùng chính Timeline Document làm đơn vị lưu một bản dựng.** Người dùng có thể thử nhiều điểm cắt trong một timeline, sau đó chọn một vùng để tạo bản dựng riêng khi muốn theo dõi và sửa độc lập. Không cần khai báo tập, tạo phụ đề hoặc xuất video trước.

| Thao tác thực tế                                         | Dữ liệu được tạo hoặc thay đổi                                                                                                                                         |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nhập một video tổng hợp và hai tập lẻ                    | Ba Asset trong kho, chưa phát sinh clip.                                                                                                                               |
| Chọn phần cuối video tổng hợp và nối hai tập đã bỏ intro | Một tài liệu dựng, ba lần đặt nguồn. Mỗi lần đặt giữ vùng nguồn riêng.                                                                                                 |
| Tạo bản dựng riêng từ một vùng đang chọn                 | Tài liệu mới có gốc thời gian 0. Cắt các clip theo giao với vùng chọn, giữ khoảng trống, cấp ID mới và lưu quan hệ với bản gốc. Hai bản sửa độc lập, dùng chung media. |
| Làm ngay một tập mới dài ba phút                         | Một clip dùng toàn bộ nguồn. Không cần đi qua bước ghép.                                                                                                               |
| Làm phụ đề cho bản dựng A                                | Tài liệu phụ đề S trỏ đến A ở phiên bản R1 và các nguồn hình, tiếng đã chọn.                                                                                           |
| Thêm Visual vào A rồi hoàn thiện hình, nhạc              | Tạo R2 tham chiếu bản đã chọn của S. S vẫn dựa trên R1. Không tự chạy lại nhận dạng chỉ vì thêm lớp chữ.                                                               |

## 2. Từ điển đối tượng đề xuất

Các tên dưới đây mô tả dữ liệu nghiệp vụ, chưa quy định mỗi dòng phải có bảng riêng.

| Đối tượng                | Thuộc tính cần giữ                                                                                                               | Quan hệ và quy tắc                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timeline Document        | id, projectId, title, headRevisionId                                                                                             | Một bản dựng có nhiều revision. Thư viện mở tài liệu theo ID, kể cả khi đổi tên.                                                                                                                      |
| Timeline Revision        | id, documentId, parentRevisionId?, canvasWidth, canvasHeight, frameRate, audioSampleRate, defaultSpeedPpm, trackOrder, inputRefs | Lưu cấu hình cần tái hiện bản dựng. Lấy mặc định từ Project khi tạo. Thay mặc định Project không tự sửa bản đã lưu. Thời lượng suy từ biên cuối nội dung, kể cả phần bị ẩn hoặc tắt tiếng.            |
| Track                    | id, kind, name, locked, hidden, muted, gainDb                                                                                    | Chứa các lần đặt theo cùng một trục thời gian. Thứ tự trong trackOrder quyết định lớp hình. Âm thanh của các track được trộn.                                                                         |
| Clip                     | id, trackId, sourceRef, originalRange, keepRange, start, speedOverridePpm?, bindingRefs, muteEmbedded, gainDb, derivedFrom?      | Một lần đặt nguồn có thời lượng. sourceRef trỏ đúng AssetVersion hoặc revision tài liệu có thời gian. Thời lượng hiển thị suy từ vùng giữ và tốc độ.                                                  |
| Layer                    | id, ownerRef, contentRef?, transform, opacity, crop?, style, coordinateSpace                                                     | Phần hiển thị của clip, ảnh, chữ hoặc phụ đề. Kế thừa thời gian của đối tượng sở hữu. Lưu vị trí, kích thước, xoay, điểm neo theo canvas tham chiếu.                                                  |
| Phần tử tạo trong editor | id, trackId, kind, start, duration, payload                                                                                      | Ảnh tĩnh, tiêu đề, hình khối có thời lượng do người dựng chọn. Ảnh trỏ AssetVersion. Chữ tự nhập lưu nội dung trực tiếp. Không gán vùng nguồn video giả.                                              |
| MediaBinding             | id, targetRef, role, versionId, streamIndex, offsetUs                                                                            | Gắn hình gốc, hình sạch, tiếng nhúng, thoại, nền theo [mô hình thư viện](project-asset-library.md). Một tệp có thể có nhiều lần gắn. Revision giữ lựa chọn thực tế, kể cả khi mặc định trong kho đổi. |
| Subtitle placement       | id, trackId, subtitleRevisionId, role, sourceRange, start, styleRef                                                              | Chọn track Visual đã duyệt và vùng sử dụng. Lời và cue thuộc tài liệu phụ đề. Bố cục hiển thị thuộc bản dựng. Voice dạng văn bản chưa phải một luồng âm thanh.                                        |
| ViewState                | documentId, playhead, zoom, selection, scroll, previewRate                                                                       | Riêng giao diện. Đổi tốc độ xem, kéo playhead, phóng to không tạo revision sản xuất.                                                                                                                  |

**Track, clip và layer khác nhau thế nào?** Với hai đoạn video ghép nối, có thể dùng một track hình và hai clip. Logo nằm trên track hình phía trên, có một lần đặt ảnh và lớp hiển thị điều khiển vị trí, độ trong suốt. Đổi vị trí logo không thay tệp ảnh. Không lưu một bản sao timing độc lập ở layer nếu đã có clip sở hữu.

### Hiệu ứng và chuyển cảnh về sau

| Đối tượng  | Phạm vi và thuộc tính                                                       | Ví dụ                                                                                                                   |
| ---------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Effect     | id, ownerRef, type, implementationVersion, order, enabled, parameters       | Blur theo vùng trên clip. Thứ tự crop rồi blur có thể cho kết quả khác blur rồi crop. Giữ thông số khi tắt.             |
| Keyframe   | ownerRef, parameterPath, localTime, value, interpolation                    | Opacity của logo từ 0 đến 1. Dùng thời gian cục bộ của phần tử sau đổi tốc độ. Khi di chuyển phần tử, keyframe đi cùng. |
| Transition | id, trackId, leftClipId, rightClipId, type, beforeCut, afterCut, parameters | Hòa hình quanh điểm nối. Phải có đủ phần nguồn dư ở hai phía. Thiếu nguồn thì báo và cho rút ngắn hoặc bỏ chuyển cảnh.  |

Các đối tượng này để kiểm tra khả năng mở rộng. Chưa cần hệ plugin, bộ nội suy hay engine hiệu ứng cho luồng cắt ghép đầu tiên. Khi tạo bản dựng từ vùng chọn có hiệu ứng cắt ngang biên, phải bảo toàn kết quả tại biên hoặc báo thao tác chưa hỗ trợ trước khi tạo.

## 3. Quy tắc chỉnh sửa

| Thao tác                                     | Hành vi đề nghị                                                                                                                                                               |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tách tại playhead                            | Chỉ tách bên trong clip. Ánh xạ điểm cắt về nguồn một lần. Tạo hai ID mới có cùng cha và cùng biên nối. Mỗi phần giữ vùng chia của mình để trim. Không tạo phần dài 0.        |
| Trim                                         | Giữ vùng ban đầu để có thể nới lại. Bắt buộc originalIn ≤ keepIn < keepOut ≤ originalOut. Dời tay nắm trái trong chế độ thường giữ nguyên vị trí biên phải.                   |
| Nối đoạn                                     | Đặt biên đầu đoạn sau đúng biên cuối đoạn trước. Mỗi clip giữ ID, nguồn, tốc độ và thông số riêng. Không cần ghép thành file vật lý.                                          |
| Di chuyển, sao chép                          | Di chuyển giữ ID. Sao chép tạo ID mới dùng chung nguồn. Sửa gain, trim hay transform ở bản sao chỉ tác động bản sao.                                                          |
| Xóa thường                                   | Gỡ lần đặt, giữ khoảng trống và vị trí các phần khác. Nếu xóa phần tử cuối, tính lại biên cuối. Không xóa Asset.                                                              |
| Xóa khép khoảng hoặc thay tốc độ có dồn đoạn | Người dùng chọn phạm vi track cần dịch. Xem trước các phần bị ảnh hưởng. Nếu vướng khóa, đè clip hoặc phá liên kết cần giữ, hủy toàn bộ thao tác và báo nguyên nhân.          |
| Thay tốc độ                                  | Giữ vùng nguồn và điểm đặt, tính lại biên cuối. Mặc định không dịch clip sau. Nếu thiếu chỗ, cho chọn dồn đoạn hoặc hủy. Override giữ tốc độ riêng khi đổi mặc định timeline. |
| Ẩn, mute, khóa                               | Ẩn loại hình khỏi đầu ra, mute loại tiếng, khóa ngăn sửa. Ba trạng thái độc lập. Track bị khóa vẫn tham gia phát.                                                             |

**Khoảng trống và chồng lớp.** Không có hình tại một mốc thì dùng nền canvas, mặc định đen. Không có tiếng thì im lặng. Cùng track không cho chồng tự do. Chuyển cảnh được khai báo là ngoại lệ có hai đầu vào. Khác track cho phép chồng, tổng hợp hình từ dưới lên và trộn các luồng tiếng được bật. Tránh phát hai lần thoại khi cùng luồng vừa là tiếng nhúng vừa được đặt trên track audio.

**Ba loại quan hệ cần tách riêng**

- Tệp thoại đồng bộ với hình qua binding dùng chung phép cắt và tốc độ của clip. Nếu đã có các lần cắt khác nhau, một offset không đủ để khớp hai nguồn.
- Chọn nhiều clip để di chuyển là thao tác biên tập. Không mặc định tạo liên kết vĩnh viễn. Clip audio độc lập chỉ bị dịch nếu thuộc phạm vi người dùng chọn.
- Liên kết tùy chọn Voice → Visual của Subtitle Studio chỉ cập nhật mốc đầu theo yêu cầu đã xác nhận. Không tự đồng bộ điểm cuối, không sửa OCR hoặc ASR. Nếu mốc đầu mới vượt biên cuối, báo xung đột.

### M03 · Phân biệt dấu mốc, ghi chú và vấn đề cần xử lý

| Loại       | Ví dụ                            | Quy tắc khi sửa dựng                                                                                             |
| ---------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Marker     | 12:30 bắt đầu tập 5              | Dấu tại một điểm, có nhãn. Phân biệt mốc cố định trên timeline và mốc bám lần đặt. Không cần quy trình duyệt.    |
| Annotation | 13:04–13:12 là hồi tưởng         | Ghi chú có tác giả tại một điểm, khoảng hoặc đối tượng. Khi vùng bị cắt, giữ căn cứ cũ và báo đoạn mất liên kết. |
| Finding    | 13:06–13:08 có thể thiếu lời OCR | Gắn vấn đề với phiên bản, bằng chứng và phạm vi. Cho xác nhận, bác bỏ hoặc ghi nhận đã xử lý kèm căn cứ.         |

Khi dồn đoạn, mốc cố định giữ thời gian dựng. Mốc bám clip đi theo nội dung qua đường sử dụng cụ thể theo [A3](studio-integration.md). Nếu phần nguồn bị loại, không tự chuyển mốc sang clip hàng xóm. Khi có nhiều vị trí ứng viên, cho người dùng chọn lại. Xóa ghi chú không đóng vấn đề liên quan. Nếu phát hiện vấn đề từ ghi chú, tạo Finding có tham chiếu về ghi chú gốc. Không xuất các thông tin này vào lời SRT.

## 4. Thời gian dùng chung cho hình, tiếng và phụ đề

Kế thừa ba hệ thời gian V3 và đối chiếu [M01.02C, mục 3](../milestones/M01/M01.02C/REPORT-M01.02C.md). Đây là quy ước đề nghị, chưa phải kết quả đo.

| Hệ         | Gốc thời gian                                                                    | Ví dụ                              |
| ---------- | -------------------------------------------------------------------------------- | ---------------------------------- |
| Nguồn S    | Đầu nguồn đã chuẩn hóa theo mốc trình chiếu, giữ PTS và time base gốc từng luồng | Giây 12 trong tập lẻ               |
| Cục bộ L   | Đầu phần giữ sau khi áp dụng tốc độ                                              | Giây 2 kể từ lúc clip bắt đầu phát |
| Timeline T | Đầu bản dựng                                                                     | Giây 10 của bản dựng               |

Với tốc độ đều dương r = speedPpm / 1.000.000, dùng các mốc cùng đơn vị.

```text
L = T − start
S = keepIn + L × r
T = start + (S − keepIn) / r
end = start + (keepOut − keepIn) / r
```

- Tra chiều ngược cần clipId và revision vì cùng một nguồn có thể xuất hiện nhiều lần. Trả tất cả lần khớp nếu tìm từ thư viện. Với offset dương, luồng phụ bắt đầu muộn. Lấy thời gian nguồn nhóm trừ offset trước khi tra PTS của luồng phụ. Ngoài vùng có dữ liệu phải báo thiếu cho nhận dạng.
- Dùng µs nguyên cho mốc do người dùng nhập, tốc độ ppm dương, FPS phân số. Giữ số hữu tỉ chính xác cho biên suy ra từ PTS, phép chia tốc độ và chuỗi điểm nối, kể cả khi lưu rồi mở lại. Không ép điểm tách về µs nếu làm lệch biên. Kiểm tra tràn và truyền số lớn qua IPC dưới dạng chuỗi số nguyên hoặc cặp tử và mẫu an toàn.
- Khoảng [đầu, cuối) gồm đầu, loại cuối. Tại điểm cắt thông thường, clip bên phải sở hữu mốc. Với VFR tìm frame có PTS ≤ S < PTS kế tiếp theo thứ tự trình chiếu. Dùng thời lượng trình chiếu hợp lệ cho frame cuối. Nếu thiếu căn cứ thì báo chưa xác định. Không suy từ FPS trung bình.
- Chỉ làm tròn ở biên tiêu thụ, gần nhất và hòa chọn số chẵn. Với thời gian tính bằng giây, số mẫu audio bằng round(end × Hz) − round(start × Hz). Đổi SRT sang ms theo biên tuyệt đối. Báo cue co về 0. Không đẩy các cue sau để bù.
- Theo E4, tua xem, xuất hình và truy xuất bằng chứng dùng cùng phép ánh xạ. Khi xuất lấy frame phủ biên trái như khi xem. Chưa đo độ chính xác trên VFR. Tốc độ biến thiên, đảo chiều và giữ nguyên cao độ chưa được quyết định.

### Ví dụ tính tay để PO đối chiếu

Giả sử ba clip nối liền, đơn vị giây, bỏ qua chuyển cảnh.

| Clip                   | Nguồn giữ | Tốc độ | Thời lượng dựng | Khoảng timeline |
| ---------------------- | --------- | ------ | --------------- | --------------- |
| A, cuối video tổng hợp | [90, 100) | 1,25×  | 8               | [0, 8)          |
| B, tập lẻ bỏ intro     | [10, 22)  | 1×     | 12              | [8, 20)         |
| C, tập kế tiếp         | [5, 13)   | 0,8×   | 10              | [20, 30)        |

- Ngay trước giây 8 vẫn ở A. Tại giây 8 chuyển sang giây 10 của B. Tại giây 10 đọc giây 12 của B. Nếu luồng thoại B bắt đầu muộn 0,2 giây so với đầu nguồn, đọc giây 11,8 của tệp thoại. Tại giây 30 không còn clip.
- Nếu đổi A sang 1× và chọn dồn cả ba đoạn, B bắt đầu tại giây 10, C tại giây 22. Câu từng ở [10, 11) trên B có vị trí đề nghị mới [12, 13). Nếu không dồn, A sẽ chồng B hai giây nên cần giải quyết trước khi lưu.
- Nếu B xuất hiện hai lần, chỉ dùng giây 12 của nguồn B sẽ không biết cue thuộc lần nào. Khi một cue đi qua điểm cắt, lưu từng phần bằng chứng theo clip và giữ nguyên câu gốc để rà. Không tự chia lời theo tỉ lệ thời gian.

## 5. Hợp đồng với Subtitle Studio

Mỗi lần nhận dạng ghi rõ revision cơ sở, phạm vi timeline, clipId, phiên bản nguồn, stream, vai trò và ánh xạ thời gian thực dùng. Khi nhiều track chồng nhau, hiển thị lựa chọn nguồn theo khoảng, yêu cầu xác nhận khi mơ hồ. Không lấy track trên cùng hay bản trộn làm mặc định vô điều kiện.

| Mục đích                   | Dữ liệu đầu vào                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| OCR                        | Hình còn phụ đề ở đúng đoạn cắt, trước lớp che chữ, logo và phụ đề mới.                              |
| ASR và nghe đối chiếu      | Lời gốc đã chọn, vẫn dùng được khi tiếng nhúng bị mute. Waveform là dữ liệu hiển thị theo luồng này. |
| Preview thành phẩm và xuất | Hình, phụ đề, hiệu ứng và bản phối theo trạng thái bật của revision đang dựng.                       |

### Khi sửa video sau khi đã dịch

Đề nghị giữ nguyên tài liệu phụ đề gắn với bản dựng đã dùng. Khi người dùng chọn cập nhật, so sánh hai revision theo từng phụ thuộc và cho xem trước.

| Thay đổi                          | Xử lý đề nghị                                                                                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đổi đường dẫn đúng nguồn theo P4  | Giữ timing và trạng thái duyệt.                                                                                                                                   |
| Chỉ thay logo hoặc nhạc nền       | Giữ OCR và ASR nếu đầu vào thực không đổi. Nếu ASR dùng bản trộn đã thay, đánh dấu phần tiếng chịu ảnh hưởng.                                                     |
| Dời đoạn, đổi tốc độ hoặc cắt bớt | Đề xuất mốc mới cho phần còn ánh xạ được. Báo cue bị cắt, mất nguồn hoặc có nhiều vị trí ứng viên. Khi tốc độ thay đổi, rà thêm khả năng đọc và thời lượng thoại. |
| Thêm đoạn mới                     | Đánh dấu khoảng chưa có bằng chứng. Không dùng câu của đoạn bên cạnh để lấp.                                                                                      |
| Thay nội dung nguồn               | Xác nhận phạm vi theo P4. Chỉ yêu cầu rà lại bằng chứng và lời phụ thuộc vào phần đã đổi.                                                                         |

Sau xác nhận, tạo revision phụ đề mới. Giữ bản cũ cùng nguồn gốc quyết định duyệt. Job trả muộn không được ghi đè bản mới. Phiên bản chỉ lưu tham chiếu nên không khôi phục được media ngoài đã mất.

**Tránh vòng phụ thuộc.** Ví dụ R2 hiển thị S1 và S1 dùng R1 làm căn cứ. Chuỗi R2 → S1 → R1 hợp lệ vì mỗi nút là phiên bản cụ thể. Không cho S1 tự động đọc bản mới nhất của A khi A đang hiển thị S1. Chặn vòng trực tiếp và gián tiếp theo đường phụ thuộc phiên bản. Chỉ giữ tham chiếu nguồn gốc khi không cần thực sự dựng lại đầu vào.

## 6. Ca kiểm tra dự kiến

**NOT TESTED** — Các giá trị ở mục 4 là ví dụ tính toán. Chưa thử trên media, preview hoặc bản xuất thực tế.

| Ca                                                 | Kết quả mong đợi                                                                                          |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| V01. Tách, trim rồi nới, lưu và mở lại             | Vùng giữ nằm trong vùng chia, cùng biên ở hai phía, không sửa nguồn.                                      |
| V02. Đặt cùng nguồn hai lần                        | Hai clip có ID riêng. Tìm được cả hai lần dùng. Tắt tiếng một lần không ảnh hưởng lần kia.                |
| V03. Chạy ví dụ A–B–C                              | Kiểm tra trước, tại, sau 8 và 20 giây. So hình, mẫu tiếng và cue riêng ở preview và xuất.                 |
| V04. VFR, PTS đầu khác 0, thoại lệch mốc           | Xác định đúng frame phủ thời điểm và mẫu theo offset. Ghi riêng sai số từng đầu ra.                       |
| V05. Nhiều điểm nối có thời lượng lẻ, audio 48 kHz | Tổng số mẫu theo biên tuyệt đối bằng hiệu hai biên toàn đoạn liên tục. Không tích lũy sai số sau lưu lại. |
| V06. Dồn đoạn gặp track khóa                       | Không có thay đổi dở dang. Người dùng biết track chặn thao tác.                                           |
| V07. Hình sạch, tắt tiếng nhúng và có nhạc         | OCR còn chữ, ASR có lời gốc, đầu ra thành phẩm không lẫn tiếng đã tắt.                                    |
| V08. R2 dùng S1 dựa trên R1, sau đó sửa đoạn giữa  | Mở được cả R1 và R2. Cue cũ giữ nguyên tới khi xác nhận. Từ chối phụ thuộc vòng thực.                     |
| V09. Video chỉ có ảnh, tiêu đề và nhạc             | Có thể lưu và dựng mà không tạo tập phim, phụ đề hoặc job nhận dạng.                                      |

## 7. Quyết định đã duyệt

| Mã  | Quyết định                                                                                             | Tác động                                                                              |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| E1  | Một Timeline Document cho mỗi bản dựng độc lập. Cho tạo bản riêng từ vùng chọn.                        | Tùy ý chia đoạn, dùng lại media. Khi sửa bản gốc, bản tách riêng không tự đổi.        |
| E2  | Thứ tự track điều khiển lớp hình. Cùng track chỉ chồng khi có chuyển cảnh.                             | Cắt nối dễ dự đoán. Muốn chồng hình tự do thì thêm track.                             |
| E3  | Xóa và đổi tốc độ mặc định giữ vị trí các clip khác. Dồn đoạn là lựa chọn rõ ràng.                     | Tránh xê dịch ngoài ý muốn, thêm một thao tác khi cần khép khoảng.                    |
| E4  | Ba hệ thời gian, biên chính xác, điểm nối thuộc bên phải, dùng frame phủ thời điểm cho cả xem và xuất. | Nhất quán khi VFR. Frame đầu có thể bắt đầu trước mốc trim nhưng chỉ hiện phần giao.  |
| E5  | Chọn nguồn bằng chứng riêng cho OCR và ASR, dùng chung ánh xạ dựng.                                    | Có thể làm phụ đề sau khi xử lý hình và tiếng. Người dùng cần giải quyết nguồn mơ hồ. |
| E6  | Ghim revision khi trao đổi giữa các Studio, cho so sánh và cập nhật có xác nhận.                       | Bảo vệ công duyệt, cần giữ các revision còn được tham chiếu.                          |

## 8. Căn cứ và giới hạn

- V1, tools/shared.ts lưu originalTimings, beforeSync và trạng thái liên kết. V2 tại 027b719, crates/database/migrations/series_001.sql ghi speed_ppm và speed_revision. Đây là căn cứ giữ mốc cũ và lịch sử thay đổi.
- V3 tại 21f5528, docs/architecture/timeline-model.md mô tả ba hệ thời gian. src-tauri/migrations/series/0003_clip_trim.sql giới hạn vùng giữ trong vùng chia. src/features/render/model.ts có lớp visual, text, image, clean, blur và tham số bố cục. V4 đề xuất chuyển phần hiển thị sang lớp có chủ sở hữu rõ ràng.
- OpenTimelineIO tại 8d601ce, src/opentimelineio/clip.h, track.h, stack.h và transition.h cung cấp khái niệm lần đặt, lớp và hai phía chuyển cảnh. OpenCut tại e668010, apps/desktop/src/panels/timeline.rs mới thể hiện panel giao diện. Xem [khảo sát mã nguồn](open-source-references.md).
- M01.02C đưa ra hợp đồng thời gian đề xuất. Các quy tắc trên cần kiểm chứng riêng với media thực tế trước khi chốt độ chính xác hoặc hiệu năng.
