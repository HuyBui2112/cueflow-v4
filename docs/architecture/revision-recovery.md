# Lưu công việc, phiên bản và khôi phục

**PO đã duyệt R1–R5 ngày 02/01/2027.** Mục tiêu là người dùng biết phần nào đã an toàn trên đĩa, có thể quay lại lời từng duyệt và không vô tình làm mất nguồn. Tuân thủ [P1–P5](project-asset-library.md), [E6](video-editor.md) và [S1–S6](subtitle-studio.md).

V2, crates/database/migrations/series_001.sql, giữ phiên cha cùng revision cha. V3, docs/architecture/data-model.md và storage-layout.md, tách lịch sử thao tác, phiên bản và backup. Chính sách dưới đây áp dụng cho V4, không khẳng định V3 đã triển khai đầy đủ.

## 1. Người dùng muốn quay lại điều gì?

| Câu hỏi                                            | Cơ chế                                | Giới hạn                                                      |
| -------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------- |
| Vừa kéo nhầm cue, làm sao hoàn tác?                | Undo/redo theo tài liệu trong phiên   | Không hứa giữ toàn bộ lịch sử thao tác sau khi đóng ứng dụng. |
| Mất điện khi đang gõ, còn phần nào?                | Bản nháp tự lưu có mốc ghi thành công | Chỉ khôi phục tới lần ghi bền vững cuối cùng.                 |
| Muốn biết bản nào từng được dịch, duyệt hoặc giao? | Revision và thông tin lần giao        | Không bảo đảm còn byte của tệp ngoài nếu tệp đã bị ghi đè.    |
| Muốn thử cách dịch khác?                           | Tạo nhánh từ phiên bản đã chọn        | Nhánh mới dùng chung nguồn. Không tự thay nhánh đang giao.    |
| Đóng workspace khi đang nhận dạng?                 | Checkpoint gắn lần chạy và đầu vào    | Khả năng tiếp tục tùy engine. Không suy tiến độ từ phần trăm. |
| Ổ lưu Project bị hỏng?                             | Sao lưu công việc tại vị trí độc lập  | Phải sao lưu riêng media ngoài và tệp xuất cần giữ.           |

## 2. Lưu và hoàn tác

**Đề xuất mặc định** lưu nháp sau khi kết thúc một thao tác logic. Với nhập chữ liên tục, gộp theo đợt và hiển thị thời điểm lưu gần nhất. Chưa ấn định số giây hoặc dung lượng trước khi đo. Lưu chủ động, chuyển giao, duyệt, xuất và đóng bình thường đều yêu cầu hoàn tất ghi phần liên quan.

- Phân biệt “Đã sửa”, “Đang lưu”, “Đã lưu lúc …”, “Không lưu được” và “Có bản khác cần so sánh”. Chỉ báo đã lưu sau khi xác nhận ghi thành công. Nếu người dùng sửa tiếp trong lúc ghi, xác nhận cũ chỉ áp dụng đến số thứ tự thay đổi đã ghi.
- Kéo playhead, đổi zoom và lựa chọn thuộc trạng thái xem. Một lần kéo clip từ nhấn đến thả là một thao tác. Tách clip kèm ánh xạ tiếng, dồn nhiều track hoặc dời cặp đầu Voice–Visual phải hoàn tác trọn nhóm.
- Undo sửa dữ liệu làm việc trong tài liệu hiện hành. Redo chỉ hợp lệ khi chưa có sửa mới sau undo. Tự lưu không xóa khả năng undo. Không hoàn tác ngầm thao tác ở tài liệu khác.
- Quyết định duyệt, rút duyệt và lần giao có lịch sử riêng. Undo lời đã giao tạo thay đổi mới trên bản làm việc. Không xóa dấu vết duyệt, thu hồi tệp ngoài hay gọi lại dịch vụ mất phí.
- Một thay đổi kéo theo tài liệu khác đi qua [quy trình nhận thay đổi](studio-integration.md). Nếu phần thứ hai thất bại, giữ nguyên bản đã giao và cho thử lại thao tác nhận. Không hiển thị cả hai đã cập nhật.

### A1 · Phạm vi hoàn tác và phiên bản

Bản đang sửa là trạng thái người dùng nhìn thấy. Lịch sử thao tác cho phép quay lại trong phiên. Revision giữ mốc nghiệp vụ có thể tái hiện. Backup bảo vệ công việc khi dữ liệu gốc bị hỏng hoặc mất. Tự lưu nháp không tự tạo mốc duyệt, xóa lịch sử thao tác hay xác nhận đã sao lưu.

