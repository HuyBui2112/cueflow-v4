# Dữ liệu CueFlow V4 từ kinh nghiệm V1–V3

Bản đề xuất để PO duyệt ngày 01/01/2027. Phạm vi gồm đối tượng nghiệp vụ, quan hệ, quy tắc và ca nghiệm thu dự kiến. Chưa có quyết định về schema, định dạng file project hay nhập tự động dữ liệu cũ.

**Khuyến nghị chính** — Cho phép bắt đầu bằng một Project trống, nhập nguồn một lần, dùng ở nhiều tài liệu. Mỗi lần dùng có vùng thời gian và thiết lập riêng. Trong Vietsub, giữ được đường đi từ bằng chứng tiếng gốc tới lời Việt đã duyệt và từ lời đó tới từng cue xuất bản. Đếm file hay ghép theo số thứ tự cue đều không đủ để khôi phục quan hệ này.

## 1. Ý định đã xác nhận cho V4

Căn cứ theo [PRODUCT.md](../product/PRODUCT.md), [AGENTS.md](../../AGENTS.md) và chỉ đạo mới của PO. Khi có khác biệt, ưu tiên chỉ đạo mới. Các mục sau phần này ghi riêng kinh nghiệm cũ và phương án đề xuất.

| Nhu cầu của PO                                                | Hệ quả đối với dữ liệu                                                                                                                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dùng cá nhân trên PC trước, có thể thương mại hóa             | Mở một Project mỗi lần. Danh mục ứng dụng giữ danh sách và vị trí. Mỗi Project có cơ sở dữ liệu riêng, có thể di chuyển rồi đăng ký lại. Theo dõi giấy phép khi dùng mã, model và tài sản ngoài.                                      |
| Mọi nghiệp vụ sản xuất thuộc Project. Vietsub là một workflow | Không yêu cầu có phim bộ, tập, video hoặc phụ đề khi tạo Project. Workflow và chỉ dẫn riêng thuộc Project. Cấu hình agent và MCP dùng chung ở cấp ứng dụng.                                                                           |
| Nhiều studio, nhiều tài liệu đang mở                          | Tab là cách xem. Đóng tab không xóa tài liệu. Đóng workspace cần tạm dừng công việc và giữ tiến độ trong khả năng của worker.                                                                                                         |
| Kho dùng chung, nguồn lớn, chỉnh sửa an toàn                  | Nhập video, audio, ảnh, SRT bằng tham chiếu. Dùng lại bản dựng chưa render. Giữ liên kết khi mất file, cho mở phần còn lại, liên kết lại một lần cho mọi nơi dùng. Gỡ liên kết không xóa file gốc.                                    |
| Dựng hình và xử lý tiếng độc lập                              | Có thể tắt tiếng nhúng, vẫn xem sóng thoại gốc và giữ nhạc nền riêng. Liên kết tùy chọn chỉ đồng bộ điểm bắt đầu. Không tự kéo theo điểm cuối.                                                                                        |
| Vietsub từ phụ đề cháy và lời nói                             | Dùng lại mã Subtitle Edit cho OCR burned-in và Speech to Text, giữ phương thức hoạt động và model, điều chỉnh UI và cách gọi. Cũng nhận hai SRT riêng. Không ghi đè OCR/ASR. Cho dịch thủ công, rà soát, duyệt hoặc từ chối có lý do. |
| Đầu ra trước mắt                                              | Visual.srt để đọc và Voice.srt là văn bản cho phần thoại. Hoãn TTS. Không cần sinh âm thanh để hoàn tất hai file này.                                                                                                                 |

Prototype V4.4 chỉ gợi ý giao diện. Không suy ra bảng dữ liệu từ từng nút, panel hoặc dữ liệu mẫu. Việc dùng mã Subtitle Edit vẫn cần xác minh phiên bản, giấy phép mã và model trước phân phối.

## 2. Mỗi thế hệ đã giải quyết việc gì?

