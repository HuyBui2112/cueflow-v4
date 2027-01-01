# Workflow, lần chạy, Job và Worker

**PO đã duyệt W1–W5 ngày 02/01/2027.** Đây là mô hình điều phối cho máy cá nhân trước. Chưa chọn hàng đợi, giao thức, Server hoặc cách đóng gói Worker. Tên trạng thái dùng để thảo luận hành vi.

## 1. Trách nhiệm và vòng đời

[PRODUCT.md](../product/PRODUCT.md) đã chốt workflow theo Project, có thể dịch thủ công, đóng workspace phải tạm dừng công việc. V3 tại 21f5528 có cờ hủy và đọc tiến độ trong src-tauri/src/commands/mod.rs. src-tauri/src/media/finish.rs kiểm tra số byte, thứ tự đoạn trước khi dùng checkpoint và đổi tên tệp mốc. Đây là kinh nghiệm xử lý media, không chứng minh engine OCR/ASR có khả năng tiếp tục giữa chừng.

| Khái niệm                    | Thuộc tính cần biết                                                                                    | Trách nhiệm                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| WorkflowDefinition / Version | projectId, id, version, tên, bước, liên kết, đầu vào ra, điều kiện, chính sách duyệt                   | Bản thiết kế riêng của Project. Sửa thiết kế tạo phiên bản mới cho lần chạy sau.        |
| Run                          | id, workflowVersion, người khởi tạo, inputRefs, scope, lựa chọn, trạng thái, thời điểm                 | Một lần thực hiện cụ thể. Khi chạy lại từ bản dựng khác, giữ liên hệ với lần trước.     |
| StepRun                      | id, runId, stepId, phạm vi, điều kiện đã chọn, kết quả cần có, trạng thái                              | Một bước có thể làm tay, cần quyết định hoặc chia thành nhiều job.                      |
| Job                          | id, stepRunId, thao tác, đầu vào cố định, cấu hình, phạm vi, loại khả năng cần, khóa nhận kết quả      | Đơn vị xử lý có thể phát lại. Một job có thể có nhiều lần thử.                          |
| Attempt                      | id, jobId, số lần thử, workerId, quyền thực hiện hiện tại, thời điểm, lỗi, tiến độ                     | Một lần worker nhận việc. Quyền của lần cũ hết hiệu lực khi chuyển lần mới.             |
| Worker                       | id, phiên hiện tại, engine và phiên bản, model có sẵn, khả năng dừng và tiếp tục, tài nguyên           | Thực hiện thao tác đã giao. Không sở hữu Project, không tự duyệt lời hay sửa đầu nhánh. |
| Checkpoint                   | jobId, attemptId, inputRefs, engine, cấu hình, vùng hoàn tất, dữ liệu tiếp tục, kiểm tra tính toàn vẹn | Bằng chứng tiến độ đủ để tiếp tục hoặc xác định vùng phải làm lại.                      |
| Result / Artifact            | resultId, jobId, attemptId, vai trò, phạm vi, nguồn gốc, vị trí, trạng thái nhận                       | Đầu ra máy đã kiểm tra. Tách việc tạo thành công khỏi việc dùng kết quả trong tài liệu. |
| ManualDecision               | stepRunId, đối tượng và phiên bản, người thực hiện, lựa chọn, lý do, thời điểm                         | Chấp nhận, trả lại, chọn nguồn hoặc cho phép bỏ qua bước tùy chọn.                      |

Người dùng vẫn có thể vào Studio làm việc trực tiếp. Không bắt buộc tạo workflow cho mỗi lần cắt video hoặc sửa một cue. Khi khởi chạy riêng một thao tác dài, lưu thông tin lần chạy tối thiểu để tra lại và tiếp tục.

### A6 · Phạm vi đầu vào và cấu hình thực thi

**M06.** Khi bắt đầu, chốt danh sách mục tiêu theo phiên bản. Lưu cả tiêu chí lựa chọn để giải thích và danh sách đã chọn để tái hiện. Di chuyển playhead, thay vùng chọn hay thay đổi kết quả lọc sau đó không thay công việc đang chạy.

