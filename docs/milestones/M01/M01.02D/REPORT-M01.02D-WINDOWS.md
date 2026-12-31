# M01.02D · OCR, ASR và TTS trên Windows

31/12/2026 · Codex · Một vòng đo độc lập. Chờ PO xem xét.

## Điều kiện và kiểm kê

[Thông số máy và nguồn](evidence/windows/environment.txt) · [Dấu vân tay công cụ, trọng số và revision cache](evidence/windows/artifacts.txt). Windows 11 build 26200, PowerShell 7.7.1, i7-13650HX, RTX 4050 Laptop 6 GB, driver 610.88, uv 0.13.14, CPython 3.12.13, FFmpeg 9.0.1. Đã kiểm tra PATH, thư mục cài đặt Subtitle Edit 5.4.0+57273b2, thư mục SpeechToText, OCR, Qwen3ASR, CrispASR, cache PaddleX, Hugging Face và môi trường dự án. Không quét toàn ổ. Không tải model, cài gói, dùng API trả phí hoặc gửi media ra ngoài.

| Thành phần                            | Tình trạng cục bộ và quyền                                                                                                                                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PaddleOCR                             | CLI 3.8.0.dev13+gbfc60dafc.d20260821 trong thư mục Subtitle Edit, PP-OCRv6_medium_det và rec khai báo zh và Apache-2.0 trong cả hai model card. Dùng trực tiếp tên và thư mục model, tắt kiểm tra nguồn tải. Chưa kiểm toán toàn bộ binary đóng gói.                   |
| RapidOCR, whisper.cpp, faster-whisper | Không tìm thấy bộ chạy và model tương ứng sẵn dùng. Các thư mục Cpp/CTranslate2 trong SpeechToText không có file. Có whisper.dll của CrispASR và YAML, không thấy trọng số Whisper đa ngôn ngữ đi kèm. Không lấy benchmark Linux thay cho Windows.                     |
| ASR khác                              | Có Qwen3-ASR 0.6B đa ngôn ngữ Q8_0 và forced aligner 0.6B Q4_K_M dạng GGUF, CLI không có FileVersion nên ghi SHA-256. Có cache Paraformer-zh, FSMN VAD, CT-Punc, chưa thử. Chưa xác minh giấy phép bản GGUF, runtime và aligner cụ thể.                                |
| TTS                                   | V3 có venv Python 3.11.15, vieneu 3.9.2, onnxruntime 1.32.0, numpy 2.4.6, soundfile 0.14.0, huggingface_hub 0.36.2, torch 2.9.1+cu128. Metadata gói vieneu ghi Apache-2.0. Chưa xác minh riêng quyền thương mại của trọng số Turbo v3, MOSS tokenizer và giọng preset. |

### Dữ liệu và cách chấm

Một nguồn Vietsub H.264 1280×720 PTS đầu 0, WAV giọng tách PCM float stereo 44,1 kHz, gốc mẫu 0. Lấy [0,90000) ms ở 1×, không dùng tiếng trộn. [Hai track chuẩn](evidence/windows/references.csv) từ hai SRT validated, PO xác nhận độc lập cho 90 giây đầu. Nhập và kiểm tra cấu trúc 116 OCR và 60 ASR, giữ 34 và 16 cue có đầu thuộc đoạn thử. Không lấy lời nhận dạng thay chuẩn hình hoặc ngược lại.

- Bỏ O34 [88867,90467) và A16 [87200,92400) khi tính điểm vì nguồn cắt giữa câu. Mỗi track chỉ tính cue có đầu trước trung điểm khoảng trống chuẩn ngay trước câu bị cắt (88783 ms OCR, 86840 ms ASR, lấy phần nguyên để tránh nhận nhầm cue kế đến sớm 1 ms), gồm 33 OCR và 15 ASR. Thuộc tính sở hữu theo đầu có thể tính cả phần cuối của đoạn dự đoán bắc qua mốc. Dùng khoảng nửa mở theo M01.02C.
- Chuẩn hóa Unicode NFKC, casefold, giữ chữ, dấu tổ hợp và số. Bỏ khoảng trắng, dấu câu và ký hiệu. Không chuyển giản/phồn, không sửa tên, không thay câu lặp bằng một câu.
- Nối cue theo thành phần liên thông của đồ thị giao thời gian giữa chuẩn và kết quả **trong cùng track**. Trong mỗi nhóm, ghép chữ theo thứ tự từng phía rồi tính Levenshtein. CER = tổng số phép sửa, kể cả nhóm một phía, chia tổng ký tự chuẩn. Cột global_edits kiểm tra thêm khi bỏ ràng buộc thời gian. Missing/extra là số cue hoàn toàn không giao, chưa phản ánh mọi mất chữ. Split/merge là số đỉnh giao nhiều đối tác, có thể do lệch biên. Sai số đầu và cuối là trung bình trị tuyệt đối trên cặp 1–1 hai chiều, gồm cả cặp khác chữ. Không ép ghép khi thiếu đối ứng.
- Tài liệu kiểm định cũ lưu ý mốc tiếng ước lượng, một số nhãn và chữ nhiễu. Đây là mức khớp bản PO chỉ định, không suy rộng cho phim khác. Không lưu chuỗi thật trong CSV.