- **C01.** Sửa 100 cue và hoàn tác 5 lần trước khi chốt kiểm định. Mốc chốt phải tái hiện đúng lời, timing, liên kết, căn cứ duyệt và các đầu vào của mốc đó. Không bắt buộc sao chép mọi cue hoặc tạo một revision sản xuất cho từng phím. Thành phần không đổi được phép dùng chung nếu bất biến và còn được giữ. Tệp nguồn ngoài vẫn cần được bảo vệ riêng.
- **M04.** Sửa bản dựng A, chuyển sang phụ đề B, sửa một câu rồi quay về A và nhấn Ctrl+Z. Chỉ thao tác cuối của A bị hoàn tác. Các tab cùng chỉnh một bản làm việc chia sẻ lịch sử đó. Nhánh khác có lịch sử riêng. Nếu A không còn gì để hoàn tác, không chuyển lệnh sang B.
- Một lệnh thay đổi nhiều phần tử trong cùng bản làm việc phải thành công hoặc hoàn tác trọn nhóm. Với hai tài liệu, ghi bên tạo trước rồi nhận vào bên đích bằng thao tác riêng theo I4. Hoàn tác bên nhận chỉ gỡ thay đổi tại đích. Nếu muốn đồng bộ lại, phải đối chiếu phiên bản. Không hoàn tác xuyên tài liệu ngầm.

Chi tiết lưu đầy đủ hay chỉ lưu phần thay đổi thuộc giai đoạn kỹ thuật. Điều kiện nghiệm thu là khôi phục cùng nội dung nghiệp vụ sau khi mở lại, kể cả khi lịch sử Ctrl+Z trong phiên không còn.

## 3. Khi nào ghi revision?

| Sự kiện                                           | Cần giữ                                                                                                                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gõ và chỉnh sửa thường ngày                       | Nháp mới nhất, căn cứ bắt đầu sửa, thứ tự thay đổi. Không nhân bản Project cho từng phím.                                                                            |
| Lưu mốc, rẽ nhánh, giao qua Studio, khởi chạy job | Revision ổn định với ID tài liệu, nhánh, revision cha chính xác, người tạo, thời điểm, lý do và tham chiếu đầu vào. Dùng lại mốc nếu nội dung tương ứng đã bất biến. |
| Duyệt, trả lại hoặc rút duyệt                     | Sự kiện gắn đúng revision đối tượng được xét. Duyệt ở nhánh A không mặc nhiên duyệt nội dung khác ở nhánh B.                                                         |
| Áp dụng kết quả, cập nhật căn cứ hoặc phục hồi    | Revision kế tiếp ghi nguồn của thao tác và phạm vi nhận. Không sửa bản cha.                                                                                          |
| Xuất                                              | Thông tin lần giao trỏ đúng revision, phạm vi, cấu hình, trạng thái từng tệp, đường dẫn và dấu nhận diện nếu có.                                                     |

### Hai người ghi cùng một bản, kể cả trên một máy

Một tài liệu mở ở hai tab nên dùng chung phiên chỉnh sửa nếu cùng nhánh. Dù vậy, khi ghi vẫn so sánh revision gốc và số thay đổi dự kiến. Ví dụ tab A và worker xuất phát từ S4. A đã lưu thành S5, worker trả bản từ S4. Giữ kết quả của worker ở mục chờ nhận với căn cứ S4. Cho so sánh, nhận phần tương thích, lưu thành nhánh riêng hoặc bỏ kết quả. Không chọn bản thắng theo đồng hồ máy.

- Nếu A còn nháp chưa lưu, không được coi đầu nhánh S4 là đủ để ghi đè. Ghi nháp hoặc giữ kết quả chờ. Khi hai bên sửa cùng cue hoặc cùng khoảng trim, hiển thị cả hai giá trị.
- Hai Project trùng ID tại hai vị trí cần xử lý theo P1. Khi mở lần thứ hai cùng thư mục, chỉ một phiên có quyền ghi, phiên kia chỉ đọc. Sau sự cố, xác minh phiên cũ đã dừng trước khi lấy lại quyền. Không hỗ trợ ghi đồng thời qua thư mục đồng bộ trong giai đoạn này.
- Khôi phục S2 khi đầu nhánh là S5 tạo S6 có nội dung từ S2 và ghi lại thao tác khôi phục. S5 vẫn truy cập được. Quyết định duyệt của S2 được hiển thị như lịch sử, không tự cấp duyệt mới cho S6.

## 4. Sự cố khi ghi dữ liệu và tệp

