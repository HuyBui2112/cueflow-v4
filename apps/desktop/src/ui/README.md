# Giao diện CueFlow

Chỉnh [theme.css](./theme.css) để đổi màu, font, cỡ chữ và kích thước dùng chung. Tailwind tạo tiện ích từ `@theme`. Ví dụ, `--color-brand` dùng được dưới dạng `bg-brand`, `text-brand`, `border-brand` và `var(--color-brand)`. Canvas đọc `--color-wave` khi vẽ.

| Thành phần | Quy ước                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------- |
| Mặt nền    | `bg-canvas` cho cửa sổ, `bg-panel` cho panel, `bg-raised` cho lớp nổi                                                 |
| Văn bản    | `text-ink`, `text-secondary`, `text-muted` theo thứ tự ưu tiên                                                        |
| Trạng thái | `text-positive`, `text-warning`, `text-danger` kèm thông báo hoặc nhãn                                                |
| Kiểu chữ   | Be Vietnam Pro 400, 500, 600 đóng gói qua Fontsource trong [styles.css](../styles.css). Dùng `font-mono` cho timecode |
| Cỡ chữ     | `text-title` 26, `text-lg` 18, `text-sm` 14, `text-xs` 12, `text-caption` 11, `text-tick` 10 px                       |
| Bố cục     | Bước 4 px. Dùng `gap-2` cho nhóm nút, `gap-3` giữa nhóm, `rounded-control` 3 px                                       |

## Component

- [Button.tsx](./Button.tsx) dùng CVA. Chọn variant `primary`, `outline`, `ghost` và size `default` (36 px), `compact` hoặc `icon` (28 px).
- [Field.tsx](./Field.tsx) cung cấp `Input` và `fieldClass` cho select, textarea. Đặt nhãn hiển thị hoặc `aria-label`.
- [Icon.tsx](./Icon.tsx) ánh xạ tên chức năng sang Lucide. `Glyph` nhận size `sm`, `default`, `lg` (14, 16, 20 px). Thêm icon mới tại đây.
- [IconButton.tsx](./IconButton.tsx) dùng Radix Tooltip. Đặt một `Provider` từ `@radix-ui/react-tooltip` quanh nhóm công cụ. `label` dùng chung cho tooltip và trình đọc màn hình. Dùng `aria-pressed` cho nút bật tắt.

```tsx
<Button variant="outline" size="compact" onClick={onBack}>Quay lại</Button>
<IconButton icon="undo" label="Hoàn tác" onClick={undo} />
```

Giữ hình học track, clip và thước thời gian trong [timeline.css](./timeline.css). Khi đổi font hoặc kích thước, kiểm tra cả tiêu đề tiếng Việt dài và panel thu hẹp.