## Kết quả và đề xuất cho PO

**Ưu tiên thử tích hợp có kiểm soát** PaddleOCR 960 để tạo quan sát theo PTS, Qwen3-ASR để tạo bản nháp có kiểm tra im lặng và VieNeu Turbo v3 qua adapter riêng. Giữ SRT nhập tay cho cả hai track. Chưa chọn engine mặc định, chưa phê duyệt phân phối.

| Hạng mục                    | Trạng thái                                                | Kết quả                                                                                                                                                     |
| --------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đọc hai SRT và tính quan hệ | PASS                                                      | Mỗi track giữ ID riêng. 3 cue thiếu đối ứng trong 90 s                                                                                                      |
| OCR cấu hình oneDNN ban đầu | FAIL                                                      | [Lỗi chuyển thuộc tính](evidence/windows/ocr-error.txt), exit 1 trước khi có kết quả. Giữ [tài nguyên](evidence/windows/ocr960-default-error-resources.csv) |
| PaddleOCR tắt MKL-DNN       | PASS chạy, FAIL bao phủ toàn bộ cue                       | 180/180 JSON hợp lệ mỗi cấu hình. Cả hai bỏ qua O20 khi lấy mẫu                                                                                             |
| Whisper zh                  | BLOCKED                                                   | Không tìm thấy cặp CLI/model đa ngôn ngữ. Đối chiếu hai backend Whisper tương đương NOT TESTED                                                              |
| Qwen3 + aligner bổ sung     | PASS nhận dạng, FAIL hợp lệ thời gian và im lặng          | 25 cue, hai cue độ dài 0. Có chữ khi đầu vào PCM bằng 0                                                                                                     |
| VieNeu                      | PASS sinh và giải mã 5/5, FAIL khớp ngân sách 1/5         | Câu 3 vượt 1120 ms                                                                                                                                          |
| Phục hồi                    | PASS mô hình SQLite và tiến trình thử VieNeu tại biên cue | 2 cue trước khi đóng, 3 cue mới sau mở lại. Dừng cưỡng bức giữa một câu và worker V3 nguyên bản NOT TESTED                                                  |
| Ngoài số đo                 | NOT TESTED                                                | Chất giọng, mức công sửa, VAD độc lập, tốc độ chạy đồng thời với preview, benchmark GPU riêng và khả năng phân phối                                         |

### OCR trên video thật

[180 PTS](evidence/windows/frames.csv) từ showinfo (time base 1/16000). Chọn khung đầu và khung tiếp theo cách ít nhất 0,4999 s. Cặp cấu hình đọc **cùng các PNG**. ROI x=0, y=432, 1280×288 (60–100% chiều cao), lấy hộp tâm y ≥144 trong ROI, tương ứng 80–100% chiều cao video. Ghép trái sang phải. CPU 4 luồng, không xoay, không chỉnh tài liệu, tắt MKL-DNN cho cả hai để vượt lỗi oneDNN. Chỉ đổi text_det_limit_side_len 960/1280, limit_type=max. Không áp tham số RapidOCR 128. Không lọc bằng confidence, ngưỡng nhận dạng mặc định 0.

Mỗi quan sát giữ đến PTS kế tiếp, cuối cùng đến 90000 ms. Chỉ gộp hai chuỗi chuẩn hóa giống hệt, liền nhau, không bắc cầu ảnh rỗng. Đây là phép thử đường tạo cue đơn giản. Chấm bổ sung ảnh gần giữa mỗi cue chuẩn nhất, khi hòa lấy ảnh sớm hơn. Phép này dùng sẵn biên chuẩn, chỉ để cô lập lỗi nhận dạng khỏi lỗi ghép, không thay cho CER toàn luồng.

