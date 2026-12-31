# M01.02B · Windows Technical Validation

31/12/2026 · Codex · Chờ Product Owner xem xét. Chưa chọn engine.

## Môi trường và hồ sơ M01.02A

Windows 11 Home 26200, PowerShell 7.7.1, i7-13650HX, RAM khả dụng cho OS 16.478.072 KiB, RTX 4050 Laptop 6.141 MiB, driver 610.88, uv 0.13.14, CPython 3.12.13. [Phiên bản và module](evidence/windows.txt). Máy có FFmpeg 9.0.1 trên PATH. Để tránh trộn các bản FFmpeg, trong tiến trình đo ưu tiên thư mục Shotcut có sẵn chứa FFmpeg/ffprobe n8.1.2-34-g9b6c8969e0 và melt 7.41.0 (timewarp, avformat). Scratch trên E, chỉ đọc nguồn D. Không cài thêm.

Hai PRODUCT.md trùng từng byte (SHA-256 `59D1F3C9C76029331A3ED6DEC95DA1F36DD84C823A014AF893348DB4F023B426`). Đã bỏ bản trong A. Hai log có trên đĩa ngay cạnh test.py, bị quy tắc `*.log` dòng 7 loại khỏi Git, không thấy trong lịch sử local. Đã sao lưu nguyên byte thành [A-cli](evidence/A-cli.txt) và [A-final](evidence/A-final.txt). Script A không tự tạo hai log. CLI Linux chỉ phát hiện xung đầu tiên, XML Linux đủ ba xung nhưng có cảnh báo timestamp và lỗi encode frame 160 ở 1,25×. Giữ nguyên test.py, README và evidence A.

## Kết quả đo

PASS/FAIL cho độ chính xác dùng phép so khớp tuyệt đối như A, xét từng mốc hình và âm với SRT làm tròn. Đây là phép chẩn đoán, chưa có ngưỡng nghiệm thu sản phẩm. BLOCKED khi thiếu đầu vào bắt buộc. NOT TESTED khi chưa đo.

| Bài thử                                                 | Kết quả                                                                                                                                                        | Bằng chứng                                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Chạy nguyên bản A (CFR 25, MKV, FFV1 + PCM 48 kHz)      | PASS 18/18, mỗi engine 3/3 ở từng tốc độ 0,8×, 1×, 1,25×. PTS và độ dài đạt assert 1,1 ms                                                                      | [CSV](evidence/baseline/results.csv), [stdout](evidence/base.txt), [stderr](evidence/base-stderr.txt) |
| Đổi riêng MLT từ MKV sang NUT, giữ PCM                  | PASS 9/9 MLT và 9/9 đối chứng FFmpeg MKV, cùng assert A                                                                                                        | [CSV](evidence/nut/results.csv), [lệnh và kết quả](evidence/run.txt), [stderr](evidence/stderr.txt)   |
| Lưu rồi đọc lại hai tham chiếu cùng nguồn               | PASS cho cả [44,1](evidence/clips-44100.json) và [48 kHz](evidence/clips-48000.json). Đọc lại JSON từ đĩa và kiểm tra đường dẫn trước khi xuất. Đọc lại ba SRT | [0,8×](evidence/join-0.8.srt), [1×](evidence/join-1.srt), [1,25×](evidence/join-1.25.srt)             |
| VFR, cạnh âm thô                                        | FAIL ở 6/24 ca khi yêu cầu đúng ba cạnh. Có nhiều cạnh trong cùng một xung                                                                                     | [Lần đầu](evidence/initial-edges.txt), các dòng raw trong run.txt                                     |
| VFR, nhận diện ba cụm sau gom cạnh                      | PASS 24/24 cho số lượng. FAIL 24/24 cho điều kiện tất cả mốc khớp tuyệt đối                                                                                    | [72 mốc](evidence/matrix.csv)                                                                         |
| Cao độ                                                  | PASS trên tín hiệu thử. Khi bật giữ cao độ, 36/36 cửa sổ đo 1.000 Hz. Khi tắt đo 800, 1.000, 1.250 Hz tương ứng                                                | Cột hz, keep=1 dùng atempo hoặc warp_pitch                                                            |
| Preview timeline, tua ngẫu nhiên và phát xuyên điểm nối | NOT TESTED. Chưa có trình preview dùng bản dựng này. Tua CLI bên dưới chỉ đo giải mã                                                                           | Chưa đo trình hiện SRT hoặc chất lượng nghe                                                           |

Trên Windows cả hai container MLT đều cảnh báo tùy chọn FFV1 dc đã lỗi thời. Không tái hiện cảnh báo thiếu timestamp hay lỗi encode PCM. Khác phiên bản MLT và nền tảng với A nên chưa xác định nguyên nhân hoặc kết luận NUT khắc phục lỗi. Không chạy lại biến thể CLI cũ vì test.py chỉ chứa XML.

