# CueFlow V4.5 · Video Editor

[Mở index.html](index.html) bằng Chrome hoặc Edge trên Windows. Từ gốc repo có thể dùng PowerShell 7.

```powershell
Start-Process .\docs\design\CueFlow-V4.5\index.html
```

Đây là bản thử riêng cho Video Editor. Bố cục và ảnh mẫu kế thừa [V4.4](../CueFlow-V4.4/README.md). Cần giữ hai thư mục cạnh nhau để tải scenes.jpg và Be Vietnam Pro ([SIL OFL](../CueFlow-V4.4/OFL.txt)). Không cần cài dependency hay chạy server. Bố cục lưu trong localStorage riêng nếu trình duyệt cho phép. Tải lại trang sẽ khôi phục bản dựng mẫu và bỏ chỉnh sửa trong phiên.

## Thử trong vài phút

1. Kéo hai đường phân cách bên preview, kéo thanh ngang trên timeline và mép dưới tên track Lời gốc. Nhấp đúp để đặt lại từng kích thước, hoặc dùng nút bố cục cạnh Xuất SRT. F thu gọn hai panel.
2. Tìm “Ninh Bình”, đổi dạng lưới hoặc danh sách. Nhấn thumbnail để nối vào cuối track. Kéo thả vào khoảng trống cùng loại. Thử nhập tệp cục bộ bằng nút Nhập. Audio có thể thả vào Lời gốc hoặc Nhạc nền.
3. Kéo trên thước thời gian, dùng Space và mũi tên trái/phải. Chọn clip, kéo cạnh để trim hoặc thân để di chuyển. S tách ở playhead, Delete xóa giữ khoảng trống, Ctrl+Z/Y hoàn tác và làm lại. M thêm hoặc bỏ dấu. Nút nam châm bật hoặc tắt hút điểm.
4. Chọn clip Ninh Bình, đặt đầu phát ở giây 10 và nhấn hình thoi cạnh Tỷ lệ. Tua đến giây 15 rồi tăng tỷ lệ lên 130%. Phát lại để xem nội suy. Nút đặt lại của thuộc tính cũng xóa các keyframe của chính thuộc tính đó.
5. Ở giây 11, chuyển Thành phẩm → Hình gốc → Đối chiếu OCR. Thử tắt hình, khóa track, mute và Solo. Chọn một cue Visual để sửa nội dung minh họa. Xuất SRT tải một tệp Visual.demo.srt theo mốc bản dựng.
6. Nhấn ? để xem phím tắt. Dùng nút bố cục để khôi phục giao diện. Tệp nguồn không bị ghi.

## Giới hạn

- Dùng ảnh tĩnh, chữ gốc và waveform minh họa. Mẫu không có âm thanh. Các tệp cục bộ dùng bộ giải mã của trình duyệt, không tạo thumbnail liên tiếp hay waveform thực trên timeline. Tiếng gốc lấy từ video, Lời gốc và Nhạc nền lấy từ hai track audio.
- Hình sạch chỉ ẩn lớp chữ minh họa. Không xóa chữ cháy trong tệp nhập, không chạy OCR/ASR. Preview theo 30 fps minh họa, chưa xác minh độ chính xác VFR, đồng bộ hoặc hiệu năng.
- Một bản dựng, bốn track cố định. Sửa cue trực tiếp ở đây để thử giao diện, không làm thay đổi quy tắc duyệt của Subtitle Studio. Chưa có ghi Project, render video, xử lý Voice, liên kết đa Studio hoặc worker. Các lựa chọn UI trong bản thử cần PO xem xét riêng.

## Căn cứ thiết kế

Đối chiếu [ảnh TDO-CUT](https://github.com/LoiHoRyan/TDO-CUT/blob/dea4f595b6509c7bc69e5cf6b996da38db28bc44/docs/assets/tdocut-studio-preview.png), src/App.tsx, MultiTrackTimeline.tsx và VideoPreviewCanvas.tsx ở cùng commit. Học cách tổ chức panel co giãn, thao tác keyframe, trạng thái thumbnail, độ cao track và zoom. Giữ màu ngọc, icon và ngôn ngữ giao diện CueFlow. Không nhập mã hoặc tài sản TDO-CUT.

V4.5 dùng thanh công cụ ngắn, tách nguồn xem khỏi nguồn nghe theo [E5](../../architecture/video-editor.md). Khi thử, ưu tiên đánh giá khả năng đọc tên clip, nhận biết track bị khóa, phân biệt zoom với tốc độ xem và tìm lại nguồn đối chiếu mà không đổi mốc phát.
