# Tri thức, nhân vật và ngữ cảnh

**PO đã duyệt K1–K4 ngày 02/01/2027.** Dùng cho dịch thủ công và hỗ trợ bằng AI. [S1–S6](subtitle-studio.md) đã quy định giữ lời gốc và lịch sử duyệt. Việc duyệt một câu dịch không mặc nhiên biến nhận xét trong câu đó thành quy tắc chung cho phim.

## 1. Bài toán từ các bản cũ

V1 dùng episodeKey trong tools/shared.ts để hỗ trợ nhóm theo tên. V2 tại 027b719, crates/database/migrations/series_001.sql, chỉ cho kế thừa tri thức đã duyệt từ video có ordinal nhỏ hơn và bảo vệ bản duyệt. V3 tại 21f5528, docs/architecture/data-model.md đề nghị lưu tập tri thức đã dùng để rà khi đổi thứ tự. docs/subtitles/quy-tac-v3.md yêu cầu xét người nói, người nghe, người được nhắc, vai và chiều đáp.

V4 cho ghép nửa tập với nhiều tập sau, dựng hồi tưởng và làm tập mới nhất trước. Vì vậy, **chọn ngữ cảnh cho từng lượt thoại**. Một tệp, một timeline hoặc một phiên làm việc đều có thể chứa cả phần trước và sau một tiết lộ.

## 2. Phân biệt ba loại thứ tự

| Trục                          | Câu hỏi cần trả lời                                                | Dữ liệu đề nghị                                                            |
| ----------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Trình tự kể cho khán giả      | Đến lời này khán giả đã được biết điều gì?                         | storyId, phiên bản thứ tự, đoạn truyện và mốc tiết lộ trong đoạn           |
| Thời điểm trong thế giới phim | Nhân vật trong cảnh này đã có quan hệ và biết gì về nhau?          | Bối cảnh hiện tại, hồi tưởng, thời kỳ, người biết sự việc và căn cứ nếu có |
| Thứ tự dựng và sản xuất       | Lời xuất hiện ở đâu trong bản dựng, người dùng làm phần nào trước? | timelineRevisionId, clipId, vùng nguồn và vùng dựng, turnId                |

Mốc truyện là vị trí có thứ tự do người dùng xác nhận, có thể chỉ gồm các cảnh trong một phim lẻ. Tập là nhãn tùy chọn. Nếu dùng lại cùng đoạn trong hồi tưởng, liên kết tới cùng bằng chứng nhưng tạo lần xuất hiện có ngữ cảnh riêng. Chưa rõ trình tự thì dùng dữ kiện chung an toàn và bằng chứng trực tiếp trong lượt. Hiển thị phần chưa xác minh để chọn thủ công. Không lấy thứ tự nhập, số file hoặc ngày duyệt thay thế.

## 3. Từ điển dữ liệu đề nghị