Đường dẫn dưới đây tính từ gốc từng repo. Nguồn khảo sát lần lượt là `../references/v1`, `../references/v2`, `../cueflow-v3` (V3 tại `21f5528`). Phân biệt hành vi trong mã với quy tắc ghi trong tài liệu.

| Nguồn kiểm tra                                                                                     | Đặc trưng có giá trị                                                                                                                                                                                                    | Chuyển sang V4                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| V1 `tools/shared.ts`, `tools/voice/matching.ts`, `tools/voice/wordSync.ts`                         | Project gom Visual và Voice, nguồn, tên, trạng thái liên kết, timing gốc và chế độ đồng bộ words/all/off. Cue có số, thời gian ms, text, match, sentence, scene, beforeSync. episodeKey gom nhóm theo tên.              | Giữ timing trước đồng bộ, chế độ và liên hệ giữa cue. Số SRT và tên file chỉ hỗ trợ nhập, không dùng làm ID lâu dài.              |
| V1 `tools/translation/index.ts`, `tools/validation/index.ts`, `tools/speed/index.ts`               | Sao lại hai track đã kiểm chứng, tạo hai track dịch trống theo OCR, thiếu thì dùng ASR. Finding có tập, khoảng, mã, ghi chú. Mẫu lời đọc giúp ước lượng tốc độ. Xuất hậu tố _vi-Visual và _vi-Voice.                    | Giữ bản kiểm chứng và nguồn của mốc dịch. Giữ phát hiện độc lập với nội dung. Chuyển quy ước tên thành tùy chọn xuất.             |
| V1 quy trình media cũ                                                                              | reference.mp4, clean.mp4, audio-voice.wav, audio-background.wav cần khớp hình, tiếng, tốc độ trước khi đối chiếu. Có phân đoạn theo tên phim và dải tập.                                                                | Giữ vai trò và ánh xạ thời gian. Không buộc dùng bốn tên file hoặc trao đổi qua Colab.                                            |
| V2 `crates/database/migrations/catalog_001.sql`, `series_001.sql`                                  | Danh mục có đường dẫn, khóa, tiêu đề cache, lần mở và trạng thái creating/ready/offline/conflict. Series có tốc độ và revision. Video có thứ tự, media_path, phiên chính. Session giữ cặp parent_id và parent_revision. | Mở rộng Series thành Project. Giữ khả năng nhận diện xung đột và rẽ nhánh từ đúng phiên bản. Bỏ lựa chọn sao chép nguồn khi nhập. |
| V2 `series_001.sql`, `packages/voice/index.ts`                                                     | Knowledge có entry_key, phạm vi video/session, payload, người và thời điểm duyệt. Bản duyệt bất biến. Session chỉ nhận tri thức đã duyệt từ tập trước. Voice dự báo thời lượng và va chạm.                              | Giữ lịch sử duyệt và ngữ cảnh theo thứ tự kể chuyện. Ước lượng không phải kết quả TTS.                                            |
| V3 `src-tauri/migrations/catalog/0001_initial.sql`, `src-tauri/migrations/series/0001_initial.sql` | Danh mục có ghim và gỡ đăng ký. Tách Asset, Source, Video có vị trí và vùng cắt, Session, speed_history. Có tiêu đề gốc, ngôn ngữ, ảnh bìa.                                                                             | Giữ metadata tùy chọn. Tách nguồn, lần đặt lên timeline, đơn vị theo dõi tiến độ và lịch sử tốc độ.                               |
| V3 cùng thư mục series, `0002_media.sql`, `0003_clip_trim.sql`, `0004_subtitles.sql`               | Binding theo source hoặc video, một bản active mỗi vai trò trên mỗi đích, stream và offset. Có speech_reports và manifest xuất. Vùng giữ nằm trong vùng chia ban đầu. Draft JSON gắn export_id.                         | Giữ vùng trước trim, phiên bản binding và thông số tạo kết quả. Cho phép tạo draft trực tiếp từ revision bản dựng.                |
| V3 `src/features/subtitles/srt.ts`, `matching.ts`, `workflow.ts`                                   | Bốn track, nguồn thô, trạng thái kiểm chứng/dịch/sửa, brief, evidence, sync. Nhận UTF-8 và UTF-16 có BOM. Liên kết theo thời gian hỗ trợ tra hai chiều.                                                                 | Ghi nguồn, encoding và kết quả parse riêng. Phân biệt gợi ý ghép với quan hệ đã xác nhận.                                         |
| V3 `src/features/render/model.ts`                                                                  | Lớp visual/text/image/clean/blur có thời gian, vùng, nhóm, khóa, ẩn, opacity, outline, stroke, feather và dòng chữ.                                                                                                     | Lưu bố cục theo bản dựng và tham chiếu lời. Không nhúng tọa độ của một khung hình vào lời dịch dùng chung.                        |