| Thước đo                                                      |                960 |               1280 |
| ------------------------------------------------------------- | -----------------: | -----------------: |
| Ảnh không có hộp trong toàn ROI / không có hộp trong dải chọn |            38 / 48 |            33 / 44 |
| Ảnh có chữ trong dải                                          |                132 |                136 |
| Cue hoàn chỉnh có ảnh mẫu                                     |              32/33 |              32/33 |
| Khớp nguyên câu ở ảnh gần giữa                                |              30/32 |              29/32 |
| CER ảnh gần giữa, có tính ảnh không phát hiện                 |     11/319 = 3,45% |     13/319 = 4,08% |
| Cue dự đoán / chuẩn                                           |            42 / 33 |            45 / 33 |
| CER toàn luồng                                                |   210/320 = 65,63% |   172/320 = 53,75% |
| Không giao chuẩn: sót / thừa                                  |              0 / 2 |              0 / 4 |
| Nghi tách / gộp                                               |            13 / 13 |            15 / 13 |
| Cặp 1–1, MAE đầu / cuối ms                                    | 9, 270,33 / 203,67 | 7, 290,43 / 204,71 |

[Điểm tổng](evidence/windows/quality.csv) · [Quan sát 960](evidence/windows/ocr960-observations.csv) · [Quan sát 1280](evidence/windows/ocr1280-observations.csv) · [Độ phủ 960](evidence/windows/ocr960-coverage.csv) · [Độ phủ 1280](evidence/windows/ocr1280-coverage.csv) · [Kiểm tra biên 960](evidence/windows/ocr960-review.csv) · [Kiểm tra biên 1280](evidence/windows/ocr1280-review.csv).

**Mốc cần rà tại máy**

- 10–13,5 s, O3. 1280 đọc sai hai ký tự tại ảnh giữa dù có ảnh khác khớp. Có ba đoạn thừa liên tiếp sau mốc 12 s.
- 17–22,767 s, nền sáng và chữ không có cue thoại tương ứng. ROI đạt mức xám trung bình 247/255 ở 17 s. O4 sai 10 phép sửa tại ảnh giữa ở cả hai cấu hình. Một cue chuẩn giao 8 đoạn ở 960 và 6 đoạn ở 1280. Biến động chữ nhận được làm lặp cả dòng và tăng CER mạnh. Chưa tách tác động nền khỏi bố cục nhiều vùng.
- 24,450–29,850 s, A4/A5 có lời nhưng thiếu đối ứng OCR. 30,5–35,38 s, O5–O7 giao A6, cần rà riêng tên, nhãn và câu thay nhanh. Chưa chấm chính xác tên riêng thành lớp riêng.
- 60,700–60,900 s, O20 dài 200 ms không có mẫu. Khoảng dự đoán lân cận phủ qua nên cột missing bằng 0 vẫn có thể bỏ câu. 86,4–86,967 s, O32 có một mẫu, 960 không phát hiện hộp trong dải, 1280 phát hiện nhưng đọc khác chuẩn. Hai cue này từng được ghi chú là nghi nhiễu, vẫn giữ khi chấm theo xác nhận của PO.

Ưu tiên sửa khâu gom nhóm trước khi tăng kích thước detector. Nên so biến đổi mặt nạ chữ trên các PTS dày hơn, tách dòng khác vị trí, giữ phiếu theo thời lượng. Khi phát hiện thay đổi, dò lùi/tiến trên PTS thực đến khung chuyển. Tinh chỉnh biên không cứu được câu lọt hoàn toàn giữa hai mẫu. 960 rẻ hơn và khớp ảnh giữa nhiều hơn một câu, trong khi 1280 tốt hơn theo CER cả luồng. Chưa có cơ sở khẳng định cấu hình nào tốt hơn cho mọi nội dung.

### ASR tiếng Trung

