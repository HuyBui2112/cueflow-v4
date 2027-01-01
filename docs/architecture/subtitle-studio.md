# Subtitle Studio — Từ bằng chứng đến hai bản phụ đề

**PO đã duyệt S1–S6 ngày 01/01/2027.** Phạm vi phê duyệt là sáu quyết định ở mục 7. Chi tiết kỹ thuật còn là đề xuất. Chưa triển khai nhận dạng, dịch tự động, TTS hay database.

## 1. Những gì đã chốt

Theo [phạm vi sản phẩm](../product/PRODUCT.md), [P1–P5](project-asset-library.md#7-quyết-định-đã-duyệt) và [E1–E6](video-editor.md#7-quyết-định-đã-duyệt) đã duyệt.

- Subtitle Studio mở trực tiếp phiên bản bản dựng. OCR lấy hình còn chữ, ASR lấy luồng thoại được chọn theo cùng phép cắt và tốc độ. Không cần xuất MP4 trung gian. Mute tiếng nhúng không làm mất khả năng nghe lời gốc.
- Hai chức năng OCR burned-in và Speech to Text dự kiến dùng lại mã Subtitle Edit, giữ cách hoạt động, model và tùy chọn. Cũng nhận SRT riêng cho từng nguồn. Việc tích hợp và kiểm tra giấy phép nằm ngoài tài liệu này.
- Bảo toàn cả hai kết quả gốc, kể cả khi sửa hoặc chạy lại. Dịch thủ công được khi chưa cấu hình AI. Hỗ trợ duyệt và trả lại có lý do.
- Xuất Visual.srt và Voice.srt riêng. Khi bật liên kết, sửa mốc đầu Voice cập nhật mốc đầu Visual tương ứng. Voice hiện là văn bản. Chưa tổng hợp giọng nói.
- Khi bản dựng đổi, tài liệu vẫn gắn với phiên bản cũ cho tới khi người dùng xem ảnh hưởng và xác nhận cập nhật.

## 2. Phương án làm việc

**Một tài liệu chứa các track và lịch sử của chúng.** Bốn vai trò OCR, ASR, Visual, Voice mô tả mục đích. Thô, đã kiểm định, đã duyệt và đã biên tập mô tả tiến độ. Người dùng có thể làm từng cảnh trong cùng tài liệu mà không cần lưu hàng loạt SRT trung gian.

| Bước                | Người dùng làm gì                                            | Dữ liệu cần giữ sau khi đóng rồi mở lại                                                           |
| ------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Chuẩn bị            | Chọn bản dựng, vùng làm việc, ngôn ngữ và nguồn từng vai trò | Revision, khoảng timeline, clip, phiên bản tệp, stream và độ lệch thực dùng.                      |
| Nhận dạng hoặc nhập | Chạy từng nguồn độc lập hoặc nhập SRT vào đúng track         | Mỗi lần nhận có ID riêng, nội dung thô và lỗi đọc. Lần mới không thay lựa chọn đang dùng.         |
| Kiểm định           | Xem hình, nghe tiếng, sửa chữ, xác nhận hoặc bác liên kết    | Bản sửa có nguồn gốc, quan hệ đã xác nhận, cue chưa khớp và nghi vấn chưa giải quyết.             |
| Dịch                | Đọc cả cảnh, xác định vai, viết lời Việt theo từng mốc       | Lời nháp, các ý gốc liên quan, ngữ cảnh và phiên bản tri thức đã dùng.                            |
| Duyệt               | Đối chiếu từng ý rồi đọc liền lượt thoại                     | Quyết định cho đúng phiên bản lời, người duyệt, thời điểm và lý do trả lại.                       |
| Biên tập            | Phân câu lại cho màn hình và lời đọc                         | Hai chuỗi cue độc lập cùng trỏ về lời duyệt và các liên kết mốc đầu do người dùng chọn.           |
| Giao                | Xem lại trên hình, xuất SRT hoặc đặt Visual lên timeline     | Đúng revision đã giao, lựa chọn track, phạm vi, quy tắc thời gian, đường dẫn và cảnh báo còn lại. |

Ví dụ một cảnh đã duyệt 8 trong 10 đơn vị lời, còn một câu bị trả lại và một câu chưa dịch. Hiển thị các số đó theo đơn vị lời và liệt kê bằng chứng chưa xử lý riêng. Không tính tiến độ dựa trên số cue Voice vì một câu có thể tách thành ba cue hoặc chỉ có Visual.

## 3. Ví dụ để duyệt hành vi

Ví dụ giả định, đơn vị giây trên timeline. Các ID chỉ dùng minh họa.

| Đầu vào | Khoảng      | Nội dung   | Cách xử lý                               |
| ------- | ----------- | ---------- | ---------------------------------------- |
| O7      | [10, 11)    | 等我       | Cùng lượt với O8                         |
| O8      | [11, 13)    | 五分钟     | Ghép nghĩa với O7                        |
| A4      | [9.8, 12.8) | 等我五分钟 | Lời nói phủ hai cue OCR                  |
| O9      | [14, 16)    | 三年后     | Chữ trên hình, xác nhận chỉ hiển thị     |
| A5      | [17, 18)    | 喂！       | Có tiếng mà thiếu chữ, chờ nghe xác nhận |

Người kiểm định xác nhận nhóm O7 + O8 ↔ A4. Khi dịch vẫn thấy từng mốc OCR và phần lời tương ứng. Người duyệt đọc cả nhóm “Đợi tôi 5 phút.” và có thể trả lại đúng phần sai. Khi tất cả các phần đạt, biên tập viên tạo đầu ra như sau.

| Đầu ra    | Khoảng   | Văn bản           | Nguồn lời        |
| --------- | -------- | ----------------- | ---------------- |
| Visual V1 | [10, 11) | Đợi tôi           | Phần đầu U1      |
| Visual V2 | [11, 13) | 5 phút.           | Phần cuối U1     |
| Voice W1  | [10, 13) | Đợi tôi năm phút. | Toàn bộ U1       |
| Visual V3 | [14, 16) | Ba năm sau        | U2, chỉ hiển thị |

- Nếu liên kết W1 với V1 rồi sửa đầu W1 thành 9,9 giây, chỉ đầu V1 đi theo. V2 vẫn bắt đầu lúc 11 giây. Cả ba mốc cuối giữ nguyên. OCR và ASR không đổi.
- A5 vẫn có mặt trong danh sách chưa xử lý. Nếu xác nhận đây là lời cần dịch, tạo mốc bổ sung theo ASR có ghi căn cứ. Nếu là nhiễu, lưu quyết định loại và lý do. Không tự đánh dấu tài liệu hoàn tất khi còn A5 chưa phân loại.
- Nếu sửa “5 phút” thành “15 phút”, tạo bản lời mới cần duyệt lại. Thay cách viết “5” thành “năm” cho Voice là cách đọc của cùng một số. Không tự kết luận hai chuỗi khác nhau luôn đồng nghĩa.

## 4. Từ điển đối tượng

Đề xuất chi tiết hóa [mô hình chung](data-model.md). Các dòng mô tả trách nhiệm, chưa ấn định bảng lưu trữ.

| Đối tượng        | Thuộc tính chính                                                                                                   | Quy tắc                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| SubtitleDocument | id, projectId, title, languagePair, headRevisionId                                                                 | Một Project có nhiều tài liệu. Nhiều tài liệu có thể dùng cùng bản dựng.                                                                     |
| SubtitleRevision | id, documentId, parentRevisionId, basisRevisionId, scope, trackRefs, brief                                         | Mốc làm việc thuộc một revision timeline cụ thể. Đổi tên tài liệu không thay căn cứ thời gian.                                               |
| Track            | id, role, language, selectedRevisionId                                                                             | Không yêu cầu đủ bốn vai trò ngay khi tạo. Giữ các phiên bản cũ khi thay bản đang dùng.                                                      |
| SourceCapture    | id, role, method, inputRefs, engine?, model?, settings?, sourceAssetVersion?, originalText, encoding?, diagnostics | Một lần nhập hoặc nhận dạng. Lưu đầu vào thực có, không điền model giả cho SRT ngoài.                                                        |
| Cue              | id, trackRevisionId, originalIndex?, order, startUs, endUs, text, derivedFrom[]                                    | ID độc lập với số SRT. Tách hoặc gộp sinh ID mới. Sửa tại chỗ giữ danh tính và có revision mới.                                              |
| Evidence         | id, cueRef, clipId, sourceVersionId, stream, sourceRange, timelineRange, observation                               | Một cue đi qua điểm nối có thể có nhiều đoạn bằng chứng. SRT chưa xác minh có thể thiếu liên kết nguồn, cần ghi rõ.                          |
| Alignment        | id, ocrRefs[], asrRefs[], method, status, evidenceRefs                                                             | Nhóm nhiều–nhiều có thứ tự. Hỗ trợ chưa khớp, gợi ý, xác nhận, bác bỏ. Chỉ một phía có dữ liệu vẫn được giữ.                                 |
| Scene / Turn     | id, range, mode, speaker?, addressees[], mentioned[], knowledgeRevisionRefs                                        | Phân biệt cảnh, lượt, câu và cue. Lưu điều chưa rõ để rà, không đoán giới tính hay người nghe.                                               |
| TranslationUnit  | id, turnRef?, orderedSourceRefs, anchorRefs, intent, outputRoles, textRevisionId                                   | Đơn vị nghĩa có thể gồm nhiều phần gắn từng mốc dịch. Chữ chỉ trên hình có thể chỉ tạo Visual.                                               |
| Review           | targetRevisionId, reviewer, decision, reason?, at                                                                  | Quyết định cho đúng bản. Lưu lịch sử kể cả khi sau đó sửa hoặc duyệt lại.                                                                    |
| OutputMapping    | outputCueRef, orderedUnitParts[], pronunciation?, editNote?                                                        | Một cue có thể dùng nhiều phần lời duyệt. Một phần lời có thể trải trên nhiều cue. Giữ liên hệ theo ID phần lời thay vì dựa vào trùng ký tự. |
| StartLink        | voiceCueRef, visualCueRef, enabled                                                                                 | Liên kết hai mốc đầu được chọn. Tách biệt với quan hệ về nghĩa.                                                                              |
| Finding          | code, targetRefs, range?, evidenceRefs, status, note                                                               | Tách nghi vấn máy gợi ý khỏi lỗi người dùng đã xác nhận. Ghi chú không xuất vào SRT.                                                         |

### SRT và thời gian

- Nhập SRT bằng tham chiếu theo P1. Theo S1, giữ nguyên văn đã đọc cùng thông tin encoding trong dữ liệu kiểm định. Giữ số gốc kể cả khi trùng. Với lỗi giải mã, báo lỗi và cho chọn lại encoding. Không nhận ký tự thay thế như kết quả đã xác minh.
- Khi nhập, chọn mốc theo timeline, theo đầu vùng chọn hoặc theo nguồn. Mốc theo nguồn cần chọn lần đặt clip nếu dùng lặp. Mốc theo vùng cần cộng điểm đầu vùng. Không áp tốc độ lần nữa cho SRT đã tính theo timeline.
- Lưu mốc cue theo µs và tham chiếu phép ánh xạ chính xác của E4. Khoảng gồm đầu, loại cuối. Giữ bản thô khi thời gian sai, báo vị trí lỗi thay vì tự sắp xếp hoặc bỏ câu. Không kéo dài cue qua clip khác chỉ để đủ thời lượng đọc.
- Khi xuất, ghi rõ gốc thời gian toàn timeline hoặc đầu vùng. Đánh số lại riêng từng tệp từ 1. Đổi biên tuyệt đối theo gốc đã chọn sang ms, làm tròn gần nhất, hòa chọn chẵn. Báo khoảng âm, đảo hoặc co về 0. Không tự đẩy các câu sau. Câu vắt qua vùng xuất cần được rà trước khi cắt.

## 5. Áp dụng S1–S6 và các quy tắc kế thừa

### Kiểm định và dịch

1. Đối chiếu cả hai chiều theo nghĩa trong cảnh. Gần nhau về thời gian chỉ tạo gợi ý. Giữ lặp có chủ ý, tiếng đệm, chữ trên hình và câu chỉ nghe thấy. Khi nguồn mâu thuẫn, ghi rõ phần đã xem hoặc nghe, phần còn thiếu.
2. Mặc định dùng OCR đã kiểm định làm mốc dịch. Cho chọn ASR khi thiếu OCR hoặc bổ sung câu thiếu theo bằng chứng. Ghi lại nguồn của từng mốc. OCR đến sau không tự đổi mốc đang dùng. Khóa ID, thứ tự và timing ở bước dịch, duyệt. Muốn sửa mốc gốc thì quay lại kiểm định và tạo revision mới.
3. Xác định đối thoại, nội tâm hay lời dẫn. Lưu người nói, người nghe, người được nhắc, cách tự xưng và gọi theo hai chiều. Rà lại khi đổi cảnh, người nghe hoặc hồi tưởng. Chỉ dùng tri thức đã duyệt phù hợp với mốc câu chuyện. Xem [đề xuất về tri thức và ngữ cảnh](knowledge-context.md).
4. Duyệt cả phần không có cảnh báo. Kiểm tra vai, ý định, phủ định, điều kiện, tên, số, mức độ và sắc thái. Đọc riêng từng mốc và đọc liền cả lượt. Một phần bị trả lại giữ lý do và chặn hoàn tất nhóm đó. Sửa phần nào thì rà lại phần ấy và những câu phụ thuộc.

### Biên tập Visual và Voice

- Một lời Việt được duyệt làm căn cứ chung. Visual giữ chính tả và ký hiệu. Voice có thể viết cách đọc số, đơn vị, tên nước ngoài và dấu ngắt. Không tự viết lại ý riêng cho Voice. Nếu cần rút lời, sửa bản chung và duyệt lại.
- Tách gộp theo nghĩa, hơi nói trong cùng lượt. Giữ biên ngoài nhóm theo mặc định. Tránh tách phủ định, tên riêng, số và đơn vị. Không gộp qua người nói, cảnh, điểm cắt hoặc khoảng nghỉ chủ ý. Xét khoảng trống hợp lệ trước khi rút lời.
- Đề nghị chỉ liên kết mốc đầu theo từng cặp cụ thể. Với nhóm nhiều cue, cho chọn cặp thay vì ghép hàng loạt theo số. Khi tách hoặc gộp làm mất ID đích, yêu cầu chọn lại. Nếu mốc mới không hợp lệ ở một trong hai cue, hủy cả thay đổi và nêu lý do. Sửa Visual không tự kéo ngược Voice.
- Rà điểm tắt chữ riêng với chồng lời. Khi chưa có tiếng tổng hợp, thời lượng đọc chỉ là dự báo. Mốc 120 ms trong V3 là gợi ý rà cũ. Quy tắc Vi/Xi dành riêng cho cách đọc của CapCut cần kiểm tra lại khi chọn giọng. Không tự áp dụng vào Visual hoặc toàn bộ V4.

### Bảo toàn tiến độ

| Sự kiện                           | Kết quả mong muốn                                                                                                                                           |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ASR chạy lại khi đã dịch          | Lưu lần chạy mới cạnh lần cũ. Cho so sánh rồi chọn áp dụng. Không làm mất sửa tay.                                                                          |
| Đổi chữ nguồn đã kiểm định        | Hiển thị các nhóm ghép, lời dịch và đầu ra bị ảnh hưởng. Giữ duyệt cũ trên đúng bản cũ.                                                                     |
| Chỉ chỉnh ngắt dòng Visual        | Rà bố cục và thời gian đọc. Không hủy duyệt nghĩa của cả cảnh.                                                                                              |
| Đổi tốc độ hoặc cắt đoạn theo E6  | So sánh theo clip và vùng nguồn, đề nghị timing mới, đánh dấu phần mất hoặc mơ hồ. Chỉ tạo bản cập nhật sau xác nhận.                                       |
| Đóng workspace giữa lúc nhận dạng | Lưu phần đã nhận và checkpoint khả dụng. Khi mở lại dùng ID lần chạy và vùng để tránh nhập trùng. Nếu engine không hỗ trợ tiếp tục, báo phần phải chạy lại. |
| Giao bản nháp hoặc bản hoàn tất   | Đề nghị cho xuất nháp có cảnh báo riêng. Chỉ ghi hoàn tất khi phần cần dịch đã duyệt, phần loại có lý do, mốc hợp lệ và không còn điểm bắt buộc rà.         |

## 6. Các ca kiểm tra đề xuất

**NOT TESTED** — Ví dụ ở mục 3 dùng để duyệt quy tắc. Chưa chạy nhận dạng hoặc đo chất lượng phụ đề.

| Ca                                              | Kết quả cần kiểm tra                                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| T01. Hai OCR khớp một ASR, có chữ chỉ hiện hình | Truy được hai Visual và một Voice về U1. U2 không tạo Voice rỗng. A5 không biến mất.                 |
| T02. Chỉ nhập ASR rồi thêm OCR                  | Không thay mốc đã chọn hoặc ghi đè lời sửa.                                                          |
| T03. SRT UTF-16, trùng số, một khoảng đảo       | Giữ văn bản nguồn, chỉ rõ lỗi, mỗi cue hợp lệ có ID riêng.                                           |
| T04. Cùng nguồn đặt hai lần, SRT theo nguồn     | Yêu cầu chọn lần dùng, không nhân đôi lời. SRT theo timeline không đổi tốc độ lần hai.               |
| T05. Chưa cấu hình AI, trả lại và duyệt lại     | Làm thủ công từ kiểm định tới xuất. Giữ lý do và lịch sử cả hai bản.                                 |
| T06. Một Voice ghép hai Visual                  | Chỉ cặp đã chọn thay đổi mốc đầu. Mốc cuối giữ nguyên. Nếu vượt biên thì không cập nhật nửa chừng.   |
| T07. Sửa tên hoặc số sau duyệt                  | Cả hai đầu ra liên quan cần rà. Cảnh độc lập giữ duyệt.                                              |
| T08. Chạy lại hoặc nhận kết quả sau khi đóng mở | Không trùng cue, không mất bản sửa, giữ nguồn của từng lần chạy.                                     |
| T09. Cập nhật bản dựng có điểm cắt qua câu      | Xem lại bản cũ được, thấy các phần bằng chứng bị cắt, không tự chia lời theo thời lượng.             |
| T10. Xuất hai SRT có số cue khác nhau           | Mỗi tệp đánh số riêng. Không lẫn ghi chú. Kiểm tra gốc thời gian, khoảng co về 0 và phạm vi đã chọn. |

## 7. Quyết định đã duyệt

| Mã  | Quyết định                                                                                                      | Hệ quả                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| S1  | Một tài liệu có bốn vai trò track, giữ từng lần nhận và nguyên văn SRT đã đọc.                                  | Có thể đối chiếu sau khi tệp ngoài thay đổi. Tốn thêm dung lượng văn bản.  |
| S2  | Ghép OCR và ASR nhiều–nhiều, giữ phần chưa khớp. Mặc định dùng OCR, cho chọn ASR hoặc bổ sung mốc có căn cứ.    | Làm được khi thiếu một nguồn. Người dùng quyết định trường hợp mơ hồ.      |
| S3  | Giữ mốc khi dịch và duyệt, dùng một lời Việt đã duyệt cho Visual và Voice.                                      | Đổi nghĩa phải rà lại lời chung. Chữ chỉ hiển thị có thể không có Voice.   |
| S4  | Cho hai đầu ra chia cue độc lập. Đồng bộ tùy chọn theo cặp mốc đầu Voice → Visual.                              | Không buộc số cue bằng nhau. Có thể phải liên kết lại sau tách hoặc gộp.   |
| S5  | Theo dõi tiến độ theo đơn vị lời và bằng chứng chưa xử lý. Duyệt theo phiên bản, rà lại theo phạm vi ảnh hưởng. | Không phải duyệt lại cả tài liệu khi sửa cục bộ.                           |
| S6  | Phân biệt xuất nháp và hoàn tất. Cho chọn gốc thời gian khi nhập, xuất.                                         | Có thể trao đổi bản đang làm mà vẫn thấy rõ phần chưa duyệt trong Project. |

## 8. Đối chiếu nguồn

- V1, tools/shared.ts và tools/translation/index.ts giữ timing trước đồng bộ, sao lại dữ liệu đã kiểm định và ưu tiên OCR rồi tới ASR khi khởi tạo bản dịch. V4 đề nghị lưu nguồn của từng mốc thay vì phụ thuộc vào vị trí trong mảng.
- V2 tại 027b719, crates/database/migrations/series_001.sql lưu người duyệt, thời điểm, trạng thái và quan hệ kế thừa tri thức. Đề xuất áp dụng nguyên tắc truy vết này cho bản lời.
- V3 tại 21f5528, src/features/subtitles/srt.ts mô tả bốn track, cue và ghi chú. docs/subtitles/quy-tac-v3.md quy định đối chiếu, xưng hô, giữ mốc, chia lời và rà đầu ra. S1–S6 là phương án chuyển sang V4, chưa có quyết định tự động nhập project V3.