| Phạm vi                | Căn cứ cần chốt                                                                  |
| ---------------------- | -------------------------------------------------------------------------------- |
| Project hoặc tài liệu  | Danh sách tài liệu, nhánh và revision được chọn. Không tự thêm tài liệu tạo sau. |
| Khoảng thời gian       | Gốc, khoảng [đầu, cuối), phiên bản dựng và vùng đọc bổ sung nếu cần ngữ cảnh.    |
| Clip                   | Đường qua từng lần đặt, các vùng nguồn và vai trò thực dùng theo A3.             |
| Cảnh hoặc lượt         | Phiên bản xác định cảnh, các lượt, phần lời và ngữ cảnh theo K3.                 |
| Cue được chọn          | ID có thứ tự, phiên bản track và lời. Giữ cả lựa chọn rời nhau.                  |
| Những mục bị ảnh hưởng | Quy tắc thay đổi, phiên bản trước và sau, danh sách đã xác nhận cần rà.          |

Phân biệt phạm vi **đọc** và phạm vi **được ghi**. Ví dụ khi dịch lại 15 câu, có thể đọc thêm các câu lân cận đủ điều kiện theo K4. Không ghi lại những câu chỉ dùng làm ngữ cảnh. Nếu một đơn vị nghĩa vượt biên, hiển thị phần liên quan và xin xác nhận trước khi mở rộng phạm vi. Khi kết quả chồng với sửa tay, áp dụng I4.

**M05.** Lưu cấu hình yêu cầu khi khởi chạy và cấu hình thực tế của từng lần thử. Bao gồm công cụ, phiên bản, định danh model và phiên bản nếu có, ngôn ngữ, vùng OCR, luồng ASR, tham số ảnh hưởng kết quả, phiên bản hướng dẫn và ngữ cảnh thực dùng nếu có. Lưu nguồn nhập và cách giải mã cho SRT thay vì gán model. Phân biệt không áp dụng, không xác định và giá trị đã xác minh. Không ghi khóa, token hoặc thông tin đăng nhập.

Nếu engine tự chọn model khác, báo khác biệt và kiểm tra lại quyền sử dụng trước khi gửi dữ liệu. Không coi hai cấu hình chưa rõ là tương đương để tiếp tục checkpoint. Thử lại giữ cùng mục tiêu và cấu hình tương thích. Chủ động đổi model, nội dung hoặc phạm vi tạo job mới có liên hệ đến job trước. Không hứa tái tạo kết quả giống hệt khi dịch vụ không công bố phiên bản.

## 2. Ví dụ Vietsub

| Bước             | Điều kiện vào                                            | Kết quả đủ để đi tiếp                                                                                            |
| ---------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Chuẩn bị         | Chọn phiên bản dựng, vùng, nguồn và cách nhận từng track | Danh sách đầu vào đã xác minh. Nếu một nguồn thiếu, chỉ chặn nhánh cần nó.                                       |
| OCR và ASR       | Mỗi nhánh chọn nhận dạng cục bộ hoặc nhập SRT            | Hai nhánh độc lập. Có thể hoàn thành với một nguồn khi người dùng chọn theo S2. Nhánh lỗi vẫn ghi nhận lỗi.      |
| Đối chiếu        | Có ít nhất một bản được chọn                             | Người dùng chọn mốc, xác nhận nhóm, xử lý hoặc ghi nhận phần thiếu. Nguồn đến muộn đi vào danh sách chờ so sánh. |
| Ngữ cảnh và dịch | Bằng chứng, mốc và lựa chọn tri thức theo từng lượt      | Lời nháp thủ công hoặc đề xuất từ agent đã được phép dùng. Không cần AI để tiếp tục.                             |
| Duyệt            | Phiên bản lời xác định                                   | Trả lại kèm lý do mở lượt sửa mới cho phần liên quan. Duyệt không tự chạy TTS.                                   |
| Biên tập         | Có lời đủ điều kiện theo phạm vi                         | Hai chuỗi cue, phần chỉ hiển thị, kiểm tra mốc và trạng thái cần rà.                                             |
| Giao             | Chọn nháp hay hoàn tất, đích và phạm vi                  | Hai SRT theo lựa chọn hoặc chuyển Visual sang bản dựng. Mỗi kết quả bắt buộc phải được xác minh riêng.           |