| Đối tượng              | Thuộc tính trọng tâm                                                                                          | Quy tắc                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Story / StoryPoint     | id, projectId, nhãn, orderRevision, segmentId, position, evidenceRefs                                         | Nhóm ngữ cảnh trong Project khi có nhiều câu chuyện. Dùng ID ổn định khi sắp xếp lại. Có thể gắn mốc vào giữa cảnh.          |
| SceneOccurrence / Turn | id, sceneRef, storyPoint, context, mode, speakerRef?, addresseeRefs, mentionedRefs, cueRefs                   | Một lượt gồm nhiều cue. Người nghe có thể là nhóm. Lời dẫn và nội tâm không bắt buộc có người nghe.                          |
| Character              | id, tên quản lý nội bộ, trạng thái nhận diện, evidenceRefs                                                    | Cho phép “Người áo đen 1”. Tên quản lý có thể tiết lộ nội dung nên không tự gửi sang lời dịch.                               |
| NameVariant            | characterRef, chữ gốc, tên Việt, biệt danh, cách đọc, scope, evidenceRefs                                     | Nhiều tên cho một người. Cùng biệt danh có thể chỉ hai người. Ánh xạ danh tính cũng phải có phạm vi tiết lộ.                 |
| Relationship           | from, to, loại quan hệ, thời kỳ áp dụng, bằng chứng                                                           | Phân biệt quan hệ thực, điều nhân vật tin và điều họ giả vờ trước người khác. Không suy cách gọi chỉ từ quan hệ huyết thống. |
| AddressRule            | speaker, listener hoặc nhóm, selfForm, addressForm, register, context, scope                                  | Có hướng. Lưu cặp đáp riêng. Ghi ngoại lệ với người thứ ba, công việc, cải trang, thái độ.                                   |
| GlossaryEntry          | loại, dạng gốc, nghĩa trong cảnh, cách viết, cách đọc, biến thể, scope                                        | Tên địa danh, chức danh, tổ chức, thuật ngữ. Một chuỗi nhiều nghĩa cần ngữ cảnh phân biệt.                                   |
| KnowledgeRevision      | entryId, revisionId, predecessor?, value, appliesTo, visibleFrom, visibleUntil?, evidenceRefs, author, review | Tách nơi áp dụng khỏi lúc được phép biết. Duyệt, bác hoặc đính chính có tác giả, thời điểm và lý do.                         |
| ContextSnapshot        | id, turnRefs, orderRevision, selectedRevisionIds, giá trị thực dùng, manualChoices, unresolved, policyVersion | Lưu đủ để xem người dịch đã thấy gì. Không chứa khóa API hoặc dữ kiện bị loại do chưa tới mốc.                               |

Mọi tham chiếu sản xuất thuộc cùng Project. Quy tắc mặc định có thể dùng toàn Project chỉ khi được xác nhận an toàn cho mọi câu chuyện. Không buộc tạo hồ sơ nhân vật đầy đủ mới được dịch.

### A5 · Sự thật và góc nhìn của từng người

Một tình tiết có thể đồng thời có các cách hiểu khác nhau. Mỗi nhận định cần có chủ thể, nội dung, phạm vi truyện, khoảng hiệu lực, bằng chứng và mức xác minh. Phân biệt năm câu hỏi sau khi chọn ngữ cảnh theo K1–K4.

| Câu hỏi                                    | Ví dụ về cha của B                         | Cách dùng                                                                                     |
| ------------------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Sự thật nào đã được xác nhận?              | A là cha của B                             | Dùng khi đối chiếu hồ sơ nội bộ. Chưa đủ căn cứ thì để chưa xác định.                         |
| Ai đang tin điều gì?                       | B tin C là cha mình                        | Giữ niềm tin của B khi dịch lời B, kể cả khi người dịch biết B đã nhầm.                       |
| Ai đã biết và từ lúc nào?                  | D biết sự thật từ cảnh 2, B biết từ cảnh 8 | Gắn việc biết với người, tình tiết, mốc và căn cứ. Chưa rõ khác với đã xác nhận là chưa biết. |
| Khi nào khán giả được biết?                | Cảnh 5 mới tiết lộ cho người xem           | Không đưa bí mật vào tên gợi ý, bảng tra cứu khi dịch hay ngữ cảnh AI trước mốc.              |
| Danh tính nào đang được sử dụng công khai? | A xuất hiện với tên “ông Lâm”              | Dù hai người đã biết sự thật, họ vẫn có thể dùng tên công khai trước người khác.              |

Duyệt nhận định “B tin C là cha” xác nhận **niềm tin của B**. Không chuyển C thành cha thật hoặc mặc nhiên coi mọi nhân vật cùng tin như vậy. Khi B biết sự thật, kết thúc hiệu lực của niềm tin cũ tại mốc có căn cứ. Không sửa ngược lời thoại quá khứ.