Không dùng kết quả nhập SRT để báo Whisper chạy được. Thử bổ sung engine có sẵn trong Subtitle Edit, không tải Whisper. FFmpeg lấy riêng 90 s WAV giọng, PCM s16le 16 kHz mono. qwen3-asr-cli với -l zh, 4 luồng, beam 1, transcribe-align, không dịch, không thêm VAD ngoài. CLI không công bố thông số VAD nội bộ hoặc xác nhận backend tính toán. Có GGML CPU/Vulkan trong thư mục runtime. [Log đã lọc](evidence/windows/asr-timing.txt) cho biết Chinese ở cả bốn nhóm, 329 đơn vị căn chỉnh.

- [25 cue gốc, chỉ giữ mốc và độ dài chữ](evidence/windows/asr-raw-status.csv). Hai cue 3 và 5 tại 10000 và 24479 ms dài 0, không còn chữ sau chuẩn hóa. Không tự kéo dài, loại khỏi tính giao. Cue 25 bắt đầu 87199 ms thuộc câu bị cắt. Còn 22 đoạn hợp lệ đối chiếu 15 cue chuẩn, **13/277 = 4,69% CER**. Không có cue hoàn toàn không giao ở cả hai phía. Nghi tách 10, gộp 4. Chỉ 3 cặp 1–1, MAE đầu 0,33 ms, cuối 164 ms. Không ngoại suy độ chính xác biên từ ba cặp này. [Rà mốc](evidence/windows/asr-review.csv) · [Đoạn dự đoán](evidence/windows/asr-segments.csv).
- [Đối chứng im lặng](evidence/windows/silence.csv) với 32000 mẫu zero, 16 kHz, 2 s. Cùng CLI trả 0 nhưng xuất cue [0,2000) có chữ, [aligner báo 2 đơn vị](evidence/windows/silence-timing.txt). **FAIL**. Nên chặn PCM zero, đo VAD trên lời nhỏ trước khi chọn ngưỡng, và tách trạng thái no_speech, empty_result, schema_error, engine_error. Không suy ra im lặng chỉ vì mảng rỗng.

### Voice Engine cũ và TTS

Đã đọc tại máy, không chạy script gốc ghi vào V3, không sao chép mã vào ứng dụng.

| Nguồn                                                                                       | Có thể dùng lại về mặt kỹ thuật                                                                                                                                                                                                                                                        | Giới hạn                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1 tools/voice/index.ts, matching.ts, wordSync.ts                                           | Liên kết lời với Visual và kiểm tra mốc từ                                                                                                                                                                                                                                             | Chưa thấy provider tổng hợp ở đây                                                                                                                                                                                                                     |
| V2 packages/voice (private @cueflow/voice), index.ts, tokenize.ts, shared.ts, voice.test.ts | predict, duration, analyze, báo vượt khung, va chạm và khoảng trống, kiểm thử dấu câu và số                                                                                                                                                                                            | Ước lượng dựa trên từ và dấu. Không thấy engine, hàng đợi bền, HTTP hay bộ nhận WAV trong package. Không dùng hệ số cũ thay số mẫu thực                                                                                                               |
| V3 21f5528, scripts/vieneu.ps1, vieneu_worker.py, test_vieneu_worker.py                     | Đọc voice.srt, batch, khóa Windows, thử lại, cache FLAC theo cấu hình/giọng/chữ/ngân sách, báo tiến độ thay file tạm, kiểm tra fingerprint trước xuất. Đọc WAV tham chiếu qua soundfile, ghép theo mẫu 48 kHz rồi xuất AAC/FLAC bằng FFmpeg. Có test retry/reuse, overlap, tempo, LoRA | Worker dùng mẫu giọng và có thể co thời lượng, gắn thư mục riêng của V3. Cần tách synthesize khỏi fit/mix. Khóa và batch không tương đương hàng đợi lưu bền. src-tauri/src/media/export.rs xử lý xuất voice/reference, không chứng minh chức năng TTS |
| venv V3, vieneu/v3turbo.py, _v3_turbo_engine/onnx_runtime_lite.py, remote.py                | Dùng preset cục bộ và trọng số đã cache. Phân biệt adapter local và remote                                                                                                                                                                                                             | remote.py dùng requests.post. Hub có đường tải model, V3 cho phép --download. Không bật các đường này. Không có căn cứ coi CapCut là provider offline                                                                                                 |