Kiểm tra định nghĩa trước khi chạy. Các bước phải có đầu vào đúng loại, không lấy dữ liệu của Project khác, không tạo vòng chạy tự động vô hạn. Trả lại để sửa tạo lượt xử lý mới có căn cứ, không tự gọi lại dịch vụ. Nhánh tùy chọn chỉ được bỏ khi người dùng hoặc điều kiện đã xác định cho phép. Không biến thất bại thành thành công bằng cách bỏ qua âm thầm.

### M02 · Tiến độ thuộc lần làm việc cụ thể

Để trả lời “bản dựng này đã dịch đến đâu”, hiển thị phiên bản dựng, tài liệu đích và ngôn ngữ, nhánh, quy trình và lần chạy nếu có, phạm vi cùng mốc cập nhật. Nếu làm trực tiếp, dùng phiên bản tài liệu làm căn cứ. Khi có nhiều phương án, cho chọn bản theo dõi. Không lấy phần trăm cao nhất hoặc cộng dồn các lần chạy lại. Chưa cần tạo ProductionItem.

Ví dụ trong 10 đơn vị lời cần dịch có 8 đã duyệt, 1 bị trả và 1 chưa dịch. Hiển thị “8/10 đã duyệt, 1 cần sửa, 1 chưa dịch”. Hai bằng chứng chưa phân loại hiển thị riêng và chặn giao hoàn tất trong phạm vi tương ứng. Không suy tiến độ từ số cue Voice. Nếu mẫu số bằng 0 thì phân biệt chưa xác định phạm vi với không có lời cần xử lý. Đổi phạm vi hoặc phiên bản tạo căn cứ tính mới, giữ lịch sử cũ.

Khi tổng hợp nhiều vùng cùng căn cứ, chỉ tính một lần mỗi đơn vị trùng. Nếu khác ngôn ngữ, phiên bản hoặc đơn vị đo, trình bày từng nhóm. Một lần xuất nháp thành công không làm thay đổi số phần lời đã duyệt.

## 3. Trạng thái và quyền thao tác

| Trạng thái job | Khi nào vào                                        | Đường ra hợp lệ                                                                                                                                                                          |
| -------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| waiting        | Chưa đủ đầu vào                                    | queued khi đủ, blocked nếu cần người xử lý, cancelled nếu bỏ                                                                                                                             |
| queued         | Đủ điều kiện, đang đợi tài nguyên                  | running khi nhận việc, paused nếu đóng workspace, cancelled                                                                                                                              |
| running        | Có một lần thử hiện hành                           | succeeded, failed, blocked, pausing, cancelling hoặc interrupted khi mất tiến trình hay không xác nhận được trạng thái                                                                   |
| pausing        | Đã yêu cầu dừng cấp việc và lưu mốc                | paused khi đã xác nhận dừng, interrupted nếu mất worker, cancelling nếu yêu cầu hủy, failed khi lỗi đã xác minh, succeeded nếu hoàn tất hợp lệ trước điểm dừng                           |
| paused         | Đã dừng và biết phạm vi còn lại                    | queued sau khi xác minh điều kiện tiếp tục, blocked nếu điều kiện đổi, cancelled                                                                                                         |
| interrupted    | Mất tiến trình hoặc không xác nhận được trạng thái | Nếu có ý định hủy, chỉ sang cancelling hoặc cancelled sau đối chiếu. Nếu không, có thể sang succeeded, paused, blocked hoặc failed sau kiểm tra. Chưa đủ bằng chứng thì giữ interrupted. |
| blocked        | Thiếu tệp, model, quyền, dung lượng hoặc lựa chọn  | waiting hoặc queued khi được giải quyết, cancelled khi bỏ                                                                                                                                |
| failed         | Lần thử gặp lỗi đã xác định                        | Lưu bằng chứng lỗi. Thử lại cùng đầu vào tạo attempt mới nếu được phép. Đổi nội dung đầu vào tạo job mới.                                                                                |
| cancelling     | Đã ghi yêu cầu hủy, ngăn ghi kết quả mới           | cancelled khi xác nhận dừng, interrupted khi mất liên lạc. Luôn giữ ý định hủy.                                                                                                          |
| cancelled      | Đã xác nhận hủy                                    | Kết thúc. Muốn thực hiện lại phải có yêu cầu mới.                                                                                                                                        |
| succeeded      | Kết quả yêu cầu đã kiểm tra và ghi nhận            | Giữ nguyên lịch sử. Việc đích có nhận kết quả hay không là trạng thái khác.                                                                                                              |

