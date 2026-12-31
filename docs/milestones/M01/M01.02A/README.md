# CueFlow V4 · M01.02A · Kiểm tra mốc tại điểm nối

**Đề xuất** dùng FFmpeg làm chuẩn đối chiếu xuất file trong đợt kế tiếp. Giữ MLT trong danh sách thử preview nhiều track. Chưa chọn engine sản phẩm.

## Phép đo

Linux, FFmpeg 7.1.6, melt 7.30.0. Nguồn nhân tạo dài 12 giây, FFV1 320×180 CFR 25 fps và WAV mono PCM 48 kHz riêng. Ghép [0,4) với [8,12) tính bằng giây. Hình sáng và xung âm bắt đầu ở 3,2 / 8 / 8,8 giây nguồn. Hai phương án đổi cả cao độ theo tốc độ. Đầu ra MKV FFV1 + PCM. So sánh cạnh lên sau giải mã, độ phân giải hình 40 ms, âm 1 ms. Kiểm tra thêm PTS từng khung giải mã so với thời lượng cộng dồn, dung sai 1,1 ms.

| Tốc độ | Các mốc dự kiến (ms) | Độ dài (ms) | FFmpeg | MLT XML |
|---|---|---|---|---|
| 0,8× | 4000 / 5000 / 6000 | 10000 | Khớp 3/3 | Khớp 3/3 |
| 1× | 3200 / 4000 / 4800 | 8000 | Khớp 3/3 | Khớp 3/3 |
| 1,25× | 2560 / 3200 / 3840 | 6400 | Khớp 3/3 | Khớp 3/3 |

Các mốc đều rơi đúng biên khung theo thiết kế. Đây là kiểm tra thời điểm bắt đầu tín hiệu. SRT chỉ chứa mốc mẫu, chưa đo trình hiển thị. Chưa đo tua, tải phần cứng, video dài, VFR, phụ đề thật hoặc giữ cao độ.

## Những lỗi cần giữ trong hồ sơ

- Cấu hình melt ban đầu đặt in/out trực tiếp lên từng producer timewarp bằng CLI. Ở cả ba tốc độ chỉ tìm được tín hiệu thứ nhất dù độ dài đúng. Xem cli.log. Chuyển sang một producer mỗi nguồn và đặt in/out ở từng entry XML đã cho đủ tín hiệu. Chưa cô lập nguyên nhân ở cấp thư viện.
- MLT XML vẫn báo thiếu timestamp khi đóng gói âm thanh ở cả ba tốc độ và lỗi encode audio frame 160 tại 1,25× dù tiến trình trả mã 0. Tệp giải mã đủ thời lượng và qua kiểm tra PTS. Cần điều tra trước khi chọn cho production. Xem final.log.
- Nên kiểm tra nội dung hai bên điểm nối, độ dài và nhật ký lỗi độc lập.

## Chạy lại

Giải nén vào thư mục riêng. Cần Python 3.10+, ffmpeg, ffprobe và melt với timewarp, avformat trong PATH. Kiểm tra bằng python test.py từ thư mục giải nén. Thư mục output nhận kết quả khi chạy lại. Dữ liệu mẫu gốc của lần đo nằm trong evidence. Không chạy Python với -O vì sẽ bỏ qua assert. Khi so sánh cần đọc cả stderr.

Tài liệu kỹ thuật [MLT timewarp](https://www.mltframework.org/plugins/ProducerTimewarp/) · [MLT framework](https://www.mltframework.org/docs/framework/) · [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html)