Tệp do Project quản lý và dữ liệu nghiệp vụ có thể ghi xong ở các thời điểm khác nhau. Đề nghị cấp ID thao tác ổn định, lưu đích dự kiến, ghi tệp tạm trên cùng ổ với đích, kiểm tra, đưa vào vị trí chính thức rồi mới xác nhận kết quả. Không dùng tên tệp làm bằng chứng duy nhất. Các thao tác ghi lại sau sự cố phải nhận ra phần đã hoàn thành.

| Tình huống lúc mở lại                                 | Cách xử lý                                                                                                                                                     |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nháp bị ngắt giữa chừng                               | Dùng bản cuối đủ dữ liệu và hợp lệ. Nếu khác bản lưu chủ động, cho xem thời điểm và khôi phục vào bản riêng. Không tự bỏ bản còn nghi vấn.                     |
| Thiếu dung lượng hoặc tệp bị khóa                     | Giữ bản cũ, báo đường dẫn và phần chưa lưu. Cho thử lại hoặc lưu bản phục hồi ở vị trí người dùng chọn. Không xác nhận đóng an toàn khi còn thay đổi chưa lưu. |
| Chỉ có tệp tạm                                        | Kiểm tra ID, lần chạy và tình trạng. Tiếp tục nếu hợp lệ hoặc đánh dấu dở dang. Không đưa tệp thiếu vào kho.                                                   |
| Tệp đã hoàn tất nhưng chưa ghi nhận trong Project     | Đối chiếu ID, đích, phiên bản và dấu nhận diện. Nếu khớp, ghi nhận đúng một lần. Nếu có tệp khác cùng tên, giữ cả hai và yêu cầu chọn.                         |
| Project có tham chiếu nhưng tệp mất hoặc sai nội dung | Báo thiếu hoặc thay đổi. Không dùng bản khác trùng tên. Khôi phục từ backup hoặc liên kết lại có kiểm tra.                                                     |
| Visual.srt ghi thành công nhưng Voice.srt bị khóa     | Ghi trạng thái riêng từng tệp. Lần giao chưa hoàn tất. Cho thử lại Voice từ đúng revision, không ghi đè Visual, không trộn hai phiên bản.                      |
| Bản dữ liệu mới hơn ứng dụng hoặc nâng cấp bị ngắt    | Không mở ghi bằng phiên bản không hiểu dữ liệu. Kiểm tra bản sao trước nâng cấp và cho khôi phục ở vị trí riêng.                                               |

Nếu tệp xuất ngoài đã tồn tại, mặc định đề nghị tên khác. Chỉ thay thế khi người dùng chọn rõ đích và xác nhận. Không cho đặt đích trùng tệp nguồn được bảo vệ dù khác cách viết đường dẫn.

## 5. Sao lưu, phục hồi và dọn dữ liệu

**Phạm vi bản sao lưu công việc** gồm dữ liệu Project nhất quán tại một mốc, các tệp nội bộ cần giữ, lịch sử và checkpoint hợp lệ thuộc mốc đó. Kèm danh sách phiên bản, kích thước, dấu kiểm tra nếu có, nguồn ngoài và tệp xuất phải bảo vệ riêng. Loại cache, khóa, cấu hình máy, model và tệp tạm. Không xem bản sao trên cùng ổ là biện pháp chống hỏng ổ.

1. Khi sao lưu, chốt nháp, giữ ổn định các phiên bản và tệp cần đọc. Nếu chưa bảo đảm nhất quán thì tạm dừng công việc tại mốc an toàn. Kiểm tra dung lượng, không sao chép tệp đang ghi dở như kết quả hoàn tất.
2. Ghi sang vị trí người dùng chọn, kiểm tra nội dung so với danh sách. Nếu thiếu phần bắt buộc, báo bản sao chưa đầy đủ. Không thay bản tốt gần nhất bằng bản lỗi. Đề nghị sao lưu thủ công và trước thay đổi định dạng lưu trữ. Tần suất tự động và giới hạn dung lượng cần số liệu thực tế.
3. Phục hồi vào thư mục riêng. Xác minh phiên bản, ID và các tệp nội bộ. Mở xem trước, báo nguồn ngoài thiếu. Chọn thay đăng ký của Project cũ hoặc cấp ID mới cho bản độc lập. Không tự chạy lại tác vụ, ghi tệp xuất hay sử dụng kết nối AI từ máy cũ.
4. Xác nhận ánh xạ nguồn, kiểm tra một timeline và một tài liệu có lời đã duyệt. Chỉ cho phép tiếp tục job sau khi kiểm tra checkpoint với môi trường hiện tại. Giữ bản cũ cho tới khi người dùng quyết định.

### Kiểm tra quyền trước khi dọn hoặc phục hồi