**Ở cấp bước và lần chạy**, chờ người duyệt không chiếm worker. Hiển thị riêng số bước đang chạy, chờ người dùng, bị chặn, thất bại và đã xong. Chỉ xong khi mọi đầu ra bắt buộc trong phạm vi đã được nhận hoặc giao theo quy tắc. Nháp đã xuất không chuyển lời thành đã duyệt. Khi hủy run, dừng cấp việc mới và hủy phần chưa xong, giữ lịch sử cùng các kết quả đã nhận.

**Độ tiến triển** tính theo các vùng hoàn tất hợp lệ, có thể hiển thị 2/5 đoạn hoặc 80/120 giây. Khi độ dài khác nhau, nêu rõ đơn vị. Không lấy trung bình phần trăm OCR, ASR và số câu duyệt. Nếu chưa có tổng thì hiển thị giai đoạn và phần đã làm. Không kết luận xong từ con số 100% do engine báo.

### A4 · Bốn câu hỏi độc lập khi mở lại một job

| Câu hỏi                | Ví dụ giá trị                                         | Ý nghĩa                                                                                    |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Thực thi đến đâu?      | running, interrupted, succeeded                       | Trạng thái xác nhận được theo bảng trên.                                                   |
| Người dùng yêu cầu gì? | Tiếp tục, tạm dừng, hủy                               | Ghi bền vững trước khi phát lệnh. Đóng workspace không được hạ yêu cầu hủy thành tạm dừng. |
| Đã có kết quả gì?      | Chưa có, một phần, đủ và hợp lệ, thiếu hoặc hỏng      | Theo từng đầu ra và vùng. Tệp mất sau khi hoàn tất không viết lại lịch sử chạy.            |
| Đích đã dùng chưa?     | Chưa áp dụng, chờ rà, nhận một phần, đã nhận, từ chối | Xét từng đích, phiên bản và vùng. Nhận vào tài liệu không tự duyệt nội dung.               |

**C04.** Nếu đã ghi yêu cầu hủy rồi mất kết nối, giữ trạng thái interrupted và ý định hủy. Không xếp hàng lại. Khi xác minh worker đã dừng thì chuyển cancelled. Nếu còn chạy, tiếp tục yêu cầu hủy với quyền ghi kết quả đã thu hồi. Nếu chưa xác minh được, giữ trạng thái chưa rõ và chặn tự gửi lại. Kết quả đã ghi nhận trước lúc hủy giữ nguyên lịch sử. Phần trả sau không được tự công bố.

Khi không có yêu cầu hủy, chỉ xác nhận succeeded nếu có đủ bằng chứng kết quả hợp lệ của lần thử có quyền. Nếu đã dừng và còn phần dở, chuyển paused sau kiểm tra. Chỉ quay lại queued khi người dùng chọn tiếp tục và các điều kiện vẫn hợp lệ. Quyết định tiếp nhận được lưu riêng kể cả khi có nhiều tài liệu cùng dùng một kết quả.

### Khi hoàn thành, hủy và thử lại xảy ra gần nhau

Theo W4, dùng thời điểm Project xác nhận sự kiện để phân xử. Thời điểm thông báo xuất hiện trên giao diện và đồng hồ worker không quyết định kết quả.