**Thử trực tiếp** dùng venv sẵn có ở chế độ -B, HF_HUB_OFFLINE, TRANSFORMERS_OFFLINE, tắt telemetry, chặn connect/DNS/sendto và ghi vào thư mục engine bằng Python audit hook. Không dùng --download, không dùng mẫu giọng cá nhân. VieNeu v3turbo ONNX CPU FP32, 4 luồng, preset mặc định, temperature 0,52, top_k 14, top_p 0,90. Đây là kiểm chứng đường chạy offline ở mức thư viện với cache sẵn, không phải kiểm toán gói tin native.

[5 câu tự soạn](scripts/windows/voice_probe.py), ghi và giải mã lại PCM16, 48 kHz, kiểm tra số mẫu, tín hiệu khác zero và hữu hạn, tính cả im lặng. Không trim hoặc đổi tốc độ. [CSV từng câu](evidence/windows/tts.csv).

| ID  |    Mẫu | Đích ms | Đo ms | Vượt ms |
| --- | -----: | ------: | ----: | ------: |
| 1   |  30720 |    1200 |   640 |       0 |
| 2   |  61440 |    1600 |  1280 |       0 |
| 3   | 111360 |    1200 |  2320 |    1120 |
| 4   |  26880 |     900 |   560 |       0 |
| 5   |  53760 |    2400 |  1120 |       0 |

Đề xuất hiển thị cảnh báo theo WAV đã giải mã, cho nghe lại và chọn rút lời hoặc thay tốc độ. Không tự tăng tốc, sửa Visual, dịch mốc Voice hoặc ghi đè audio. Chưa xác minh license mã V2/V3 hay quyền sử dụng từng giọng ngoài bài thử cá nhân.

## Phục hồi và hợp đồng worker đề xuất

- **Mô hình** [recovery.py](scripts/recovery.py) và [kết quả](evidence/windows/recovery.txt) kiểm tra 1–n, n–1, hai cue không ghép, đóng/mở SQLite, retry trùng và loại revision cũ. [Kiểm tra bổ sung](evidence/windows/scoring.txt) giữ hai ID cùng chữ, cue bắc qua điểm chia do chunk chứa mốc đầu sở hữu, kiểm tra JSON hỏng và exit khác 0. Đây là kiểm tra logic.
- **Tiến trình thật trong harness** [pha 1](evidence/windows/tts1-startup.csv) chạy VieNeu, commit từng cue vào SQLite, dừng chủ động sau cue 2 và thoát. [Pha 2](evidence/windows/tts2-startup.csv) nạp lại, bỏ qua hai ID, sinh 3 cue. Kiểm tra đủ 5 ID duy nhất và mtime của hai WAV đầu không đổi. Không đo hủy giữa infer, mất điện, xung đột ghi hay pause OCR/ASR.
- Worker nên trả project/job/run ID, revision, asset/track, chunk và khoảng lõi/ngữ cảnh, time base, PTS gốc, phiên bản và hash model, backend, ngôn ngữ, ROI/VAD/preset, tiến độ và mã lỗi. OCR giữ quan sát hộp/chữ/điểm theo PTS, ASR giữ segment và biên từ nếu có. Lưu riêng raw cục bộ cùng liên kết kiểm định nhiều chiều và lý do sửa. TTS trả ID cue, đường dẫn tương đối output, số mẫu, Hz, ngân sách và phần vượt.
- Lưu checkpoint cùng kết quả hợp lệ, khóa theo revision và cấu hình, bỏ phản hồi phiên cũ, dừng cấp việc ở biên an toàn. Chỉ tái sử dụng cache khi input và cấu hình còn khớp. Không lấy kết quả nhận dạng lại ghi đè bản duyệt.

## Hiệu năng

Đo tuần tự. [Thời gian OCR](evidence/windows/ocr-times.csv) là tổng Processed item trên 180 ảnh, không tính trích PNG. Ước lượng khởi động bằng thời điểm tạo JSON đầu trừ thời điểm tạo log và thời gian item đầu (NTFS, gồm I/O). Không có số nạp model thuần. ASR báo riêng 2,307 s nhận dạng và 0,675 s căn chỉnh, 5,223 s còn lại gồm nạp, khởi động và I/O không tách được. TTS đo import tới lấy preset và thời gian infer từng câu. RTF OCR/ASR = giây xử lý / 90 s. TTS không có audio đầu vào, dùng giây infer / giây WAV sinh ra, tổng 2,58219 / 5,92 = 0,436. Các RTF này không so trực tiếp với nhau.

