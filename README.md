# ⚔️ ĐOÀN QUÂN ĐÁNH BOSS (WARRIOR RAID GAME)

Ứng dụng web game mini tương tác thời gian thực **"Đoàn Quân Đánh Boss"** được xây dựng bằng **Next.js 16 (App Router)** và tối ưu hóa để triển khai trên **Vercel**.

👉 **Tác giả (Created by):** Nam  
📅 **Ngày tạo (Created Date):** 24/07/2026  
🔗 **GitHub Repository:** [https://github.com/hainamphan2012-dev/ca-lop-danh-boss](https://github.com/hainamphan2012-dev/ca-lop-danh-boss)

---

## 📜 Cốt Truyện & Chủ Đề
Đoàn quân chiến binh cùng nhau tập hợp vào các bang hội để chinh phục **HỎA LONG TÀ THẦN - IGNIS THE DESTRUCTOR** (Boss 500 HP). Tất cả chiến binh trong phòng sẽ cùng nhau tấn công quái vật real-time!

---

## 🎮 Cách Chơi Game (Gameplay Guide)

1. **Gia nhập Bang Hội**:
   - Nhập tên Chiến Binh của bạn.
   - Chọn **Tạo Bang Hội Mới** (lấy mã ngẫu nhiên) hoặc **Nhập Mã Bang Hội** của bạn bè để tham gia cùng phòng.

2. **Cơ Chế Chiến Đấu (Click Điểm Năng Lượng & Phạt Đánh Trượt)**:
   - *Không dùng nút bấm đơn thuần!* Người chơi phải nhanh tay bấm trực tiếp vào các hình tròn năng lượng xuất hiện ngẫu nhiên trên quái vật:
     - 🔴 **Điểm Đỏ Năng Lượng**: Xuất hiện liên tục, tồn tại trong **2 giây** ➔ Gây từ **5 đến 20 Sát thương**.
     - 🟣 **Điểm Tím Chí Mạng (Super Target)**: Xuất hiện ngẫu nhiên mỗi **5 - 10 giây**, thiết kế đồng bộ hình tròn phát sáng (không chữ), tồn tại đúng **1 giây (1000ms)** ➔ Gây từ **25 đến 40 Sát Thương Chí Mạng**!
     - ⚠️ **Hình Phạt Đánh Trượt**: Bấm trượt mục tiêu (click vào khoảng trống trên sàn đấu) sẽ khiến **Boss hồi ngẫu nhiên 5 đến 10 HP**!

3. **Đòn Đánh Kết Liễu (Last Hit)**:
   - Chiến binh tung đòn đánh trúng hình tròn khiến máu Boss về `0 HP` sẽ vinh dự trở thành **"Dũng sĩ giáng đòn kết liễu"** và nhận **+1 Lượt chiến thắng**.

4. **Bảng Xếp Hạng Vĩnh Viễn & Danh Sách Online**:
   - 🏆 **Bảng Xếp Hạng (All-time)**: Lưu giữ vĩnh viễn thành tích lượt thắng của tất cả chiến binh (kể cả khi out ra vào lại).
   - 🟢 **Danh Sách Online**: Chỉ hiển thị các chiến binh đang thực sự online chiến đấu real-time trong phòng.

5. **Trình Xem Hướng Dẫn Ngay Trên Web**:
   - Bấm nút **`📖 Hướng Dẫn (README)`** ở thanh tiêu đề để mở bảng hướng dẫn chi tiết ngay trong ứng dụng.

---

## 📌 Cấu Trúc Mã Nguồn

### 🔹 BACKEND API ROUTES
- `src/app/api/store.ts`: Quản lý đa bang hội, 500 HP Boss, trạng thái online real-time & bảng xếp hạng vĩnh viễn.
- `src/app/api/join/route.ts`: API `POST /api/join` gia nhập bang hội.
- `src/app/api/attack/route.ts`: API `POST /api/attack` xử lý đòn trúng (Đỏ 5-20 DMG, Tím 25-40 DMG) & đòn trượt (Boss hồi 5-10 HP).
- `src/app/api/state/route.ts`: API `GET /api/state` polling real-time dữ liệu phòng.
- `src/app/api/reset/route.ts`: API `POST /api/reset` hồi sinh Boss 500 HP.

### 🎨 FRONTEND GIAO DIỆN
- `src/app/page.tsx`: Giao diện chiến đấu đoàn quân, hệ thống điểm tròn 2s & 1s, bắt sự kiện đánh trượt hồi máu, modal README, footer "Created by Nam (24/07/2026)".
- `src/app/globals.css`: Hiệu ứng chém nổ, điểm tím 1s, số hồi máu màu xanh, giao diện Dark Arcade.

---

## 🚀 Chạy Local & Deploy Vercel

```bash
# Cài đặt dependency & chạy local server
npm install
npm run dev
```

Đẩy code lên GitHub:
```bash
git add .
git commit -m "Update V4 Warrior Raid Game"
git push origin main
```