Quy tắc V3 được đối chiếu thêm tại `docs/architecture/data-model.md`, `media-workflow.md`, `timeline-model.md` trong cùng thư mục và `docs/subtitles/quy-tac-v3.md`. Không mặc định mọi quy tắc trong tài liệu đã được cưỡng chế bằng SQL.

## 3. Từ điển đối tượng đề xuất

Tên tiếng Anh dùng để thảo luận. Mỗi dòng mô tả dữ liệu cần biết, có thể được lưu, tính ra hoặc trình bày qua một view. ID bền vững trong phạm vi Project. Mọi liên kết sản xuất phải kiểm tra cùng Project. Trường có dấu ? là tùy chọn.

### Quyền sở hữu và lịch sử

| Đối tượng           | Thuộc tính chính                                                                                                         | Quan hệ và trách nhiệm                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| ProjectRegistration | projectId, location, cachedTitle, pinned, lastOpenedAt, state                                                            | Ở danh mục máy. Khi gặp hai đường dẫn có cùng ID, yêu cầu phân biệt bản di chuyển và bản sao. Không âm thầm ghi đè.               |
| Project             | id, title, originalTitle?, languages, coverAssetId?, instructions, defaults, schemaVersion                               | Chủ sở hữu của kho nguồn, tài liệu, workflow và tri thức. Mở được khi chưa có nội dung.                                           |
| Document            | id, kind, title, activeBranchId                                                                                          | Ví dụ bản dựng, bộ phụ đề. Một tài liệu có nhiều lần lưu. Nhiều tab có thể trỏ vào cùng tài liệu.                                 |
| Branch / Revision   | branchId, documentId, baseRevisionId?, headRevisionId / revisionId, parentRevisionId?, createdAt, author, change, inputs | Kế thừa ý nghĩa phiên làm việc cũ. Lưu đúng điểm rẽ. Đầu vào đã dùng trỏ tới revision cụ thể. Có thể bắt đầu với một nhánh chính. |
| ViewState           | documentId, user, playhead, zoom, selection, activeTrack                                                                 | Khôi phục thao tác trên máy. Đổi zoom không sinh phiên bản nội dung.                                                              |

### Đoạn dựng trong quy trình Vietsub

Theo [phạm vi sản phẩm](../product/PRODUCT.md), người dùng tự xác định đoạn làm việc. Đề xuất biểu diễn mỗi đoạn cần xử lý độc lập bằng một Document loại Timeline. Với một tập giữ nguyên, timeline chỉ cần một clip tham chiếu toàn bộ nguồn. Chưa cần tạo thêm Content hay ProductionItem để bắt đầu làm việc.