Áp dụng [A2 về quyền quản lý tệp](project-asset-library.md). Bản sao lưu phải phân biệt tệp được quản lý, tệp chỉ tham chiếu và bản xuất được bảo vệ. Khôi phục vào thư mục mới không chuyển quyền sở hữu tệp ngoài cho Project. Nếu một tệp nội bộ đồng thời là nguồn của Project khác đã biết, giữ tệp ở đường dẫn đang được dùng hoặc hoàn tất chuyển liên kết có xác nhận trước khi dọn. Kiểm tra lại định danh và quyền ngay trước thao tác xóa. Nếu thông tin thay đổi kể từ lúc xem trước, dừng và yêu cầu rà lại.

### Nguyên tắc giữ lại

Giữ mọi phiên bản cần cho đầu nhánh, nháp khôi phục, bản duyệt, lần giao, tài liệu phụ thuộc và job có thể tiếp tục. Theo cả phụ thuộc gián tiếp, chẳng hạn bản dựng dùng phụ đề có tham chiếu về bản dựng trước. Phân biệt liên kết cần đọc nội dung với bản ghi lịch sử đã lưu đủ thông tin. Chưa tự xóa revision hoặc kết quả sản xuất cũ theo tuổi. Dọn cache có thể tái tạo riêng, báo trước nếu proxy là phương tiện xem duy nhất khi nguồn mất. Không xóa backup hoặc nguồn ngoài theo thao tác dọn cache.

### Mở bản phục hồi song song với bản gốc

Trường hợp cần phân biệt theo R3–R5 là phục hồi để tiếp tục chính Project cũ và tạo một Project độc lập để thử.

| Dữ liệu                    | Tiếp tục Project cũ                                              | Tạo bản độc lập                                                                                                 |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Nhận diện                  | Giữ ID, xác nhận nơi làm việc có quyền ghi                       | Cấp ID Project mới. Kiểm tra lại toàn bộ liên kết nội bộ trong phạm vi bản sao.                                 |
| Nháp, lời duyệt và lịch sử | Giữ tới mốc sao lưu. Chỉ rõ thay đổi sau mốc có thể thiếu.       | Giữ lịch sử xuất phát. Chỉnh bản sao không thay lời hoặc tiến độ bản gốc.                                       |
| Job và checkpoint          | Xác nhận phiên cũ đã dừng, kiểm tra mốc rồi mới cho tiếp tục     | Lịch sử chỉ dùng để tra cứu. Không thừa hưởng quyền nhận kết quả hay tự tiếp tục yêu cầu ngoài của Project gốc. |
| Tệp ngoài và đầu ra        | Liên kết lại nguồn, kiểm tra nếu tệp xuất hiện tại khác lần giao | Có thể dùng chung nguồn ngoài. Phải chọn đích mới khi xuất để không ghi đè sản phẩm bản gốc.                    |

Sau khi phục hồi, nếu thấy một job chưa rõ kết quả ở nhà cung cấp thì tra theo yêu cầu cũ theo [W5](workflow-execution.md) trước khi gửi lệnh mới. Không dựa vào trạng thái “đang chạy” ghi trong bản sao để suy ra tiến trình còn hoạt động.

## 6. Quyết định đã duyệt và ca kiểm tra

| Mã  | Quyết định                                                                  | Tình huống nghiệm thu dự kiến, chưa chạy                                                                       |
| --- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| R1  | Tự lưu nháp theo thao tác, undo/redo trong phiên theo nhóm.                 | Di chuyển cặp Voice–Visual, tự lưu, undo, sửa mới. Không còn redo sai, không đổi mốc nguồn.                    |
| R2  | Mốc bất biến khi giao, duyệt hoặc chạy job. Khôi phục tạo phiên bản mới.    | S4 → S5, khôi phục S2 thành S6. Mở lại đúng kết quả đã giao từ S5.                                             |
| R3  | Một phiên ghi Project, kiểm tra revision và nháp khi nhận kết quả.          | Hai tab và worker cùng sửa. Không mất nháp nếu kết quả cũ trả sau.                                             |
| R4  | Ghi có thể phục hồi theo ID thao tác, trạng thái riêng từng tệp.            | Mô phỏng ngắt ở từng điểm ghi trên dữ liệu thử. Không nhân đôi tệp hoặc báo đủ hai SRT khi chỉ một tệp hợp lệ. |
| R5  | Sao lưu công việc có kiểm tra, khôi phục riêng, giữ dữ liệu còn tham chiếu. | Khôi phục khi mất ổ nguồn. Thử backup thiếu tệp, bản trùng ID và tệp ngoài đã bị thay.                         |