| Điều đã được Project xác nhận trước              | Thông báo đến sau                   | Hành vi                                                                                                                   |
| ------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Nhận kết quả hợp lệ                              | Người dùng bấm hủy job              | Giữ kết quả. Cho người dùng từ chối áp dụng nếu chưa nhận vào tài liệu. Không đổi job đã xong thành bị hủy.               |
| Chấp nhận yêu cầu hủy                            | Worker gửi kết quả                  | Không công bố kết quả vào kho hoặc tài liệu. Đối chiếu tệp dở dang. Chỉ báo đã hủy sau khi xác nhận dừng.                 |
| Cấp quyền cho lần thử mới sau khi thu hồi lần cũ | Lần cũ trở lại                      | Không dùng tiến độ hoặc đầu ra cũ để ghi đè lần mới. Nếu là dịch vụ tính phí, phải kiểm tra lần cũ trước khi cấp lần mới. |
| Đã ghi kết quả nhưng phản hồi bị mất             | Cùng lần thử gửi lại cùng đầu ra    | Trả lại xác nhận của kết quả trước. Không tạo thêm bản thô, cue hay tệp xuất.                                             |
| Người dùng chọn SRT thay cho một nhánh bị chặn   | Model của nhánh cũ trở nên khả dụng | Không tự khởi chạy. Lưu lựa chọn thay thế ở bước. Nếu muốn nhận dạng lại, tạo yêu cầu mới.                                |

Ví dụ OCR máy thành công, ASR được thay bằng SRT và cả hai đã được chọn. Bước chuẩn bị nguồn có thể hoàn tất dù job ASR cũ không thành công. Lịch sử vẫn cho biết nguyên nhân và ai đã chọn SRT. Bước duyệt lời vẫn chờ người dùng.

## 4. Đóng workspace và mất điện

1. Chặn cấp việc mới và ghi ý định tạm dừng. Chốt nháp theo [R1](revision-recovery.md). Đóng một tab đơn lẻ không đồng nghĩa đóng workspace.
2. Với engine có mốc tiếp tục, yêu cầu dừng ở mốc hợp lệ, ghi tiến độ và kết quả hoàn tất. Nếu chỉ xử lý theo khối, cho hoàn thành khối đang chạy trước khi đóng hoặc dừng và làm lại khối dở. Nếu engine chỉ chạy toàn tệp, báo rõ cần chạy lại toàn job đó.
3. Nếu engine không phản hồi, giữ trạng thái đang dừng. Cho chọn đợi, quay lại workspace hoặc xác nhận kết thúc tiến trình do CueFlow sở hữu và bỏ phần chưa lưu. Không dừng tiến trình dùng chung của người dùng. Không báo đóng an toàn khi worker cục bộ còn chạy.
4. Dịch vụ ngoài đã nhận yêu cầu có thể không hỗ trợ hủy. Ghi mã yêu cầu nếu có, chặn nhận tự động, thông báo trạng thái chưa xác định và nguy cơ tính phí. Không cam kết dừng được hệ thống bên ngoài. Không tiếp tục gửi yêu cầu sau khi đóng.
5. Khi mở lại, đối chiếu các lần còn running, pausing, cancelling hoặc interrupted với phiên worker thực. Xác minh checkpoint, phát hiện đầu ra đã hoàn tất nhưng mất xác nhận. Hiển thị phần dùng lại được, phần phải chạy lại và lý do. Chỉ chạy tiếp khi người dùng chọn. Job bị hủy không được hồi sinh sau sự cố.

Một checkpoint hợp lệ phải khớp Project, đầu vào, phiên bản hoặc đoạn thực dùng, cấu hình, engine, model và định dạng tiến độ tương thích. Kiểm tra tệp và phạm vi trước khi dùng. Di chuyển đúng nguồn theo P4 không làm mất tiến độ. Nếu đổi một đoạn, lập job mới cho đầu vào mới và chỉ tái sử dụng kết quả độc lập đã xác minh. Không nạp trạng thái nội bộ của engine cũ vào model khác.

### Ví dụ kiểm tra khối nhận dạng

