# M01.02C · Windows Preview Validation

31/12/2026 · Codex · Một vòng trên máy thật, chờ Product Owner xem xét.

**Giữ WebView2 làm đường đối chứng cho seek đơn nguồn. Chưa nghiệm thu preview dựng.** Vietsub đạt mốc khảo sát khi thả nhưng chỉ 15% đích trung gian được xác nhận trước yêu cầu kế. Ở 1× cả ba lượt phát đều đưa một khung sau out của clip đầu tới compositor. Chưa đủ dữ liệu để quy lỗi cho bề mặt WebView2 hoặc quyết định chuyển native.

## Điều kiện đo

- [Môi trường](evidence/windows/environment.txt) và [log chạy](evidence/windows/run.txt). Windows 11 26200, i7-13650HX, RTX 4050 Laptop, PowerShell 7.7.1, Rust 1.101.0, Tauri 2.13.1 debug, WebView2 159.0.4402.78, Python 3.12.13, FFmpeg/ffprobe 9.0.1. Không xác định GPU thực sự decode.
- Cửa sổ hiện trên desktop, viewport 844×545 CSS px, DPR 1,14, video cao 81vh. Hai nguồn H.264 1280×720 giải mã trong HTMLVideoElement. Đây là độ phân giải nguồn, hình được thu nhỏ trong cửa sổ. Host Tauri peak working set tại lúc lấy mẫu 35.004.416 byte, chưa gồm cây tiến trình WebView2. Heap JS sau hai chuỗi đo lần lượt 1.385.731 và 1.093.891 byte ([events](evidence/windows/events.csv)).
- VFR tự tạo 12 s danh nghĩa, 300 PTS khớp nguồn B, video stream 11,96 s. Số khung trước select, chớp trắng và xung 1 kHz tại 3200/8000/8800 ms, AAC 48 kHz. Vietsub dùng reference.mp4 của phe-tho-ol tập 01 (291,233 s). [PTS VFR](evidence/windows/vfr-pts.txt) và [PTS Vietsub](evidence/windows/vietsub-pts.txt) theo ms từ packet PTS sắp tăng, không suy từ fps.
- Mở nguồn qua HTTP Range trên 127.0.0.1, port ngẫu nhiên, đường dẫn có token tạm. Một phần tử video giữ mở suốt từng nhóm seek. Không gọi FFmpeg theo từng đích. Cache hệ điều hành và WebView có thể nóng. Không cài thêm, không tải media ra ngoài.

## Đồng hồ và giải mã

**PASS** [timing.py](evidence/windows/timing.txt) khớp 72/72 dòng kỳ vọng B (9 mốc lặp), 15/15 kiểm tra biên. Làm tròn riêng 1.000 clip lệch −470/+400 mẫu tại 44,1/48 kHz. Lấy hiệu biên tuyệt đối lệch 0 mẫu.

**BLOCKED** scripts/seek.py thiếu PyAV trong Python 3.12 hiện có. Không có số đo riêng cho decoder Windows. Giữ nguyên CSV Linux.

## Kéo playhead và seek

[CSV từng yêu cầu](evidence/windows/requests.csv) · [Callback từng khung](evidence/windows/frames.csv) · [Tổng hợp](evidence/windows/summary.csv) · [Phân tích](evidence/windows/analysis.txt).

Script phát PointerEvent vào thanh kéo trong WebView thật, không có người kéo chuột. Từng nguồn có 5 lượt làm nóng, 30 đích đều, 30 đích giả ngẫu nhiên (LCG seed 44 xuyên suốt), 10 chuỗi đổi chiều × 20 đích rồi pointerup lặp đích cuối. Khoảng yêu cầu trong chuỗi P50/P95 16,9/18,1 ms trên cả hai nguồn. Đây là độ trễ từ handler, chưa tính phần cứng chuột.