| Khái niệm          | Ý nghĩa                                                                    | Ví dụ                                                                       |
| ------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Asset              | Tệp người dùng có                                                          | Một video tổng hợp dài 75 phút hoặc một tập mới dài 3 phút                  |
| Tập phim           | Đơn vị kể chuyện và phát hành, có thể ghi nhận khi biết                    | Tập 8 có thể nằm trong video tổng hợp hoặc có tệp riêng                     |
| Clip               | Một lần sử dụng một vùng nguồn trên timeline                               | Phần tập 8 sau khi bỏ intro                                                 |
| Đoạn dựng          | Phạm vi công việc người dùng chọn, gồm một hay nhiều clip theo thứ tự dựng | Phần cuối video tổng hợp nối với hai tập lẻ                                 |
| Phiên bản bản dựng | Căn cứ thời gian của một lần làm phụ đề                                    | OCR và ASR cùng dùng hình và tiếng của bản dựng sau khi cắt và chỉnh tốc độ |

Nếu cần tra cứu tập, đề xuất gắn nhãn tập cho các khoảng nội dung có căn cứ. Một tập có thể trải qua nhiều đoạn và một đoạn có thể chứa nhiều tập. Giữ thứ tự câu chuyện riêng với thứ tự nhập tệp và thứ tự thực hiện công việc. Chỉ xem xét ProductionItem khi có nhu cầu quản lý tiến độ chung của nhiều tài liệu độc lập với timeline.

### Media, bản dựng và lần sử dụng

Xem [mô hình Video Editor](video-editor.md) để đối chiếu quan hệ Track, Clip, Layer, quy tắc thời gian và cách cập nhật phụ đề sau khi sửa bản dựng. Các quyết định E1–E6 đang chờ PO duyệt.

