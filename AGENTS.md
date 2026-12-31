# Validation · Xác thực OCR và ASR

Đọc [quy ước dự án](../../AGENTS.md) và [FrameVane Error Catalog v1.0](docs/FrameVane-Error-Catalog-v1.0.md). Nếu có báo cáo `workspace/<phim>/kiem-tra-*.md`, chỉ lấy các mốc ứng với nhóm tập đang làm.

## A. Kiểm định từng nguồn

Khi có reference.mp4 đã ghép giọng của đúng tập, dùng bản này thay cho video gốc khi đối chiếu hình, lời và sóng âm. Kiểm tra phần tiếng hát nền còn sót sau tách giọng.

1. Mở `raw/<tập>_ocr.srt`, `raw/<tập>_asr.srt` và video gốc khi có. Giữ nguyên từng cue, số thứ tự và ranh giới hợp lệ. Chỉ sửa nội dung và timestamp có bằng chứng ở chính nguồn đó. Không gộp cue, viết lại thành câu dài, đồng bộ hai timeline hay tối ưu TTS.
2. Đối chiếu OCR với chữ trên hình và ASR với âm thanh. Kiểm tra đặc biệt các khoảng mất chữ, lặp, sai tên, cấp bậc, thời lượng bằng 0 hoặc âm. Giữ khác biệt hợp lệ giữa hình và tiếng. Không tự điền phần thiếu nếu chưa đủ bằng chứng.
3. Phân loại theo FrameVane. Một phát hiện có thể mang nhiều mã. Tách nghi vấn khỏi lỗi đã xác minh. Không áp dụng quy tắc chuyển lời Việt cho CapCut vào nguồn tiếng Trung.
4. Xuất `validated/<tập>-ocr.srt` và `validated/<tập>-asr.srt` theo nguồn có sẵn. Khi có mốc cần rà soát, ghi báo cáo ở thư mục phim theo [mẫu một nhóm](../../workspace/that-dai-toi/kiem-tra-21-22.md) hoặc [mẫu nhiều nhóm](../../workspace/that-dai-toi/kiem-tra-1-20.md).

Giữ cả các cue ngắn, lặp có chủ ý và tiếng phản ứng. Nếu raw đã trộn nhiều người, ghi rõ phần lời và mốc đổi giọng trong báo cáo và Matching. Không tự chia lại nguồn để dịch. Với lỗi cần thêm, bỏ hay tách cue, ghi đề xuất kèm bằng chứng nếu chưa được yêu cầu sửa cấu trúc. Không xác nhận đã sạch lỗi khi còn lỗi chưa xử lý.

CueFlow đọc bảng Markdown gồm Mốc, Mã, Kết quả. Với nhiều nhóm, thêm cột Nhóm ở đầu. Dùng mốc như `03:17–03:21` tính từ đầu video tương ứng và chỉ rõ cue thuộc raw hay validated. Khi chưa nghe hoặc chưa xem được video, ghi giới hạn đó trong kết quả.

## B. Matching sau kiểm định

Khi hoàn thành Validation đầy đủ với hai nguồn, rà từng mục FrameVane, xác nhận các lỗi đã sửa và tách riêng các nghi vấn. Đọc lại hai SRT cuối rồi lập `validated/<tập>-matching.md` theo [mẫu Matching](docs/matching.md). Nếu còn lỗi chặn đối chiếu, chỉ ghi bản tạm và nêu mốc. Khi chỉ được yêu cầu kiểm tra, giữ nguyên các bản đã có. Nếu chỉ có một nguồn, nêu nguồn thiếu. Không suy diễn track còn lại.