request là performance.now() trước gán currentTime. Đăng ký requestVideoFrameCallback liên tục trước seek. presented là presentationTime của khung gửi compositor, actual là mediaTime × 1000. Chọn PTS lớn nhất ≤ đích, dung sai so khớp 0,1 ms. Callback sau khi đích bị thay thế được xét với đích đang hoạt động, không suy đoán danh tính request đã tạo khung. Không dùng seeked hoặc số đo decode. Không đo photon tại màn hình.

| Nguồn   | Thao tác        | Có khung đúng / yêu cầu | P50 ms | P95 ms |
| ------- | --------------- | ----------------------- | ------ | ------ |
| VFR     | Làm nóng        | 5/5                     | 5,4    | 12,2   |
| VFR     | Đều             | 30/30                   | 4,1    | 10,9   |
| VFR     | Ngẫu nhiên      | 30/30                   | 3,95   | 12,7   |
| VFR     | Đang kéo        | 174/200                 | 5,15   | 14     |
| VFR     | Thả trùng khung | 2/10 callback mới       | 19,7   | 19,8   |
| Vietsub | Làm nóng        | 5/5                     | 50,4   | 54,1   |
| Vietsub | Đều             | 30/30                   | 34,8   | 68,2   |
| Vietsub | Ngẫu nhiên      | 30/30                   | 38     | 72,2   |
| Vietsub | Đang kéo        | 30/200                  | 6,85   | 14,3   |
| Vietsub | Thả khác khung  | 10/10                   | 55,6   | 83,5   |

- P50 trung vị, P95 hạng ceil(0,95n), chỉ tính khung đúng có callback mới. 26 và 170 yêu cầu kéo bị thay thế, không dùng các P95 khi kéo để suy ra độ mượt. Không thấy khung sai sau kết quả đúng trong cửa sổ quan sát thêm 100 ms sau khi thả. Không có đích khác khung bị timeout hoặc sai khi chờ ổn định.
- **PASS khảo sát** Vietsub P95 ≤150 ms, 0 lần ghi đè cũ. **BLOCKED** P95 cho thả khác khung VFR vì cả 10 lần đã ở đúng khung. 8/10 lần chờ hết 750 ms không có callback mới. Hai phép thử same riêng cũng hết 750 ms (mỗi nguồn một lần). Tổng 10 lần cùng khung không callback, không gán trễ bằng 0. 2 lần VFR có callback mới không đại diện 10 lần.
- **PASS** thả tại timeline 3999/4000/4001 ms ánh xạ đến nguồn 4012/7973/7974 ms. PTS thực lần lượt 4000/7940/7940 ms, trễ 1,1/16,9/11,1 ms. Clip sau sở hữu điểm nối, khung 7940 phủ 7973.
- **PASS kiểm tra chặn callback** [lifecycle](evidence/windows/lifecycle.csv). Khi seeking=true, pause và đổi tài liệu mỗi ca có một callback đăng ký cũ chạy muộn (PTS 9300 và 0), generation loại cả hai. Đóng bằng tháo src và phần tử khi seek, không thấy callback trong 500 ms. Đây là kiểm tra handler, không chứng minh bộ giải mã hoặc compositor hủy mọi công việc. Chưa đo đóng cả tiến trình giữa seek.

## Phát qua hai đoạn tham chiếu

[27 mốc](evidence/windows/markers.csv) · [9 lần qua biên](evidence/windows/joins.csv). Chạy từ timeline gốc 2600 tới 5400 ms qua [13,4013) và [7973,11973), 3 lần mỗi tốc độ. Một video chuyển currentTime theo requestAnimationFrame khi đồng hồ vượt biên, cộng phần thời gian vượt biên vào đích. Không render trước, không có bộ ghép hay prebuffer clip kế. Mốc 0 suy từ performance.now() ngay trước play và vị trí bắt đầu chia tốc độ, nên số đo bao gồm trễ khởi động. Dùng playbackRate mặc định của trình duyệt về cao độ.

