# Bếp Nhỏ Của Con

Game mô phỏng nấu ăn giáo dục cho bé **8–10 tuổi**, phong cách ấm cúng gia đình Việt Nam, thuyết minh tiếng Việt miền Nam offline bằng giọng Microsoft Neural (`vi-VN-HoaiMyNeural`) và âm thanh bếp núc tổng hợp bằng Web Audio API.

## Tải APK cài trực tiếp trên Android
- Vào trang phát hành mới nhất: https://github.com/thanhsusan/BepNhoCuaCon/releases/latest
- Tải file `BepNhoCuaCon-v1.1.0.apk`, mở file và cho phép cài đặt từ nguồn này (ứng dụng **100% offline**, không xin quyền `INTERNET`).

## Tính năng chính
- **5 món cơm gia đình Việt Nam:** Trứng Chiên Hành Thịt Bằm, Rau Muống Xào Tỏi, Canh Cải Ngọt Thịt Bằm, Đậu Hũ Sốt Cà Chua, Thịt Kho Trứng Cút.
- **2 chế độ chơi:** Luyện Tay Nghề (1 món) và Dọn Mâm Cơm Gia Đình (đủ 3 món với màn hình xem trước mâm cơm gỗ tròn và màn hình chuyển món ấm áp).
- **79 file giọng đọc miền Nam offline** (`public/audio/vi/*.mp3`) kèm phụ đề và nút Loa nghe lại.
- **Tương tác trực quan trên HTML5 Canvas 2D:** rửa rau, vuốt cắt, đập & đánh trứng, vo viên thịt, bóc vỏ trứng cút, đong gia vị `½`/`1 muỗng`, canh 3 mức lửa & tắt bếp an toàn, vá vớt bọt, kéo dọn mâm cơm.
- **Sổ Tay Đầu Bếp Nhí:** mở khoá công thức thật & lưu ý an toàn khi nấu cùng Ba Mẹ ngoài đời, lưu sao và huy hiệu trong `localStorage`.

## Chạy cục bộ trên máy tính
```powershell
npm install
npm run dev
```
Hoặc chạy nhanh bằng `Mo_BepNhoCuaCon.bat`.

## Đóng gói APK Android
```powershell
.\build_all.ps1
```
File APK xuất ra tại `releases\BepNhoCuaCon-v1.1.0.apk`.
