# ⚔️ Cả Lớp Đánh Boss - Mini Game Next.js (App Router)

Ứng dụng web game mini tương tác thời gian thực **"Cả lớp đánh boss"** dành cho học sinh, được xây dựng bằng **Next.js 16 (App Router)** và tối ưu hóa để triển khai trên **Vercel**.

---

## 📌 Cấu Trúc Mã Nguồn (Phân Định Frontend & Backend)

### 🔹 BACKEND (API Routes & State Store)
- **`src/app/api/store.ts`**: Bộ lưu trữ trạng thái game tạm thời trong bộ nhớ server (`bossHp`, `bossMaxHp`, `players`, `logs`).
- **`src/app/api/join/route.ts`**: API `POST /api/join` – Đăng ký tên người chơi vào danh sách tham gia.
- **`src/app/api/attack/route.ts`**: API `POST /api/attack` – Xử lý tấn công, random sát thương (5–20 HP), trừ máu boss và ghi nhật ký chiến đấu.
- **`src/app/api/state/route.ts`**: API `GET /api/state` – Trả về trạng thái hiện tại (boss HP, danh sách người chơi, 8 log gần nhất) phục vụ polling.
- **`src/app/api/reset/route.ts`**: API `POST /api/reset` – Khôi phục lại máu boss để chơi lại khi chiến thắng.

### 🎨 FRONTEND (Giao Diện & Tương Tác)
- **`src/app/page.tsx`**: React Client Component (`"use client"`) quản lý màn hình nhập tên, giao diện bàn đấu, polling /api/state mỗi 2 giây, hiệu ứng rung lắc boss, hiệu ứng âm thanh game (Web Audio API), và bảng thông báo chiến thắng.
- **`src/app/globals.css`**: Hệ thống giao diện dark fantasy arcade, hiệu ứng glassmorphism, glowing neons và các keyframe animation.
- **`src/app/layout.tsx`**: Cấu hình font chữ game và metadata tiếng Việt.

---

## 🚀 Chạy Ứng Dụng Ở Local

1. Mở thư mục dự án và cài đặt dependency (nếu chưa):
   ```bash
   npm install
   ```

2. Khởi động môi trường phát triển:
   ```bash
   npm run dev
   ```

3. Mở trình duyệt và truy cập: [http://localhost:3000](http://localhost:3000)

---

## 🌐 Hướng Dẫn Đẩy Code Lên GitHub & Triển Khai Lên Vercel

### Bước 1: Khởi tạo & Đẩy Code Lên GitHub
 Mở terminal tại thư mục dự án (`d:\code\ca-lop-danh-boss`) và chạy các lệnh:
```bash
git init
git add .
git commit -m "Hoan thanh web app Ca lop danh boss"
git branch -M main
git remote add origin https://github.com/<USERNAME>/ca-lop-danh-boss.git
git push -u origin main
```
*(Thay `<USERNAME>` bằng tên tài khoản GitHub của bạn)*

### Bước 2: Deploy Lên Vercel
1. Đăng nhập vào [Vercel](https://vercel.com).
2. Nhấn nút **"Add New..."** ➔ chọn **"Project"**.
3. Chọn kho lưu trữ **`ca-lop-danh-boss`** từ danh sách GitHub repositories của bạn và bấm **Import**.
4. Giữ nguyên các thiết lập mặc định (Framework Preset: **Next.js**).
5. Nhấn **Deploy**. Sau khoảng 1 phút, dự án của bạn sẽ có URL dạng `https://ca-lop-danh-boss.vercel.app` để cả lớp cùng tham gia!
