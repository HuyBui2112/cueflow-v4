# M01.02D · Nhận dạng phụ đề và tạo lời đọc

31/12/2026 · Nghiên cứu ban đầu trên Linux · Chờ kiểm chứng Windows

Đối chiếu [CueFlow V4 tại 60d0ced](https://github.com/HuyBui2112/cueflow-v4/tree/60d0cedba6a347ff5f5ad275de13bd5e29846af7). AGENTS.md đúng bản hướng dẫn chung. Chưa đưa thư viện hay model vào ứng dụng. Các lựa chọn dưới đây là đề xuất.

## 1. Quyết định cần đưa sang M01.03

| Nhiệm vụ               | Thử trước                                                              | Đối chứng                                                            | Điều kiện để chốt                                                                               |
| ---------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| OCR chữ Trung gắn cứng | RapidOCR + PP-OCRv4 trên CPU, cắt vùng chữ trước                       | Kết quả Subtitle Edit cùng đoạn hoặc PaddleOCR có sẵn                | Đếm cả câu bỏ sót, sai tên, tách nhầm, tốc độ và chi phí sửa                                    |
| ASR tiếng Trung        | whisper.cpp với model đa ngôn ngữ có sẵn, ưu tiên small để thử lần đầu | faster-whisper nếu máy đã có, chỉ so trực tiếp khi model tương đương | Đo cùng lời gốc, cùng mẫu chuẩn, cấu hình VAD và lượng tử hóa được ghi rõ                       |
| TTS tiếng Việt         | Khảo sát engine cũ của PO qua adapter cục bộ                           | WAV có sẵn để thử ghép mốc khi chưa có engine                        | Xác minh có chạy offline thật, giọng, thời lượng, quyền sử dụng và khả năng hủy                 |
| Điều phối              | Một tác vụ dùng GPU tại một thời điểm cho lần đo đầu                   | OCR CPU và ASR GPU đồng thời nếu còn tài nguyên                      | Đo RAM, VRAM và độ trễ preview khi chạy cùng. Đây là cấu hình thử, không phải giới hạn sản phẩm |

[RapidOCR](https://github.com/RapidAI/RapidOCR) và [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) có thể cùng dùng họ model. So sánh runtime khác với so sánh chất lượng model. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) phù hợp thử qua CLI. [faster-whisper](https://github.com/SYSTRAN/faster-whisper) cung cấp đường thử CTranslate2. Chưa đo lựa chọn GPU nào trên RTX 4050 của PO.

## 2. Có thể tách OCR và ASR từ Subtitle Edit đến đâu?

Đã đọc trực tiếp snapshot [138231d](https://github.com/SubtitleEdit/subtitleedit/tree/138231deace1810f9aaf0f4b93a0ee1e6122e2f5). Dưới đây là phần nên học hoặc thử đóng gói. Chưa sao chép mã C# hay build Subtitle Edit.

- [VideoOcrFrameGrouper](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/VideoOcr/VideoOcrFrameGrouper.cs) so sánh ảnh xám thu nhỏ và mặt nạ độ sáng. Có thể nhận dạng một khung đại diện cho nhóm gần giống. Phụ thuộc SkiaSharp. Nền chuyển động, chữ tối và chữ màu cần bài thử riêng.
- [VideoOcrLineBuilder](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/VideoOcr/VideoOcrLineBuilder.cs) hợp nhất quan sát và đánh giá chữ theo thời lượng. [VideoOcrTimingRefiner](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/VideoOcr/VideoOcrTimingRefiner.cs) tìm lại biên bằng ảnh gần mốc. Quét thưa có thể bỏ qua nguyên câu ngắn, tinh chỉnh biên không khôi phục được câu chưa phát hiện.
- [PaddleOcrEngine](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/seconv/Core/PaddleOcrEngine.cs) trong seconv là đầu mối khảo sát tốt hơn việc bê cả cửa sổ OCR. Nó dựa vào SkiaSharp, logic Paddle và công cụ bên ngoài. [PaddleOcr phía UI](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Ocr/Engines/PaddleOcr.cs) còn gắn với cấu hình ứng dụng.
- [WhisperCppEngine](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/SpeechToText/Engines/WhisperCppEngine.cs) và [WhisperEngineCpp](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/SpeechToText/Engines/WhisperEngineCpp.cs) quản lý backend, vị trí model và thiết lập. [WhisperCppJson](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/src/ui/Features/Video/SpeechToText/WhisperCppJson.cs) đọc segment, báo lỗi rồi trả danh sách rỗng khi JSON sai. CueFlow nên phân biệt lỗi đọc kết quả với đoạn âm thanh hợp lệ không có lời.
- [LICENSE tại snapshot](https://github.com/SubtitleEdit/subtitleedit/blob/138231deace1810f9aaf0f4b93a0ee1e6122e2f5/LICENSE) ghi MIT. M01.02E cần rà riêng runtime, thành phần bên thứ ba, model, giọng và cách phân phối. Không suy rộng giấy phép của repo cho toàn bộ gói.

**Khuyến nghị** — Tích hợp trực tiếp engine ngoài sau một giao diện worker. Nếu dữ liệu thật cho thấy logic gom khung hoặc tinh chỉnh biên của Subtitle Edit tốt hơn đáng kể, thử riêng một tiện ích .NET nhỏ và đo chi phí đóng gói. Hiện chưa có bằng chứng cần mang cả ứng dụng vào CueFlow.

## 3. Phép đo đã chạy

Linux x86_64, Python 3.12.16, CPU. Dữ liệu tự tạo, không dùng video cá nhân. Xem [OCR từng ảnh](evidence/ocr128.csv), [phiên bản](evidence/ocr128.txt) và [thời lượng lời](evidence/voice.csv).

| Vùng chữ 640 × 96             | Khớp nguyên câu | Số phép sửa / 49 ký tự |
| ----------------------------- | --------------: | ---------------------: |
| Chữ trắng 38 px có viền       |             8/8 |                      0 |
| Chữ trắng 38 px trên nền sáng |             8/8 |                      0 |
| Chữ 18 px có viền             |             8/8 |                      0 |
| Chữ vàng 32 px có viền        |             8/8 |                      0 |
| Che dải giữa rộng 32 px       |             0/8 |                     11 |
| Chữ 11 px tương phản thấp     |             0/8 |                     49 |

Bảng trên dùng det_limit_side_len=128. [Lần đầu](evidence/ocr.csv) dùng giới hạn detector mặc định trên bốn nhóm đầu, cho 8/8, 3/8, 8/8 và 8/8. Ví dụ 第三十二集 bị đọc thành 第集. So sánh có thay đổi cấu hình luồng OpenBLAS và chưa lặp kiểm soát tải máy, không quy toàn bộ khác biệt cho một tham số hoặc dùng số đo tốc độ để xếp hạng. Không cộng hai lần thành 80 ảnh độc lập.

Chỉ có tám câu, lặp lại sáu điều kiện. Chữ che được so với bản gốc trước khi che. Kết quả này là thử độ nhạy, không ước lượng độ chính xác trên phim. Hai yếu tố kích thước và tương phản thay đổi cùng lúc ở hàng cuối. Chưa tách tác động từng yếu tố. Điểm OCR trống cần cảnh báo nếu có dấu hiệu chữ hoặc ASR cùng thời điểm. Không tự thay lời OCR bằng ASR.

TTS dùng [eSpeak NG](https://github.com/espeak-ng/espeak-ng) giọng vi làm nguồn tín hiệu thay thế cục bộ. Đếm mẫu PCM gồm cả khoảng lặng do bộ tổng hợp sinh ra. Có 1/5 câu vượt khung. Câu thứ ba dài 2377,78 ms so với 1200 ms, vượt 1177,78 ms. Chưa đánh giá chất giọng. Không kèm engine hoặc WAV. Chưa thấy mã engine cũ trong repo V4 đã kiểm tra. Chạy tiến trình tại máy chưa chứng minh quá trình tổng hợp không gọi dịch vụ ngoài.

ASR tiếng Trung **NOT TESTED** vì chưa có cặp model và mẫu lời chuẩn trong môi trường thử. Không dùng văn bản giả làm kết quả ASR. Chưa đo thời gian xử lý phim, GPU, RAM đỉnh hoặc chất lượng trên Vietsub.

## 4. Luồng sản phẩm đề xuất

1. **OCR / ASR.** Nhận bản dựng theo revision, ROI theo tỷ lệ khung và nguồn lời gốc riêng. Lưu PTS, time base và mốc đầu nguồn. OCR tạo quan sát theo khung. ASR tạo segment theo audio. Nếu chưa có khả năng giải mã bản dựng, dùng cặp tệp đã đồng bộ cho thử nghiệm và ghi giới hạn. Có thể nhập SRT từng track.
2. **Kiểm định.** Giữ nguyên hai nguồn raw. Mỗi bản sửa lưu ID nguồn, khoảng thời gian và lý do. Hỗ trợ 1–1, 1–n, n–1 và thiếu một phía. Phân biệt chữ trên màn hình với thoại. Giao thời gian chỉ là gợi ý. Giữ cả tiếng phản ứng và câu lặp hợp lệ. Không tự xóa câu ngắn.
3. **Dịch.** Dịch theo nhóm đã kiểm định, giữ liên kết về cue nguồn. Cho phép dịch thủ công. Khi câu gốc thay đổi, đánh dấu phần bị ảnh hưởng để rà lại.
4. **Duyệt.** Ghi nhận chấp nhận hoặc trả về kèm lý do theo revision. Một lần nhận dạng lại không ghi đè bản đã duyệt.
5. **Biên tập.** Visual và Voice có thể khác câu chữ và thời lượng. Nếu bật liên kết đầu câu thì chỉ dịch mốc đầu liên quan, báo xung đột khi vượt biên. Xuất hai SRT riêng. Voice Studio cũng nhận văn bản riêng. Khi lời dài hơn khung, cho nghe lại và đề xuất rút lời hoặc chỉnh tốc độ, không tự cắt, kéo mốc hay ghi đè.

## 5. Giao tiếp worker và phục hồi

- Core giữ dữ liệu nghiệp vụ. Adapter ngoài core điều khiển tiến trình. Đầu vào gồm project, job, revision bản dựng, asset và track, khoảng [start,end), time base, cấu hình và phiên bản engine/model. Tách ID lần chạy khỏi khóa tái sử dụng kết quả.
- Sự kiện gồm tiến độ, kết quả từng phần, mốc đã lưu, cảnh báo, lỗi và kết thúc. Trạng thái phân biệt không có lời, thiếu nguồn, sai định dạng, hết tài nguyên và bị hủy. Không đánh dấu thành công chỉ vì exit code 0.
- Cắt theo khoảng thời gian lõi có ngữ cảnh hai đầu. Quy đổi về timeline theo M01.02C. Một cue qua biên có một chủ sở hữu theo mốc đầu. Giữ dấu vết hai phía để rà trùng hoặc mất câu. Sửa ROI làm cũ OCR tương ứng. Sửa Voice chỉ làm cũ tệp đọc bị ảnh hưởng.
- Lưu checkpoint và kết quả hợp lệ cùng giao dịch. Khi đóng, dừng cấp việc, vô hiệu hóa phiên cũ, yêu cầu worker dừng tại biên khả dụng, xử lý tiến trình không phản hồi và báo phần cần chạy lại. Khi mở lại, so revision và cấu hình trước khi tiếp tục. Với provider từ xa có trạng thái chưa rõ, không tự gọi lại.
- [Bài thử SQLite và ghép mốc](scripts/recovery.py) qua kiểm tra ghép nhóm hai chiều, hai câu thiếu đối ứng, mở lại DB, thử ghi trùng và chặn revision cũ. Đây là mô hình tuần tự, chưa chứng minh việc dừng tiến trình thật, tranh chấp đồng thời hay khôi phục sau sự cố.

## 6. Tái hiện độc lập

Chạy từ M01.02D trong môi trường Python thử nghiệm. Không cần cài toàn hệ thống. Bản đo dùng rapidocr_onnxruntime 1.4.4, onnxruntime 1.32.0, Pillow 13.0.0, numpy 2.6.0 và espeakng-loader 0.2.4. Dùng model det và rec PP-OCRv4 đi kèm, bỏ phân loại hướng chữ. Không đóng gói model. Phiên bản OS khác có thể cho kết quả khác.

```bash
python scripts/recovery.py
python scripts/ocr.py /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc 2 --default
OPENBLAS_NUM_THREADS=1 python scripts/ocr.py /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc 2
python scripts/voice.py
```

OCR dùng det_limit_side_len=128 và ghi output128/ocr.csv. Voice ghi output/voice.csv. Dùng thư mục thử riêng, giữ nguyên evidence. Không chạy với Python -O. Bài Windows thực hiện theo [TASK-M01.02D.md](TASK-M01.02D.md).