### VFR và cắt lệch biên

[PTS nguồn theo ms](evidence/source-pts.txt) có khoảng cách 20 và 60 ms xen kẽ. Đọc pts × time_base bằng Fraction. Hình sáng tại 3200, 8000, 8800 ms. Tạo tone 1 kHz dài 200 ms cùng mốc ở từng sample rate. Hai khoảng [13,4013) và [7973,11973) ms. Mốc đích bằng (tổng thời lượng trước clip + PTS nguồn − in) / tốc độ. Làm tròn gần nhất, hòa chọn số chẵn cho SRT ms và chỉ số frame MLT sau chia tốc độ (profile 25 fps, out bao hàm nên trừ 1). FFmpeg trim theo thời gian và giữ PTS biến thiên với tick 1 ms.

Đo hình từ PTS frame giải mã có mức xám vượt 128. Âm giải mã mono 48 kHz, cạnh đầu block 1 ms có đỉnh tuyệt đối trên 3000. Gom cạnh cách nhau ≤300 ms vì xung dài tối đa 250 ms và khoảng giữa hai mốc tối thiểu 640 ms. Dùng cạnh đầu cụm, đếm lần vượt zero hướng lên từ +25 đến +125 ms (bước 10 Hz). Lần đầu xuất rawvideo để phân tích có cảnh báo DTS trùng. Đặt time base rawvideo 1/1000 rồi đo lại. Không dùng fps danh nghĩa để suy ra PTS.

Bảng ghi min…max ms gộp hai sample rate, mỗi hàng gồm 6 mốc. ΔV, ΔA so với SRT. A−V dương là âm trễ. Từng hàng đều FAIL về khớp tuyệt đối tại cả hai sample rate.

| Engine | Giữ cao độ | ×    | ΔV      | ΔA      | A−V     |
| ------ | ---------- | ---- | ------- | ------- | ------- |
| FFmpeg | Không      | 0,8  | 0…34    | −1…33   | −1      |
| FFmpeg | Không      | 1    | 0…27    | 0…27    | 0       |
| FFmpeg | Không      | 1,25 | 0…21    | −1…21   | −1…0    |
| FFmpeg | Có         | 0,8  | 0…34    | −31…17  | −31…−17 |
| FFmpeg | Có         | 1    | 0…27    | −24…9   | −24…−18 |
| FFmpeg | Có         | 1,25 | 0…21    | −19…6   | −19…−14 |
| MLT    | Không      | 0,8  | −34…−24 | 6…16    | 40      |
| MLT    | Không      | 1    | −27     | 13      | 40      |
| MLT    | Không      | 1,25 | −30…−22 | 10…18   | 40      |
| MLT    | Có         | 0,8  | −34…−24 | 126…147 | 160…171 |
| MLT    | Có         | 1    | −27     | 95…105  | 122…132 |
| MLT    | Có         | 1,25 | −30…−22 | 88…103  | 118…125 |

PTS hình tăng nghiêm ngặt, sai số PTS âm so với số mẫu cộng dồn tối đa 0,5 ms. Đồng hồ đều vẫn có thể đi kèm lệch nội dung. Ví dụ tại 1× mốc thứ hai dự kiến 4027 ms, FFmpeg không giữ cao độ cho hình và tiếng cùng ở 4054 ms. MLT cho hình 4000 và tiếng 4040 ms. Đầu ra FFmpeg VFR và MLT CFR khác cách lượng tử hóa, số đo chỉ đại diện cấu hình đã thử.

### Nguồn thực, FFmpeg 1×

[CSV](evidence/real.csv) · [metadata và đối chiếu](evidence/real.txt) · [stderr trống](evidence/real-stderr.txt). Mỗi nguồn ghép ba cửa sổ 2 giây. Đối chiếu toàn chuỗi 60 frame xám 64×36 và 88.200 mẫu PCM mono mỗi đoạn với lần giải mã riêng từ cùng điểm tua. Lấy PTS frame đầu và vị trí chuỗi mẫu duy nhất trong đầu ra. Đo phần lệch phát sinh khi ghép, chưa xác minh đồng bộ môi miệng của bản gốc. Tua ngẫu nhiên cố định seed 42, một lần mỗi vị trí, gồm chi phí mở FFmpeg đến khi nhận xong frame và tiến trình thoát.

