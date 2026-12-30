# CueFlow V4

Nền tảng sản xuất nội dung theo Project. V4.01 chạy Desktop trên Windows.

Dùng PowerShell 7, Node 24 qua fnm, pnpm 10.34.10, Rust stable MSVC x64 kèm rustfmt, MSVC Build Tools với Windows SDK và WebView2 Runtime.

```powershell
fnm use
pnpm install
pnpm dev
```

Chạy từ gốc repo. Dùng `pnpm verify` để kiểm tra và `pnpm build` để tạo file EXE.

- [Lệnh, kiến trúc và smoke test](docs/development/V4.01-foundation.md)
- [Khảo sát OpenCut và OpenTimelineIO](docs/architecture/open-source-references.md)
