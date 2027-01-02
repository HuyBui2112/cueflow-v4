# Xem trước bản dựng trên Windows

Mở dự án để vào Video Editor. Nút tên bản dựng mở tài liệu, ghi chú và lịch sử. Mũi tên cạnh CueFlow đóng dự án. Trong kho nguồn, nhấp để chọn, Ctrl để chọn rời, Shift để chọn khoảng, nhấp đúp để nối cuối hoặc kéo vào khoảng trống trên track tương thích. Gỡ nhiều tệp xử lý từng mục và báo lỗi cho nguồn đang dùng. Dấu sao lưu tham chiếu đến tệp trong dự án. Mẫu chữ và hình lưu cục bộ trong hồ sơ ứng dụng.

Phím N bật/tắt hút hai mép clip trong phạm vi 7 px, F thu gọn panel, Esc đóng trợ giúp. Vạch xanh đánh dấu mốc hút. Trong lúc kéo, ưu tiên vị trí mới nhất, giữ hình đã giải mã, tạm bỏ qua seek track tiếng riêng và dùng fastSeek nếu trình phát hỗ trợ. Thả chuột sẽ yêu cầu đúng thời gian nguồn bằng currentTime. Phải đo khung hình hiển thị riêng để đánh giá độ chính xác. Các thuộc tính clip hiện áp dụng cho preview và được lưu trong bản dựng.

Thumbnail và sóng âm cần `ffmpeg` trong PATH của Desktop (đã thử với FFmpeg 9.0.1 trên Windows). WebView2 vẫn đảm nhiệm phát. Khi thiếu FFmpeg hoặc nguồn không giải mã được, ảnh có thể hiện dấu gạch và sóng âm để trống.

Desktop lấy frame từ luồng hình đầu tiên trong khoảng nguồn được giữ lại và lấy đỉnh biên độ từ luồng tiếng đầu tiên chuyển về mono 8 kHz. Mỗi ô ban đầu dài 20 ms, ghép từng cặp khi đạt 65.536 ô. Đây là hình minh họa để dựng, không dùng để đo đồng bộ. Lần đầu phải đọc hết luồng tiếng. Mỗi editor chạy tối đa hai yêu cầu cùng lúc và lưu trong RAM tối đa 512 kết quả hoặc 12 MiB dữ liệu trả về.

## Phạm vi

[Preview](../../apps/desktop/src/application/preview.ts) giữ các phần tử media của clip hiện tại và chuẩn bị tối đa một clip kế trong hai giây tiếp theo trên từng track. Mỗi phiên bản nguồn đi qua [giao thức cuepreview](../../apps/desktop/src-tauri/src/preview.rs). Rust tra session và version đã đăng ký trong Project, kiểm tra trạng thái, kích thước và thời gian sửa trước khi đọc. Trình phát không truyền đường dẫn hệ thống vào giao thức. Một phản hồi theo Range cung cấp tối đa 2 MiB. Ảnh tải một lần giới hạn 32 MiB.

- Thời gian timeline tính bằng µs. Với clip phủ khoảng nửa mở [start, end), thời gian giải mã tính bằng giây bằng `(keepIn + (T - start) × speedPpm / 1_000_000) / 1_000_000`. Chỉ đổi sang số thực tại lớp xem trước. Điểm nối thuộc clip phải.
- Track trên hiển thị phía trước. Vùng không có hình để đen. Tắt hình vẫn giữ tiếng nếu có. Mỗi nguồn tiếng đang bật dùng một phần tử media. WebView2 chọn luồng mặc định, chưa hỗ trợ chọn từng luồng hoặc bù offset ngoài.
- Khi phát, ưu tiên currentTime của track audio đang bật tiếng, tiếp theo là media đang phát. Khoảng trống hoặc ảnh tĩnh dùng đồng hồ monotonic. Khi kéo thước, gộp yêu cầu theo lần vẽ, giữ đích mới nhất trong lúc decoder đang seek. Khi sửa bản dựng, đổi nhánh hoặc đóng Project, giải phóng phần tử media cũ.
- Hai giá trị tạm thời để điều chỉnh sau khi có thêm số đo là ngưỡng sửa lệch luồng phụ 80 ms và ngưỡng tránh tua lại clip đã nạp sẵn 25 ms khi chuyển tự nhiên. Tua chủ động vẫn yêu cầu thời gian đích. Không dùng các giá trị này làm tiêu chuẩn nghiệm thu đồng bộ.

## Kiểm tra thực tế

Chạy bản debug Tauri trên Windows với WebView2 báo Edg/159, Project tạm trên ổ E, hồ sơ ứng dụng riêng và đầu ra loa bị tắt. Dùng hai MP4 H.264/AAC 480 × 270 dài 5 s và 640 × 360 dài 8,008 s, một WAV 12 phút và PNG rộng 1280 px. Không đưa nguồn và hồ sơ thử vào Git.

Để kiểm tra lại, chạy `pnpm dev`, tạo một bản dựng và nối hai video trên cùng track. Thêm WAV trên track audio riêng. Dùng DevTools WebView2 quan sát các phần tử trong `.cut-layers`, currentTime, readyState, muted, videoWidth và bộ đếm giải mã. Chạy `pnpm test` để kiểm tra xử lý Range và xem README để chạy thêm kiểm thử nguồn thật.

| Thao tác                                                        | Kết quả quan sát                                                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Tua 32 lần bằng ô playhead, kiểm tra trước, tại và sau điểm nối | 4,999 s còn hiện clip 1. Tại 5 s và 5,001 s, clip 2 báo thời gian nguồn 0 và 0,001 s                          |
| Kéo thước bằng 36 lần di chuyển con trỏ và thả ở khoảng 7,776 s | Video thứ hai báo 2,776001 s, WAV báo 7,776001 s                                                              |
| Trim đầu 1 s, khép khoảng, tua tới 0,5 s                        | Video báo 1,5 s và WAV báo 0,5 s                                                                              |
| Đặt tốc độ clip 1 thành 2×, tua tới 1,25 s                      | Video báo 2,5 s, WAV báo 1,25 s. Tại 3 s chỉ còn tiếng WAV và hình nền đen                                    |
| Tua WAV tới 674,5 s, phát tới cuối từ 719,55 s                  | Đọc được phần sau file, tự dừng ở 720 s                                                                       |
| Phát qua điểm nối, ẩn hình, tắt tiếng, đóng Project khi phát    | Bộ đếm giải mã hình và âm tăng. Video ẩn vẫn giữ tiếng cho tới khi mute. Sau khi đóng không còn phần tử media |

Đo từ 4,4 s qua biên 5 s bằng requestVideoFrameCallback. Lấy expectedDisplayTime của callback đầu tiên quan sát được trên clip 2 trừ callback cuối trên clip 1. Một lần trước điều chỉnh là 147,2 ms. Ba lần sau là 112,4 / 118,4 / 116,3 ms. Frame nguồn tương ứng ở 4,966667 s và 0,033367 s. Frame đầu có thể đã được nạp trước khi đăng ký callback. Khoảng này không đo trực tiếp thời gian màn hình đen hay khoảng hụt âm.

Chưa kiểm chứng đầu ra loa, đồng bộ theo mẫu âm, PTS từng frame VFR, độ trễ trên video dài độ phân giải cao hoặc khả năng phát mọi codec trong thư viện. Không dùng preview này làm căn cứ xác nhận chính xác từng khung cho xuất phim.