| Nguồn và vị trí đầu/giữa/cuối (s)                                                      | Tua (ms)                | ΔV (ms)   | ΔA (ms)             | Đánh giá                                                                             |
| -------------------------------------------------------------------------------------- | ----------------------- | --------- | ------------------- | ------------------------------------------------------------------------------------ |
| [Vietsub](evidence/vietsub.json) 720p, 291,233 s + WAV lời gốc 44,1 kHz, 2 / 145 / 287 | 81,38 / 68,11 / 86,61   | 0 / 0 / 0 | 0 / 0,3401 / 0,6803 | PASS hình và nội dung. FAIL âm đúng tuyệt đối ở giữa và cuối, thêm 15 rồi 30 mẫu     |
| [Dài](evidence/long.json) 1080p, 6050,133 s, AAC nhúng, 2 / 3025 / 6046                | 156,67 / 99,00 / 128,73 | 0 / 0 / 0 | 0 / 0 / 0           | PASS ở ba đoạn. BLOCKED đối chiếu lời gốc riêng vì chưa xác định được stem tương ứng |

| Nguồn   | Xuất (s) | Peak working set FFmpeg (byte) | MKV tạm (byte) | VRAM NVIDIA trước / max (MiB) |
| ------- | -------- | ------------------------------ | -------------- | ----------------------------- |
| Vietsub | 0,722    | 164794368                      | 47360209       | 0 / 0 (10 mẫu)                |
| Dài     | 1,133    | 371007488                      | 43133392       | 0 / 0 (16 mẫu)                |

Đo working set bằng GetProcessMemoryInfo. nvidia-smi đo toàn GPU rời, không bao gồm iGPU và có thể bỏ lỡ đỉnh giữa các mẫu. Thời gian xuất gồm polling. Dung lượng chỉ tính MKV thử nghiệm trước khi xóa. NOT TESTED xuất liên tục toàn nguồn dài, MLT trên media thật và tốc độ khác 1× với nguồn thật. Không suy ra độ trôi khi phát liên tục.

## Đề xuất cho Product Owner

Giữ FFmpeg làm đối chứng xuất. Với VFR, ưu tiên kiểm tra cách chốt độ dài từng đoạn trước concat và bỏ qua bộ đổi tempo khi 1×. Với MLT, cần cô lập lượng tử hóa profile và độ trễ warp_pitch trước khi cân nhắc preview. Chưa đủ cơ sở bù trễ cố định, chọn engine sản phẩm hoặc chốt ngưỡng. Cần PO xác định sai số cho phép của từng mốc và A/V riêng. Chưa biết nguyên nhân gốc của cảnh báo Linux, độ trễ giữ cao độ và 15 mẫu thêm mỗi lần nối Vietsub.

## Tái hiện bằng PowerShell 7

Từ gốc repo, dùng phiên PowerShell riêng. Chỉ chạy với nguồn cục bộ đã xác nhận. Ba biến môi trường CF_VIDEO, CF_VOICE, CF_LONG trỏ lần lượt đến reference.mp4 và audio-voice.wav của phe-tho-ol tập 01 và bản ghép Thất Đại Tội (1-22). Đường dẫn tuyệt đối media cá nhân không ghi vào manifest. Các lệnh dưới ghi lại bằng chứng B, nên giữ bản đo đầu nếu muốn so sánh.

```powershell
Set-Location docs/milestones/M01/M01.02B
$env:PATH = "C:\Program Files\Shotcut;$env:PATH"
$env:TEMP = $env:TMP = "$PWD"
uv run --offline --python 3.12 python ../M01.02A/test.py 1> evidence/base.txt 2> evidence/base-stderr.txt
if ($LASTEXITCODE) { throw "Baseline failed" }
Copy-Item output/* evidence/baseline/
uv run --offline --python 3.12 python scripts/validate.py 1> evidence/run.txt 2> evidence/stderr.txt
if ($LASTEXITCODE) { throw "Matrix failed" }
uv run --offline --python 3.12 python scripts/real.py "$env:CF_VIDEO" "$env:CF_VOICE" "$env:CF_LONG" 1> evidence/real.txt 2> evidence/real-stderr.txt
```

[validate.py](scripts/validate.py) chạy biến thể NUT bằng ánh xạ đuôi tệp MLT khi gọi test A trong bộ nhớ, tạo lại fixture rồi đo VFR. [real.py](scripts/real.py) đo hai nguồn trên Windows x64. Soát stderr, số hàng CSV (18, 18, 72, 6), cột chênh lệch và dòng FAIL trong run.txt sau khi chạy. Tệp media tạm tự dọn khi thoát.

## Kiểm tra repository

[FAIL pnpm verify](evidence/verify.txt) tại Prettier vì README.md của M01.02A và docs/product/PRODUCT.md có định dạng chưa khớp. Giữ nguyên hai tài liệu này. Xem [kiểm tra riêng](evidence/checks.txt) cho phạm vi B, rustfmt và test workspace.