**Ca đối chiếu M01.** Tại cảnh 6, khán giả và D đã biết, B chưa biết, A đang che giấu. Giữ cách xưng hô đúng góc nhìn trong từng lượt. Nếu cảnh 9 hồi tưởng cảnh 2, xét lại thời kỳ của nhân vật. Khi tri thức bị hạn chế, chỉ đưa cho người dịch hoặc agent cách gọi công khai cần dùng, không tiết lộ lý do bí mật. Không bắt nhập cả năm loại thông tin cho mọi nhân vật.

## 4. Chọn tri thức trước khi dịch

1. Xác định lượt, phạm vi truyện, mốc và bằng chứng tại chỗ. Tách lượt nếu có tiết lộ ở giữa. Thông tin được nói trong chính câu có thể dùng để dịch câu ấy. Mặc định chỉ cho kế thừa từ sau câu tiết lộ.
2. Loại bản nháp, bản bác, bản bị rút đối với lần dùng mới, phạm vi sai và thông tin chưa được tiết lộ. Kiểm tra cả tên, ghi chú, quan hệ và định danh gián tiếp. Dữ kiện khán giả đã biết không cho phép nhân vật tự biết.
3. Xét đúng nghĩa, người nói → người nghe, thời kỳ và ngữ cảnh. Ưu tiên ngoại lệ đã xác nhận tại lượt, rồi cảnh, cặp nhân vật trong bối cảnh, mặc định câu chuyện và cuối cùng quy ước chung an toàn. Chọn từng thuộc tính, không thay cả hồ sơ.
4. Hai ứng viên ngang cấp mâu thuẫn thì đưa ra lựa chọn cùng bằng chứng. Không lấy bản mới nhất chỉ vì duyệt gần hơn. Nếu thiếu căn cứ, cho dùng tên an toàn hoặc lược đại từ khi rõ nghĩa. Không đoán tuổi, giới hay vai từ 我/你.
5. Ghi lựa chọn và điều còn vướng trong snapshot gắn với phiên bản lời dịch. Đề xuất mới của người dịch chỉ tác động chỗ đang sửa cho đến khi được duyệt để dùng lại. Nếu không có AI, cùng một bộ lọc phục vụ bảng tra cứu thủ công.

**Giới hạn ngữ cảnh AI.** Lọc trước khi tạo yêu cầu. Chỉ gửi phần văn bản, chỉ dẫn và tri thức cần cho lượt được phép xử lý. Không gửi nguyên hồ sơ, các lượt tương lai, lịch sử chat từ cảnh sau, đường dẫn, media hay thông tin xác thực. Chia lô tại mốc tiết lộ. Không bật gửi ra dịch vụ ngoài chỉ vì người dùng đã cấu hình agent. Việc xem toàn bộ hồ sơ trong màn hình quản lý khác với ngữ cảnh đưa vào bản dịch.

## 5. Ví dụ xuyên nhiều tập

Trong đoạn dựng D, tập 2 kết thúc ở phút 8. Tập 3 mở đầu bằng cảnh người áo đen nói chuyện với Lan. Giữa tập 3 mới tiết lộ đây là anh trai Lan. Sau đó có hồi tưởng thời hai người còn xa lạ.

| Lượt                        | Dữ liệu hợp lệ                                                                        | Điều cần ngăn                                                            |
| --------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Tập 2, dù dịch sau tập 3    | Tên công khai “Người áo đen”, cách gọi đã có căn cứ ở tập 2                           | Tên quản lý “Anh trai Lan”, quan hệ ruột thịt và danh xưng tiết lộ sớm   |
| Tập 3 trước lời tiết lộ     | Giữ vai giao tiếp hiện có                                                             | Không áp dụng quan hệ mới cho cả tập                                     |
| Sau khi cả hai nhận ra nhau | Có thể dùng anh → em và em → anh nếu từng chiều đã xác nhận                           | Không ép cách gọi thân mật khi hai người đang đóng vai trước người ngoài |
| Hồi tưởng                   | Khán giả biết quan hệ, hai nhân vật chưa biết. Xét cách xưng hô theo thời kỳ của cảnh | Không dùng quy tắc hiện tại cho lời thoại quá khứ                        |