Hình lấy presentationTime đầu tiên trong cửa sổ xung theo PTS. Âm lấy mẫu vượt 0,05 ở AudioWorklet sau MediaElementAudioSourceNode, quy đổi sang performance.now qua chênh lệch với AudioContext.currentTime lúc nhận tin. Đồng hồ có sai số lịch xử lý. Output worklet im lặng. Cue lấy lần cập nhật DOM trong requestAnimationFrame đọc join-*.srt của B. **NOT TESTED** thời điểm loa phát, pixel cue thực sự sáng và đồng bộ cảm nhận của người dùng.

| Tốc độ | Hình − SRT ms | Âm − SRT ms | Âm − hình ms  | DOM cue − SRT ms | Khoảng chuyển trái → phải ms |
| ------ | ------------- | ----------- | ------------- | ---------------- | ---------------------------- |
| 1×     | −13,1…14,7    | −8,46…16,52 | 0,44…8,74     | 0,7…6,8          | 13,3…24,6                    |
| 0,8×   | 17,7…40,2     | −6,61…29,72 | −30,43…−10,48 | 0,1…5,6          | 17…86,4                      |
| 1,25×  | 8,8…31,2      | 14,58…36,65 | −12,52…7,32   | 1,7…6,2          | 16,7…57                      |

**PASS** thu đủ 27 bộ tín hiệu và cue. **FAIL** tuân thủ out ở 1×. Cả 3 lượt có PTS 4020 ms của clip trái vượt out 4013 ms. Không quan sát vượt out ở 6 lượt còn lại. Tất cả có PTS đầu bên phải 7940 ms. getVideoPlaybackQuality báo 0 dropped trong 9 lượt, nhưng callback đầu xung M1 lượt 1,25× thứ hai đã ở 3220 thay vì 3200 ms. Không thể đồng nhất số callback thiếu với số frame bị decoder bỏ. Khoảng chuyển tính từ hai callback sát biên, khác lastLeftToPulse (tới xung thứ hai). Chưa có ngưỡng PO cho sai lệch cue hoặc A/V.

## Đề xuất

Giữ đích mới nhất, kiểm tra PTS đã trình bày trước khi chờ callback cùng khung, vô hiệu hóa callback cũ khi đổi phiên. Trước khi chọn native cần so sánh cùng bộ đích Vietsub với đường giải mã có chuẩn bị clip kế, kiểm soát out trước khi trình bày, ghi riêng thời gian decode và compositor. Ưu tiên tỷ lệ đích đúng trong lúc kéo và số khung ngoài khoảng bên cạnh P95 khi thả. Chưa chạy vòng tối ưu.

## Tái hiện

PowerShell 7 từ repo, đặt CF_VIDEO trỏ đến reference.mp4 cục bộ. Lệnh ghi lại bằng chứng Windows, cần giữ bản gốc nếu muốn so sánh. Không chạy Python với -O.

```powershell
Set-Location docs/milestones/M01/M01.02C
uv run --offline --python 3.12 python scripts/timing.py
./scripts/windows/build.ps1
uv run --offline --python 3.12 python scripts/windows/run.py "$env:CF_VIDEO" | Tee-Object evidence/windows/run.txt
uv run --offline --python 3.12 python scripts/windows/summary.py
```

[Script và cấu hình](scripts/windows/) dùng Cargo offline và icon có sẵn, build độc lập trong target/m0102c và dùng chung target trên E đã được Git bỏ qua. Profile và nguồn sinh tạm được dọn khi thoát.

[FAIL pnpm verify](evidence/windows/verify.txt) sau TypeScript, cargo check và ESLint. Prettier báo ba file đầu vào có sẵn gồm M01.02A/README.md, M01.02C/REPORT-M01.02C.md và docs/product/PRODUCT.md. Không sửa chúng. [Kiểm tra riêng](evidence/windows/checks.txt).
