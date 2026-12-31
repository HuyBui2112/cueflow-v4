# CueFlow V4 · M01.02C · Timeline và preview

31/12/2026 · Nghiên cứu và thử nghiệm độc lập trên Linux · Chưa nghiệm thu preview Windows

**Đề xuất cho M01.03** — Đặt quy tắc thời gian trong cueflow-core. Dùng một bản dựng có phiên bản để cấp dữ liệu cho editor, phụ đề, voice và xuất file. Thử FFmpeg/libav với phiên giải mã giữ mở trước. Giữ MLT làm phương án so sánh nếu người dựng cần nhiều lớp và hiệu ứng. Chưa chốt engine hay cách đưa hình lên WebView2.

## 1. Vấn đề phải giải quyết

Tại [M01.02B, matrix.csv](https://github.com/HuyBui2112/cueflow-v4/blob/6d9a2911f075594d65e78919252bdd51b4a82fd4ecd5bce08af5c5fe2839f7df/docs/milestones/M01/M01.02B/evidence/matrix.csv), FFmpeg 48 kHz, 1×, keep=0 có mốc thứ hai dự kiến 4027 ms. Hình và âm đều ở 4054 ms. Kiểm tra A/V đơn thuần sẽ bỏ sót 27 ms lệch so với SRT. Cần báo cáo riêng hình trừ timeline, âm trừ timeline, âm trừ hình và cue thực sự hiển thị. Chưa có cơ sở bù một hằng số.

B so sánh hai cấu hình xuất khác nhau, FFmpeg giữ VFR và MLT dùng lưới 25 fps. Không thể quy toàn bộ chênh lệch cho thư viện. So sánh trực tiếp cần cùng lưới đầu ra, cùng quy tắc chọn khung và cùng chính sách giữ cao độ. Báo cáo riêng trường hợp bảo toàn VFR.

## 2. Chọn thành phần theo vai trò

| Phương án | Giá trị | Hạn chế và quyết định thử |
|---|---|---|
| FFmpeg/libav + phiên giải mã dài hạn | Kiểm soát PTS, đọc từ keyframe rồi giải mã tới đích, có chuẩn xuất từ B | Cần tự tổ chức đồng hồ, trộn âm, ghép lớp và hiển thị. Thử cho nguồn chính và lời gốc trước. PyAV chỉ dùng để đo. |
| MLT | Producer, playlist, multitrack, filter và consumer thích hợp thử ghép nhiều lớp | Cần ánh xạ biên sang profile và xử lý trễ âm. Chỉ đối chiếu khi có cấu hình tương đương. |
| HTMLVideoElement trong WebView2 | Nhanh để đo hình đến compositor và tương tác con trỏ trên máy thật | Khả năng codec, seek và đồng bộ nguồn âm riêng phải đo. Là mẫu đối chứng đơn nguồn. |
| mpv/libmpv | Có chế độ tua chính xác, thích hợp phát một nguồn tham chiếu | Phải kiểm chứng tích hợp hiển thị và cơ chế ghép nhiều nguồn. Hoãn tích hợp để giảm số nhánh thử. |
| OpenTimelineIO | Tham khảo clip, track, thời gian và liên kết tới nguồn ngoài | Chỉ cân nhắc cho trao đổi dự án. Không đảm nhiệm phát, cue review hoặc hàng đợi worker. |

## 3. Hợp đồng thời gian đề xuất

- Media là tham chiếu ổn định theo asset ID. Clip là một lần sử dụng, có ID riêng, asset ID, track, mốc vào và ra của nguồn, vị trí trên timeline và tốc độ hữu tỉ dương. Lưu time base và PTS gốc từng stream. Tính cả mốc bắt đầu khác 0 và độ dịch của lời tách riêng. Dùng phép toán kiểm tra tràn. Tránh chuyển số nguyên lớn qua JS Number.
- Khoảng [in, out) bao gồm mốc vào, loại mốc ra. Tại điểm nối liền nhau, clip sau sở hữu mốc. Khoảng trống phát đen/im lặng. Chồng lớp khác track thì lấy tất cả clip đang hoạt động theo thứ tự lớp. Chồng trên cùng track chỉ khi đã khai báo chuyển cảnh. Đợt này chỉ thử tốc độ cố định từng clip.
- Với tốc độ r và các mốc cùng đơn vị, nguồn S = in + (T − start) × r. Chiều ngược T = start + (S − in) / r. Xác định clip ID trước khi đổi ngược vì cùng nguồn có thể dùng nhiều lần. Không để độ dài tệp render tự quyết định mốc bắt đầu clip sau.
- Tổng thời gian dùng số hữu tỉ. Làm tròn gần nhất, hòa chọn chẵn ở biên xuất. Độ dài audio theo mẫu bằng round(end × Hz) − round(start × Hz) khi thời gian tính theo giây. Chỉ làm tròn sang ms lúc xuất SRT. Nếu hai biên trùng nhau sau làm tròn, đánh dấu để xử lý, không tự dời các câu tiếp theo.
- VFR dùng thứ tự trình chiếu PTS. Khi thả chuột, tìm khung có PTS ≤ S < PTS kế. Cho phép đọc trước điểm cắt để lấy khung phủ biên trái, chỉ hiển thị phần giao với khoảng clip. Chốt riêng quy tắc này với PO trước khi áp dụng cho xuất. Không suy PTS từ fps trung bình.
- Một phiên bản bản dựng gắn với bộ cue. Sửa video tạo revision mới. Đề xuất giữ phụ đề ở bản cũ và cảnh báo khi chuyển. OCR và ASR độc lập. Tùy chọn liên kết Visual–Voice chỉ cập nhật mốc đầu theo ý người dùng. Waveform đọc từ lời gốc. Không dùng waveform làm đồng hồ.

## 4. Luồng preview và giao diện

1. React quản lý thao tác, hiển thị track và bảng thuộc tính. Tách lớp Canvas 2D vẽ waveform, thumbnail, clip trong vùng nhìn thấy khỏi lớp playhead và tay nắm. Giữ DOM cho nhập liệu, focus bàn phím và danh sách cue. Chỉ chuyển sang GPU khi số đo cho thấy cần.
2. Dịch vụ Rust ngoài core giữ snapshot bất biến, decoder, bộ nhớ đệm và đồng hồ. Khi kéo, giữ tối đa một yêu cầu đang chờ, thay bằng đích mới nhất. Mỗi kết quả mang document ID, revision, session và số thứ tự. Loại kết quả cũ ngay trước khi trình bày. Khi thả, bắt buộc giải mã đúng đích, không dùng thumbnail để xác nhận.
3. Khi phát có tiếng, ưu tiên đồng hồ mẫu đã phát, tính đến độ trễ thiết bị. Khi tắt thiết bị âm dùng đồng hồ monotonic. Chuẩn bị sẵn clip kế trước biên. Nếu thiếu khung, ghi nhận trễ hoặc bỏ khung. Không dời cue để khớp hình trễ. Khi seek, vô hiệu hóa hàng đợi âm cũ và khởi tạo lại đồng hồ. Khi đóng workspace, dừng preview, tạm dừng worker, lưu checkpoint.
4. Thử LRU giới hạn theo byte, ví dụ 128 MiB cho khung đã giải mã trong phép đo đầu. Một khung RGBA 1080p gần 7,91 MiB chưa tính padding và bản sao. Cache theo asset, phiên bản, PTS, độ phân giải và hiệu ứng. Không tải toàn bộ video vào RAM.
5. Giữ core độc lập theo [AGENTS.md](https://github.com/HuyBui2112/cueflow-v4/blob/6d9a2911f075594d65e78919252bdd51b4a82fd4ecd5bce08af5c5fe2839f7df/AGENTS.md). Dùng IPC cho lệnh và telemetry gọn. Không gửi mỗi khung RGBA bằng JSON/event. Thử channel nhị phân có giới hạn hoặc bề mặt native khi cần. Đo chi phí sao chép, DPI và xếp lớp phụ đề trước khi chọn.

## 5. Kết quả tái hiện trong gói

| Kiểm tra | Kết quả |
|---|---|
| Đổi mốc nguồn sang timeline rồi đổi ngược, đối chiếu cột exact_ms và srt_ms của B | 72/72 dòng khớp. Đây là 9 mốc kỳ vọng lặp qua các cấu hình, không phải 72 lần xuất đúng. |
| Trước, tại, sau điểm ghép, trước đầu và tại cuối | 15/15 |
| 1.000 clip, mỗi clip 1 khung ở 30000/1001 fps | Cộng độ dài làm tròn từng clip lệch −470 mẫu ở 44,1 kHz và +400 mẫu ở 48 kHz. Dùng hiệu hai biên tuyệt đối lệch 0 mẫu so với tổng đã làm tròn. |
| Mở lại tệp mỗi lần, 100 lượt | 100 đúng, P50 40,313 ms, P95 65,279 ms |
| Giữ phiên mở, 100 lượt | 100 đúng, P50 34,305 ms, P95 59,321 ms |

Nguồn tự tạo 12 giây, 640×360, H.264, khoảng PTS xen kẽ 20/60 ms. Hai chế độ dùng cùng 100 đích, xen kẽ thứ tự. Đối chiếu PTS và CRC32 mặt phẳng độ sáng với giải mã tuần tự. Đo từ trước mở hoặc tái sử dụng đến khi chọn được khung, không tính CRC, đóng tệp, phát âm hoặc trình bày. Đã đọc toàn bộ nguồn để tạo chuẩn nên cache hệ điều hành có thể nóng. Cả hai chạy trong cùng tiến trình. Không phải phép so sánh khởi chạy CLI. P95 theo hạng gần trên.

Có một lần chạy Linux. Chưa đo Windows, WebView2, nội dung dài, nhiều lớp, GPU hoặc phát âm xuyên biên. Phiên bản libav mà PyAV dùng được ghi riêng với FFmpeg CLI trong evidence/environment.txt. Không đối chiếu trực tiếp với thời gian tua của B.

## 6. Tái hiện

Từ thư mục M01.02C, chạy python scripts/timing.py khi M01.02B nằm cạnh. Có thể truyền đường dẫn matrix.csv làm đối số. Phép đo tùy chọn python scripts/seek.py cần PyAV và FFmpeg có libx264. Tệp sinh ra trong output/ là kết quả chạy lại. Không chạy Python với -O. Không buộc cài thêm PyAV để thực hiện bài Windows. Không sửa evidence/ của lần đo Linux.

## 7. Tài liệu kỹ thuật

- [FFmpeg demux và seek](https://ffmpeg.org/doxygen/trunk/group__lavf__decoding.html), [PyAV Container.seek](https://pyav.org/docs/stable/api/container.html)
- [MLT Framework](https://www.mltframework.org/docs/framework/), [mpv manual](https://mpv.io/manual/stable/), [OTIO](https://opentimelineio.readthedocs.io/en/latest/)
- [Tauri events và channels](https://v2.tauri.app/develop/calling-frontend/), [MDN requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

Đây là đề xuất kỹ thuật. Các phím tắt, hành vi kéo thả, quy tắc cut và ngưỡng UX vẫn có thể thay đổi theo yêu cầu PO.