PO đã duyệt [P1–P5 về Project và Asset Library](project-asset-library.md#7-quyết-định-đã-duyệt) ngày 01/01/2027. Asset bao gồm cả tệp nguồn bên ngoài và media do Project tạo để dùng lại. Tách AssetVersion và MediaBinding là phương án kỹ thuật để thực hiện các quyết định này.

| Đối tượng                   | Thuộc tính chính                                                                                                                   | Quan hệ và trách nhiệm                                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Asset                       | id, kind, category, locator, fingerprint?, size, mtime, duration?, streams, availability                                           | Một nguồn ngoài có nhiều lần sử dụng. Đường dẫn có thể đổi. Dung lượng và mtime hỗ trợ kiểm tra, không đủ chứng minh hai file giống nhau.                      |
| SourceGroup? / MediaBinding | groupId, originalAssetId / target, role, assetId, streamIndex?, offsetUs, version, active                                          | Nhóm các biến thể đồng bộ khi cần. Mỗi binding có đúng một đích. Giữ tối đa một lựa chọn mặc định cho mỗi đích và vai trò. Không giới hạn số track trộn tiếng. |
| Timeline / Track            | documentRevisionId, timeBase, frameRate?, dimensions, trackOrder / id, type, order, muted, locked, hidden                          | Timeline là nội dung của tài liệu dựng. Track chứa nhiều clip. Thư viện hiển thị cả tài liệu chưa render bằng tham chiếu.                                      |
| Clip                        | id, trackId, assetId hoặc documentRevisionId, stream?, originalRange, keepRange, timelineStart, speedOverride?, gain, muteEmbedded | Mỗi lần đặt có ID riêng. Giữ vùng chia gốc để nới trim. Cấm vòng tham chiếu bản dựng kể cả gián tiếp.                                                          |
| StartLink / Layer           | memberIds, anchor, offsets / id, kind, interval, box, coordinateSpace, group?, style, contentRef?, flags                           | Liên kết chỉ tác động điểm đầu. Lớp hiển thị có thể dùng cue hoặc nguồn ảnh. Lưu hệ tọa độ và kích thước gốc để đổi độ phân giải.                              |
| SpeedChange                 | targetId, oldPpm, newPpm, revisionId, changedAt                                                                                    | Truy lại tốc độ hiệu lực khi sinh phụ đề, đo thoại hoặc xuất. Tốc độ phát xem thử là trạng thái xem riêng.                                                     |

Một SRT ngoài có thể vừa là Asset trong kho vừa là căn cứ cho một bản nhập phụ đề. Chỉnh cue tạo dữ liệu mới trong Project. Khi dùng timeline chưa xuất, danh mục chỉ cần hiển thị Document và revision tương ứng, tránh tạo bản sao có thể sửa độc lập.

### Phụ đề, ngữ cảnh và duyệt

| Đối tượng           | Thuộc tính chính                                                                                                                         | Quan hệ và trách nhiệm                                                                                                                                            |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SubtitleSet / Track | documentRevisionId, basisRevisionId, languagePair, brief / id, role, language, stage, origin                                             | Vai trò OCR, ASR, Visual, Voice độc lập với giai đoạn raw, validated, translated, edited. Không bắt buộc đủ bốn track khi mới nhập.                               |
| SourceCapture       | id, assetId?, inputRevisionId?, method, engine?, model?, settings?, originalName?, encoding?, rawTextRef, diagnostics                    | Giữ đầu vào thô và lỗi parse kể cả khi chưa tạo được cue. Lưu văn bản nguồn cần đối chiếu trong project theo chính sách PO duyệt. Không sao chép media hay model. |
| Cue                 | id, trackRevisionId, originalIndex?, order, startUs, endUs, text, sceneId?, turnId?, sentenceId?, repeated?, visualOnly?, pronunciation? | Chỉ số SRT được sinh lại lúc xuất. Khi split/merge tạo ID mới và liên hệ về các cue trước. Giữ timing cũ qua revision.                                            |
| Alignment           | id, fromCueRefs[], toCueRefs[], method, status, evidenceRefs                                                                             | Cho phép 1–1, 1–n, n–1, n–n và chưa ghép. Trỏ đúng phiên bản. Chồng thời gian chỉ tạo gợi ý.                                                                      |
| Scene / Turn        | id, range, context / id, sceneId, speaker?, addresseeIds, mentionedIds, mode, sourceCueRefs                                              | Phân biệt người nói, người nghe, người được nhắc. Cho phép chưa biết. Phân biệt đối thoại, độc thoại nội tâm, lời dẫn.                                            |
| KnowledgeRevision   | id, entryKey, kind, value, scope, sourceItemId?, sourceRevisionId, evidence, reviewId                                                    | Tên, biệt danh, thuật ngữ, quan hệ, cách tự xưng và gọi người đối diện theo chiều và bối cảnh. Ghi danh sách phiên bản thực dùng khi dịch.                        |
| TranslationUnit     | id, sourceCueRefs, turnId?, approvedTextRevisionId?, visualOnly, notes                                                                   | Một đơn vị nghĩa có lời Việt chung. Các cue đầu ra liên hệ tới một hoặc nhiều đơn vị theo thứ tự.                                                                 |
| Finding / Review    | targetRef, interval?, code, severity, evidence, status / revisionId, reviewer, decision, reason?, at                                     | Cảnh báo và quyết định của người duyệt có lịch sử riêng. Thay chữ sau duyệt cần xét lại phần thay đổi. Từ chối phải lưu lý do.                                    |

### Công việc và đầu ra

| Đối tượng         | Thuộc tính chính                                                                           | Quan hệ và trách nhiệm                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Workflow / Run    | id, projectId, steps, dependencies / id, workflowVersion, inputRefs, settings, status      | Một quy trình có nhiều lần chạy. Bước thủ công vẫn có thể tạo kết quả.                                                           |
| Job / Checkpoint  | id, runId, step, attempt, inputRevisions, status, progress, resumeRef?, error?, resultRefs | Lưu tiến độ và nhận diện lần chạy lại. Chỉ tiếp tục từ checkpoint hợp lệ.                                                        |
| Artifact / Export | id, role, producer?, inputRevisions, settings, locator, checksum?, createdAt, state        | Kết quả như báo cáo, SRT, video. Ghi manifest để biết sản phẩm thuộc bản nào. Phân biệt bản xuất cần giữ với cache tái tạo được. |

Nghiệp vụ như kiểm tra vùng trim, quyền duyệt và tính phụ thuộc có thể dùng chung trong cueflow-core. Đọc file, gọi Subtitle Edit, lưu DB và IPC nằm ở adapter. Không cần xây Server, Worker hay plugin để duyệt mô hình.

## 4. Quy tắc dễ mất khi chuyển phiên bản

### Thời gian và thay nguồn

- Giữ ba hệ thời gian của V3 gồm vị trí trong nguồn, thời gian cục bộ sau trim và tốc độ, vị trí trên timeline. Ghi hệ thời gian và lần đặt clip khi gắn bằng chứng. Một timestamp nguồn có thể xuất hiện nhiều lần trong bản dựng.
- Đề xuất dùng µs nguyên cho biên dựng, giữ PTS và time base hữu tỉ của stream khi tra frame, đặc biệt với VFR. Tốc độ 1× là 1.000.000 ppm. Với tốc độ đều, thời gian timeline bằng điểm đặt cộng chênh lệch từ đầu vùng giữ nhân 1.000.000 chia tốc độ hiệu lực. Quy ước offset dương nghĩa là luồng bắt đầu muộn hơn mốc nhóm.
- Dùng khoảng [đầu, cuối). Điểm nối thuộc đoạn bên phải. Chọn frame chứa thời điểm cần xem. Tính biên tuyệt đối rồi làm tròn một lần, đề xuất gần nhất và hòa thì chọn số chẵn. Khi xuất SRT đổi sang ms và báo khoảng bị co về 0. Không cộng dồn độ dài đã làm tròn.
- Khi đổi tốc độ mặc định, tính lại các đoạn kế thừa và các điểm đặt thực sự bị dịch. Đoạn override giữ tốc độ riêng nhưng có thể đổi vị trí vì đoạn đứng trước. Phân biệt thay đổi nội dung, thay đổi timing và thay đổi bố cục.
- Khi nguồn mất, giữ ID và toàn bộ vùng đã dùng. Nếu cùng tên nhưng khác nội dung, yêu cầu xác nhận thay nguồn. Nếu chỉ đổi vị trí và xác minh đúng nguồn, giữ nguyên duyệt. Nếu nội dung đổi, lưu lịch sử và chỉ đánh dấu kết quả phụ thuộc cần rà.

### Quy trình Vietsub kế thừa từ V1–V3, đề nghị PO xác nhận cho V4

1. Xác định đúng tập, đoạn dựng và phiên bản. Kiểm tra hình tham chiếu, thoại và nền có cùng mốc và tốc độ. OCR đối chiếu hình, ASR đối chiếu tiếng của cùng đoạn. Nếu nhập SRT ngoài chưa biết mốc, ghi rõ chưa xác minh.
2. Giữ riêng bản thô, bản sửa có bằng chứng và bản dịch. Phân biệt nghi vấn kiểu FrameVane với lỗi đã xem hoặc nghe xác nhận. Không tự xóa tiếng đệm, lặp có nghĩa, chữ chỉ xuất hiện trên hình hoặc câu chỉ nghe được. Lưu cả phần chưa ghép.
3. Trước dịch, xác định cảnh, lượt, nhân vật, thuật ngữ và cách xưng hô hai chiều. Không đoán giới tính khi thiếu bằng chứng. Theo V3, tri thức theo tập chỉ lấy bản duyệt từ tập trước trong cùng trình tự. Với đoạn chứa nhiều tập, đề xuất xét mốc câu chuyện của từng cảnh để tránh dùng thông tin xuất hiện sau cảnh đó. Nếu chưa rõ trình tự, không tự suy ra từ tên tệp hay thứ tự dựng. Nếu sửa thứ tự hoặc đính chính, chỉ ra phiên dịch chịu ảnh hưởng, không viết lại lịch sử.
4. Khi dịch và rà, giữ ID, thứ tự và timing OCR theo V3. Khi chỉ có ASR, đề nghị cho người dùng chọn ASR làm mốc như V1 và ghi lại lựa chọn. Duyệt cả câu không bị cảnh báo. Cho làm thủ công nếu không dùng AI.
5. Sau duyệt, Visual và Voice dùng chung lời Việt. Có thể khác cách ghi số, phát âm, dấu câu và cách ngắt. Không tự diễn ý lại riêng cho Voice. Chữ chỉ để nhìn có thể không có Voice. Nếu cần đổi nghĩa, quay lại sửa lời chung rồi duyệt lại.
6. Khi biên tập, cho tách/gộp trong cùng lượt theo nghĩa và nhịp thở, giữ biên ngoài của nhóm theo mặc định. Không vượt người nói, điểm cắt hoặc khoảng ngắt có chủ ý. Không làm mất phủ định, tên và số. Tận dụng khoảng trống hợp lệ trước khi rút lời. Mốc kết thúc sớm 120 ms và cách xử lý Vi/Xi cho CapCut chỉ là gợi ý rà theo profile cũ.
7. Xuất hai SRT độc lập, giữ quan hệ trong Project vì SRT không mang được lịch sử, bằng chứng và ID ổn định. Ghi lại bản đầu vào, quy tắc làm tròn và cấu hình xuất.

**Ví dụ minh họa** — OCR O7 và O8 cùng một lượt được đối chiếu với ASR A4. Lời duyệt là “Đợi tôi 5 phút.” Visual có thể chia “Đợi tôi” và “5 phút.”, Voice có một cue “Đợi tôi năm phút.”. Cả ba cue trỏ cùng phiên bản lời duyệt. O9 là biển tên địa điểm có thể chỉ sinh Visual. Nếu A4 được sửa, truy ra nhóm cần rà qua liên kết, không dịch lại toàn bộ tập.

### Lưu, khôi phục và cập nhật

- Tách undo/redo trong phiên, phiên bản nghiệp vụ cần truy vết và backup khôi phục sự cố. Lưu bản đã duyệt bất biến. Khi sửa tạo bản kế tiếp. Không bắt buộc nhân bản toàn bộ Project mỗi lần gõ.
- Khi lưu, so revision gốc với đầu nhánh hiện tại. Nếu đã đổi, giữ kết quả để so sánh hoặc tạo nhánh. Áp dụng cả với hai tab và worker trả muộn. Ghi kết quả và cập nhật trạng thái trong cùng giao dịch khi có thể.
- Đề xuất khi dựng thay đổi sau khi làm phụ đề, tiếp tục mở được bản cũ, hiển thị vùng khác biệt và cho cập nhật có xác nhận. Không tự dời cue đã duyệt. Cần PO chốt hành vi này.
- Tách trạng thái tiến trình, quyết định duyệt, độ cập nhật và khả năng truy cập nguồn. Một bản dịch có thể đã duyệt cho phiên bản cũ, cần rà cho bản mới và đồng thời thiếu video để xem lại.

## 5. Kiểm tra khả năng chuyển giao

Các ca sau là tiêu chí đề xuất, **chưa chạy**. Chúng cũng là cách kiểm tra mô hình trước khi viết schema.

| Tình huống                                                         | Kết quả cần giữ                                                                                            |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Chia nguồn dài 75 phút tại hai điểm chuyển cảnh do người dùng chọn | Ba đoạn có thể làm riêng, cùng tham chiếu một nguồn. Không ép cắt đúng phút thứ 30.                        |
| Ghép phần cuối video tổng hợp với hai tập lẻ đã bỏ intro           | Một đoạn dựng truy được về ba nguồn. OCR và ASR theo thời gian sau ghép, không xử lý intro đã bỏ.          |
| Tập mới dài 3 phút hoặc video AI chỉ cần dựng                      | Có thể làm phụ đề ngay cho tập ngắn hoặc hoàn thành bản dựng mà không tạo tài liệu phụ đề.                 |
| Project trống, mở hai studio dùng chung video 20 GB                | Một nguồn, không nhân bản media. Đóng một tab vẫn mở được tài liệu kia.                                    |
| Đặt cùng nguồn hai lần, trim và tắt tiếng lần thứ hai              | Lần đầu nguyên vẹn. Tìm theo thời gian nguồn trả đúng hai lần xuất hiện. Vẫn truy được sóng thoại.         |
| Di chuyển Project, mất một nguồn rồi liên kết lại                  | Đăng ký lại đúng ID. Mọi clip dùng nguồn được phục hồi. Không xóa file khi gỡ.                             |
| Hai đoạn nối, đoạn đầu đổi tốc độ, đoạn sau có override            | Kiểm tra trước, tại, sau điểm nối cho hình, tiếng, cue. Đoạn sau giữ tốc độ nhưng cập nhật vị trí nếu cần. |
| SRT UTF-16, trùng số, lỗi một khoảng, có tiếng lặp                 | Giữ bản thô, số gốc và lỗi. Không mất tiếng lặp hoặc ghép nhầm theo số.                                    |
| OCR và ASR lệch số câu, có chữ chỉ để xem                          | Truy ngược từ từng đầu ra về lời duyệt và bằng chứng. Không ép số cue hai file bằng nhau.                  |
| Tập 5 có tiết lộ mới, đang dịch tập 2, sau đó đảo thứ tự           | Không lộ tri thức tương lai. Truy lại được bản tri thức đã dùng và nơi cần rà.                             |
| Đóng workspace giữa job, sửa tài liệu rồi chạy tiếp                | Giữ tiến độ khả dụng, không nhân đôi đầu ra hoặc ghi đè bản sửa.                                           |
| Dịch thủ công từ timeline chưa render, sau đó thay đoạn giữa       | Xuất được hai SRT từ bản cũ. Chỉ báo các vùng phụ thuộc thay đổi kể cả phần dịch theo thời gian phía sau.  |

Nếu sau này nhập dữ liệu cũ, cần đối chiếu số lượng nguồn, track, cue, khoảng thời gian, quan hệ cha, lịch sử tốc độ, bản duyệt và trường chưa ánh xạ. Giữ ms của V1 khi quy đổi sang µs, kiểm tra đơn vị theo từng trường V2/V3. Không tự nâng trạng thái “đã duyệt” hoặc suy ra phiên bản cha khi dữ liệu cũ thiếu. Chưa xác minh độ đầy đủ trên các project thật của PO.

## 6. Thứ tự PO cần quyết định

| Ưu tiên | Câu hỏi                                            | Khuyến nghị và ảnh hưởng                                                                                                                            |
| ------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | Sau khi bản dựng thay đổi, phụ đề theo bản nào?    | Ghim phiên bản làm căn cứ, cập nhật thủ công sau khi xem khác biệt. Giảm nguy cơ mất công duyệt, cần giữ bản cũ còn tham chiếu.                     |
| 2       | Visual và Voice có được dịch khác nghĩa không?     | Giữ một lời duyệt chung theo V3. Nếu cần biên soạn hai lời khác nhau thì cần hai luồng duyệt riêng.                                                 |
| 3       | Có cho bắt đầu chỉ bằng ASR?                       | Cho chọn mốc rõ ràng, giữ provenance khi OCR đến sau. Không tự đổi mốc giữa chừng.                                                                  |
| 4       | Khi nào cần lưu nguyên văn SRT và nhập project cũ? | Đề nghị lưu snapshot văn bản phục vụ đối chiếu khi nhập, luôn tham chiếu media. Chốt riêng nhu cầu đọc project V1–V3 trước khi thiết kế chuyển đổi. |

Đề nghị chốt hai câu đầu trước khi định nghĩa schema. Bước kế tiếp là đối chiếu một đoạn thực có nhiều nguồn, thoại lệch OCR và sửa sau duyệt với mô hình này.
