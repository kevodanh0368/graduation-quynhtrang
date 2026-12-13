# Thiệp mời kỷ yếu — Thiều Quỳnh Trang

Dự án React + Vite + Tailwind CSS đã cấu hình sẵn để chạy bằng **npm** và deploy trực tiếp lên **Vercel**.

## Hai phần tách biệt
- **Trang thiệp chính (`/`)**: Giao diện mời kỷ yếu tinh gọn, hiển thị nổi bật tên người được mời (`?to=Tên+Bạn`), hộp nhạc, thời gian, địa điểm kèm Google Maps, đếm ngược và form xác nhận tham dự & lưu bút.
- **Trang quản trị (`/admin`)**: Tạo link mời riêng từng bạn hoặc nhiều bạn cùng lúc, chọn nhanh ngày chụp, thêm/xóa khung giờ, thêm nhiều địa điểm, đổi ảnh đại diện và xem lưu bút đã nhận.

## Chạy local bằng npm
```bash
npm install
npm run dev
```

## Deploy lên Vercel
1. Đẩy code lên GitHub và import vào Vercel.
2. Vercel tự dùng `vercel.json` (`npm install`, `npm run build`, thư mục `dist`, hỗ trợ route `/admin`).
3. Truy cập `https://<domain-cua-ban>/admin` để thiết lập thời gian, địa điểm và tạo link gửi riêng từng bạn.
