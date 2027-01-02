# CueFlow V4

Nền tảng sản xuất nội dung theo Project. V4.01 chạy Desktop trên Windows.

Dùng PowerShell 7, Node 24 qua fnm, pnpm 10.34.10, Rust stable MSVC x64 kèm rustfmt, MSVC Build Tools với Windows SDK và WebView2 Runtime.

```powershell
fnm use
pnpm install
pnpm dev
```

Chạy từ gốc repo. Dùng `pnpm verify` để kiểm tra và `pnpm build` để tạo file EXE.

## Chuẩn bị phim đang tải trên Windows

Để tạo Project mới từ thư mục có `original` và `metadata.txt` UTF-8, chạy từ gốc repo sau khi đóng Desktop.

```powershell
cargo run -p cueflow-storage --example setup_film -- "D:\media\Tên phim"
```

Dòng `Tên phim: ...` đặt tên Project. Công cụ lưu nội dung metadata vào ghi chú bản dựng Master, chốt mốc, đóng và mở lại để kiểm tra. Thay đổi tệp sau đó không tự đồng bộ. Nếu đã có Project, mở từ **Thư viện**. Khi tải hoàn tất, chọn **Nhập**, mở Master và nhấp đúp nguồn trong kho để nối vào timeline. Chọn đầu và cuối vùng rồi dùng **Tách thành bản dựng** để tạo từng phần.

## Project trên Desktop

Trong **Thư viện**, chọn **Tạo dự án**, nhập tên rồi chọn thư mục cha trên ổ cục bộ. CueFlow tạo thư mục riêng `CueFlow-<UUID>` chứa `project.db`. Mở dự án vào thẳng Video Editor. Dùng mũi tên cạnh CueFlow để quay lại Thư viện. Nút góc trên bên phải mở cài đặt hút điểm và kiểu hiển thị kho media.

Nhấp chuột phải vào thẻ để **Đổi tên**, **Nhân bản** hoặc **Xóa**. Đổi tên giữ nguyên thư mục và ID. Bản sao có ID riêng, nằm cạnh bản gốc, chứa các tài liệu và lịch sử nhưng dùng chung tệp nguồn. Xóa chỉ gỡ khỏi danh sách trên máy. Mở lại bằng **Mở thư mục**.

Sau khi khởi động lại, chọn Project trong **Thư viện** hoặc dùng **Mở thư mục** để chọn thư mục chứa `project.db`. Danh sách gần đây nằm trong `%LOCALAPPDATA%\com.cueflow.desktop\catalog.db`. Khi mất catalog, mở trực tiếp từng Project để đăng ký lại. Không sao chép riêng file DB đang mở hoặc dùng schema thử trong docs để tạo Project.

## Tài liệu và phiên bản

Trong Project, mở **Tài liệu** trên thanh điều hướng, chọn loại tài liệu, nhập tên rồi bấm **Tạo tài liệu**. Chọn tài liệu và nhánh để chuyển qua lại. Mỗi loại hỗ trợ **Ghi chú tài liệu**. Bản dựng có Video Editor và màn hình xem trước.

- Sau 450 ms ngừng nhập, Desktop ghi nháp. Khi chuyển tài liệu, đóng Project hoặc thoát qua nút đóng cửa sổ, ứng dụng chờ ghi xong. Nếu ghi lỗi, giữ cửa sổ mở để người dùng thử lại hoặc chủ động bỏ phần chưa lưu. Khi ứng dụng dừng đột ngột, chỉ phần đã ghi xong mới được bảo toàn.
- Mở lại tài liệu để tiếp tục từ nháp gần nhất. **Lưu mốc** giữ một phiên bản bất biến. **Tạo nhánh** sao chép trạng thái làm việc, gồm cả nháp, sang nhánh độc lập. Hoàn tác trong ô ghi chú dùng lịch sử soạn thảo của WebView2 trong phiên.
- Trong **Lịch sử phiên bản**, xem nội dung rồi chọn **Khôi phục**. Nếu còn nháp khác mốc hiện tại, CueFlow chốt nháp trước và tạo mốc mới từ bản đã chọn trong cùng giao dịch. Không sửa các mốc cũ.

## Video Editor · Đợt 4

