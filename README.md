# Thiệp mời kỷ yếu — Thiều Quỳnh Trang

Dự án React + Vite + Tailwind CSS đã cấu hình sẵn để chạy bằng **npm** và deploy trực tiếp lên **Vercel**.

## Chạy local bằng npm
```bash
npm install
npm run dev
```

## Build production
```bash
npm run build
npm run preview
```

## Deploy lên Vercel
1. Đẩy thư mục dự án lên GitHub.
2. Vào **Vercel → Add New → Project**, chọn repository vừa đẩy.
3. Vercel sẽ tự nhận cấu hình từ `vercel.json`:
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Bấm **Deploy**.

## Chế độ bạn bè
- Thêm `?view=friend` hoặc `#friend` vào cuối link Vercel (hoặc bấm nút **Copy link bạn bè**) để ẩn toàn bộ công cụ chỉnh sửa của chủ thiệp.
- Nút **Tải bản gửi bạn** cho phép xuất file `index.html` độc lập nếu muốn đăng lên GitHub Pages.