| Tiến trình                                             | Nạp/khởi động s | Xử lý s |  Wall s | RTF xử lý | Peak WS MiB | VRAM nền → đỉnh MiB |
| ------------------------------------------------------ | --------------- | ------: | ------: | --------: | ----------: | ------------------: |
| [OCR 960](evidence/windows/ocr960-resources.csv)       | ~2,641          | 356,758 | 360,335 |     3,964 |       822,8 |               0 → 0 |
| [OCR 1280](evidence/windows/ocr1280-resources.csv)     | ~2,457          | 662,560 | 666,891 |     7,362 |       903,2 |               0 → 0 |
| [Qwen3 + aligner](evidence/windows/qwen-resources.csv) | chưa tách       |   2,982 |   8,205 |     0,033 |      3322,2 |            0 → 3410 |
| [TTS 1](evidence/windows/tts1-resources.csv)           | 5,973           |   0,884 |   7,276 |     0,460 |      1265,6 |               0 → 0 |
| [TTS 2](evidence/windows/tts2-resources.csv)           | 2,217           |   1,698 |   4,190 |     0,425 |      1332,9 |               0 → 0 |

PeakWorkingSetSize lấy bằng GetProcessMemoryInfo. Với TTS dùng số trong startup.csv bên trong Python, còn resources.csv ghi launcher của venv. nvidia-smi lấy toàn bộ GPU NVIDIA, yêu cầu mỗi 200 ms, không đảm bảo bắt mọi đỉnh, không thể gán VRAM toàn hệ thống cho worker. Một lần mỗi cấu hình trên cùng laptop, tải nền, pin, nhiệt độ và cache không được kiểm soát. Không coi chênh lệch này là benchmark phổ quát.

## Tái hiện và kiểm tra

Dùng phiên PowerShell 7 ở gốc repo. Đặt CF_MEDIA trỏ thư mục có reference.mp4 và audio-voice.wav, CF_SRT trỏ thư mục validated của cùng nguồn có 01-ocr.srt và 01-asr.srt. Chọn đúng tập 01 như M01.02B. Dùng thư mục mới ngoài repo trên E để không ghi đè bằng chứng. Giữ đường dẫn nguồn tuyệt đối, không dùng Python -O. Phụ thuộc cục bộ ở đúng vị trí như mục kiểm kê.

```powershell
$env:CF_VOICE = (Resolve-Path ../cueflow-v3/.local/vieneu).Path
$env:CF_TEMP = (New-Item -ItemType Directory -Path (Join-Path E:/Dev/Temp ([guid]::NewGuid().ToString()))).FullName
$env:TEMP = $env:TMP = $env:CF_TEMP
$env:CF_RESULTS = Join-Path $env:CF_TEMP "metrics"
Set-Location docs/milestones/M01/M01.02D
uv run --offline --python 3.12 python -B scripts/recovery.py
uv run --offline --python 3.12 python -B scripts/windows/capture.py prepare ocr960 ocr1280 qwen silence
uv run --offline --python 3.12 python -B scripts/windows/voice_probe.py
uv run --offline --python 3.12 python -B scripts/windows/score.py speech.srt
```

[Đo tài nguyên](scripts/windows/measure.py) · [Lấy mẫu và gọi CLI](scripts/windows/capture.py) · [Chấm kết quả](scripts/windows/score.py). Log thô, ảnh, SRT và WAV chỉ nằm trong scratch ngoài Git. Lần lỗi ban đầu dùng mặc định MKL-DNN, lệnh trên tái hiện cấu hình đã chạy được. Đã tính lại điểm từ dữ liệu đã đo và đối chiếu byte 17 CSV bao gồm ba file đầu vào. Không lặp inference để tối ưu.

**PO cần chốt** mức chấp nhận CER toàn luồng và sai lệch biên, chính sách xử lý nhãn và chữ nhiễu, có cần đo Whisper cùng mẫu trước khi chọn ASR, cùng quyền giọng preset trước khi phân phối. Chưa chuyển sang M01.02E.

[FAIL pnpm verify](evidence/windows/verify.txt) tại Prettier do ba tài liệu cũ M01.02A/README.md, M01.02C/REPORT-M01.02C.md và docs/product/PRODUCT.md. TypeScript, Cargo check, ESLint đã qua. [Kiểm tra riêng các phần còn lại](evidence/windows/checks.txt).