1. Tạo hoặc mở tài liệu **Bản dựng**. Nhập media trong kho bên trái. Nhấp đúp vào nguồn để nối vào cuối track tương thích. Nếu chưa có track phù hợp, ứng dụng tạo track. Mỗi lần đặt có ID riêng.
2. Kéo trên thước thời gian hoặc nhập vị trí theo giây. Chọn clip rồi bấm **Tách** (`S`). Kéo thân để di chuyển, kéo mép hoặc dùng **Trim đầu** và **Trim cuối** tại playhead. Muốn chuyển track, chọn clip, chọn tên track đích rồi bấm **Đặt tại playhead**.
3. **Xóa** giữ khoảng trống. **Khép khoảng** đưa clip đang chọn về sát clip trước. Bật **Dồn đoạn** nếu muốn xóa hoặc đổi tốc độ và dịch các clip sau trên cùng track. CueFlow từ chối thao tác gây chồng clip.
4. Dùng `Ctrl+Z` và `Ctrl+Y` trong vùng dựng để hoàn tác và làm lại theo nhánh trong phiên. `M` bật hoặc gỡ dấu mốc. Đặt đầu vùng, cuối vùng và tên mới để tách một đoạn thành tài liệu độc lập.
5. Mỗi thao tác thành công ghi vào nháp. Dùng **Lưu mốc** để giữ phiên bản bất biến. Khôi phục sẽ giữ cả nội dung dựng và ghi chú. Nguồn có trong nháp hoặc mốc đã lưu được bảo vệ khỏi thao tác gỡ.

### Xem trước trên Windows

Chọn **Phát** ở giữa bảng nguồn và thuộc tính. Khi đang ở vùng dựng, dùng `Space` để phát hoặc tạm dừng, `←` và `→` để tua một giây. Kéo thước hoặc nhập **Playhead (s)** để dừng ở vị trí mới. Thanh âm lượng chỉ điều chỉnh phiên xem trước. Nút **Ẩn** và **Tắt tiếng** áp dụng độc lập theo track. Khóa track vẫn cho phép phát.

WebView2 giải mã trực tiếp nguồn cục bộ. Nên thử MP4 H.264/AAC, WAV và PNG trước. FFprobe có thể đọc được tệp mà WebView2 không phát được. Nếu có cảnh báo, dùng **Kiểm tra nguồn** rồi **Liên kết lại** khi cần. Xem [thiết kế và kiểm tra preview](docs/development/preview-playback.md) để biết giới hạn về codec và độ chính xác tại điểm nối.

Bản dựng mặc định dùng canvas 1920 × 1080, 30 fps, 48 kHz, tốc độ 1× và ảnh tĩnh dài 5 giây. Chưa có render hoặc xuất video.

## Thư viện nguồn

Mở Project, chọn **Nhập tệp** để thêm video, âm thanh, ảnh hoặc SRT bằng tham chiếu. Video, âm thanh và ảnh cần `ffprobe` trong PATH. Kiểm tra bằng `ffprobe -version`. EXE chưa kèm FFmpeg. SRT được đăng ký như nguồn, chưa chuyển thành cue hay nhập trạng thái duyệt của V3.

- Thư viện hiển thị tên, đường dẫn, dung lượng, codec và thời lượng nếu có. Nhập lại cùng tệp không tạo thêm mục. Nếu nội dung trùng ở đường dẫn khác, có thể dùng mục hiện có hoặc giữ riêng.
- **Kiểm tra nguồn** đọc lại nội dung để đối chiếu SHA-256. Nhập và kiểm tra tệp lớn có thể mất thời gian. Khi mở Project, thư viện kiểm tra nhanh kích thước và thời gian sửa, đối chiếu lại nếu có dấu hiệu thay đổi hoặc đã mất liên kết.
- Dùng **Liên kết lại** sau khi di chuyển tệp. Chỉ nhận cùng nội dung và loại nguồn. **Gỡ** chỉ bỏ tham chiếu trong Project. Muốn dùng SRT từ V3, chọn tệp trực tiếp và giữ nguyên nguồn trên đĩa.
- Khi nâng cấp, ứng dụng sao lưu cạnh file gốc theo phiên bản cũ, ví dụ `project.v3-<UUID>.backup`. Project v1–v3 nâng lên v4. Catalog vẫn dùng v2. Bản ứng dụng cũ không mở được database mới hơn. Bản sao chỉ chứa dữ liệu SQLite.

Chạy `cargo test -p cueflow-storage` để kiểm tra trên dữ liệu tạm. Để thử nguồn thật, đặt biến môi trường `CUEFLOW_SAMPLE_FILES` thành danh sách ít nhất hai đường dẫn tệp cách nhau bằng dấu chấm phẩy trên Windows, rồi chạy `cargo test -p cueflow-storage local_sources -- --ignored`. Thử nghiệm chỉ đọc các nguồn và dùng Project tạm.

- [Lệnh, kiến trúc và smoke test](docs/development/V4.01-foundation.md)
- [Khảo sát OpenCut và OpenTimelineIO](docs/architecture/open-source-references.md)