## 6. Chỉnh sửa và phạm vi rà lại

- Đính chính tạo bản kế tiếp. Duyệt kiến thức và duyệt lời là hai quyết định. Bản đã giao vẫn tra được snapshot cũ. Bản bị rút có cảnh báo và không được chọn cho công việc mới.
- Khi thêm quy tắc ưu tiên cao hơn, tìm cả lượt **chưa từng dùng** quy tắc này nhưng khớp nhân vật, mốc hoặc từ gốc. Khi đổi thứ tự, tính lại điều kiện nhìn thấy theo hai thứ tự. So từng giá trị có thể tác động lời rồi cho xem danh sách khác biệt.
- Nếu phát hiện tiết lộ sớm, đánh dấu cần rà trước khi giao lại. Không tự sửa bản dịch. Nếu chỉ sửa cách phát âm, rà Voice liên quan. Nếu chỉ đổi ghi chú nội bộ, không yêu cầu duyệt lại lời.
- Khi gộp hai hồ sơ trùng, giữ ID cũ và ánh xạ có phiên bản. Cho xem các tên, quan hệ tự trỏ và quy tắc xung đột trước khi xác nhận. Khi tách nhầm danh tính, chỉ phân lại lượt có bằng chứng, giữ phần mơ hồ để rà. Không gộp theo tên tự động.

### Rà lại một quyết định xưng hô theo K2–K3

Ví dụ Lan gọi Minh là “anh” ở nhà, gọi “giám đốc” tại công ty. Sau khi dịch mới có bằng chứng rằng trước một khách hàng cụ thể, Lan phải gọi “ông Minh”.

1. Người dùng đề xuất ngoại lệ kèm lượt làm căn cứ. Nếu đề xuất bị bác, giữ lịch sử và không lan sang câu khác.
2. Nếu duyệt, tìm cả câu đã dịch bằng quy tắc công ty lẫn câu chưa ghi quy tắc nhưng có cùng người nói, người nghe, khách hàng và phạm vi truyện. Tách các cảnh chưa rõ khách hàng có mặt để người dùng xác minh.
3. Không sửa chiều Minh → Lan, cảnh ở nhà hoặc câu Lan nói về Minh với người thứ ba. Không tự thay mọi chuỗi “giám đốc” trong Project.
4. Nếu lời chỉ đổi cách xưng hô, đề nghị sửa lời chung, duyệt lại đúng phần và rà hai đầu ra theo S3. Nếu giữ nguyên vì nhân vật cố tình phá lệ, ghi lý do tại lượt. Không thay quy tắc chung.

## 7. Quyết định đã duyệt và ca kiểm tra

| Mã  | Quyết định                                                   | Tình huống nghiệm thu dự kiến, chưa chạy                                                                            |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| K1  | Đặt mốc tiết lộ ở cấp cảnh hoặc lượt, tách khỏi thứ tự dựng. | Đảo hai clip và dịch tập sau trước. Lượt cũ vẫn không thấy tên thật. Chưa rõ thứ tự thì không tự kế thừa tình tiết. |
| K2  | Lưu tên, quan hệ và xưng hô có hướng theo bối cảnh.          | Giữ hai nhân vật trùng tên, kiểm tra chiều đáp, thoại nhóm và cảnh hồi tưởng không có người nghe.                   |
| K3  | Tri thức duyệt riêng, mỗi lượt lưu phần đã dùng.             | Thêm quy tắc mới và rút quy tắc cũ. Tìm đúng cả lượt trước đây dùng mặc định, giữ nguyên bản đã giao.               |
| K4  | Dùng cùng bộ lọc ngữ cảnh cho người và agent.                | Kiểm tra nội dung thực gửi không lộ bí danh qua ghi chú hoặc lịch sử. Khi mất kết nối vẫn dịch thủ công được.       |