Giả sử vùng [0, 90) giây được một adapter hỗ trợ chia thành ba khối 30 giây. Đây là ví dụ, chưa quyết định kích thước khối hoặc thay đổi cách chạy Subtitle Edit. Khi đóng ở giây 47, khối đầu đã được xác nhận, khối hai chưa có mốc. Nếu dừng ngay thì mở lại từ giây 30, không lấy giây 47 theo thanh tiến độ.

Khi engine đọc chồng để có ngữ cảnh, tách vùng đọc khỏi vùng chịu trách nhiệm. Dùng điểm bắt đầu tuyệt đối đã chuẩn hóa để chọn khối chính cho câu qua biên. Nếu các lần nhận dạng cho mốc khác nhau hoặc câu bị cắt, giữ cả bằng chứng, báo cần rà. Không gộp chỉ vì chuỗi chữ trùng nhau. Phân biệt tiếng lặp có nghĩa với kết quả gửi lại cùng lần chạy.

## 5. Tránh ghi trùng và xử lý lỗi

- Mỗi đầu ra logic có khóa ổn định gồm job, vai trò và vùng. Cùng một yêu cầu được gửi lại dùng cùng ID thao tác. Chạy lại có chủ đích để lấy bản mới dùng ID khác theo S1. Không loại trùng bằng nội dung câu.
- Trước khi ghi, kiểm tra quyền của attempt hiện hành, trạng thái hủy, đầu vào và tệp tạm. Hai kết quả cùng khóa nhưng khác nội dung phải giữ riêng để điều tra. Kết quả đã ghi mà mất phản hồi chỉ trả xác nhận cũ. Attempt cũ trả muộn không được thay kết quả đã nhận.
- Nếu đích có nháp hoặc revision mới, giữ kết quả hợp lệ ở trạng thái chờ nhận theo [I4](studio-integration.md). Nếu người dùng đổi nguồn hoặc quyền gửi dữ liệu, không tự gửi lại dữ liệu cũ. Thông tin sai phạm vi Project phải bị từ chối trước khi ghi.
- Lỗi tạm thời ở bước cục bộ có thể thử lại với giới hạn và thời gian chờ. Hết dung lượng, sai cấu hình hoặc thiếu nguồn thì dừng chờ xử lý. Timeout bên ngoài có thể đã phát sinh phí, phải tra theo ID yêu cầu hoặc hỏi trước khi gửi lại.
- Chỉ giao tệp và vùng cần thiết. Giới hạn số việc chạy cùng lúc theo tài nguyên khả dụng. Hai bước độc lập về nghiệp vụ không bắt buộc chạy đồng thời trên GPU. Nhật ký mặc định giữ mã lỗi, ID và bước, tránh ghi lời thoại riêng tư, đường dẫn đầy đủ, prompt và khóa.

## 6. Quyết định đã duyệt và ca kiểm tra

| Mã  | Quyết định                                                             | Tình huống nghiệm thu dự kiến, chưa chạy                                                                             |
| --- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| W1  | Tách thiết kế, lần chạy, bước, job và lần thử. Cho thao tác trực tiếp. | Đổi workflow khi đang chạy. Lần cũ giữ cấu hình. Dịch tay được khi AI chưa cấu hình.                                 |
| W2  | Nhánh độc lập, chờ duyệt không giữ worker.                             | ASR thiếu model, OCR vẫn xong. Dùng SRT thay thế có ghi lựa chọn. Trả lại một câu không chạy lại cả đoạn.            |
| W3  | Tạm dừng theo khả năng thật, mở lại có xác nhận.                       | Thử ba mức tiếp tục, hết dung lượng khi đóng và mất điện giữa khối. Không còn job cục bộ chạy sau khi xác nhận đóng. |
| W4  | Xác nhận đầu ra duy nhất theo phạm vi và lần thử có quyền.             | Mất phản hồi, gửi lại, kết quả cũ về sau hủy và câu lặp qua điểm nối. Không ghi đè hoặc tạo cue trùng.               |
| W5  | Giới hạn tài nguyên và quyền ra ngoài.                                 | Dịch vụ trả chậm, không tự gửi lần hai. Nhật ký không chứa bí mật. Máy thiếu tài nguyên xếp việc chờ.                |
