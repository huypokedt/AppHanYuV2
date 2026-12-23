# Hanzi Desk 1.0

Ứng dụng học tiếng Trung cá nhân, ưu tiên offline, không cần backend.

## Chạy thử
Mở `index.html` bằng trình duyệt. Các chức năng quản lý từ vựng, flashcard, quiz và sao lưu hoạt động trên trình duyệt hiện đại.

## Đưa lên GitHub Pages
1. Tạo repository GitHub (Public).
2. Upload toàn bộ nội dung thư mục này vào thư mục gốc repository.
3. Đảm bảo `index.html` nằm ngay thư mục gốc.
4. Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.
5. Mở URL Pages. Service Worker/PWA chỉ hoạt động trên HTTPS hoặc localhost.

## Chức năng
- Thêm, sửa, xóa, tìm kiếm từ vựng.
- Tạo bài học, gán bài cho từ và lọc thư viện theo bài.
- Trạng thái đã ghi nhớ / cần ôn.
- Flashcard lật thẻ.
- Phát âm chữ Hán bằng giọng đọc tiếng Trung của trình duyệt; dùng Space để lật thẻ, phím mũi tên để chuyển thẻ.
- Lọc flashcard theo bài học và chỉ ôn các từ chưa ghi nhớ.
- Tự tạo bài đọc, gắn bài học, nghe phát âm tiếng Trung và ghi âm để nghe lại khi luyện nói.
- Chuyển giao diện sáng/tối trong mục Cài đặt; lựa chọn được lưu trên thiết bị.
- Chọn phạm vi bài học hoặc toàn bộ từ vựng khi làm quiz.
- Quiz tối đa 15 câu, chọn toàn bộ từ vựng hoặc theo bài học: Trung → Việt, nghe → Việt, Việt → Trung, kết hợp; sau mỗi câu hiện chữ Hán, pinyin và nghĩa.
- Sao lưu/khôi phục JSON.
- Nhập/xuất CSV UTF-8, mở được bằng Excel; nhập workbook `.xlsx` có các cột Tiếng Hán, Pinyin, Nghĩa Tiếng Việt (đọc các sheet trong workbook và bỏ qua từ trùng).
- Cache tài nguyên để sử dụng offline sau lần tải đầu trên cùng trình duyệt/thiết bị.

## Lưu ý dữ liệu
Dữ liệu lưu trong LocalStorage của trình duyệt và chỉ có trên thiết bị/trình duyệt hiện tại. Hãy sao lưu JSON định kỳ. Nếu xóa dữ liệu trình duyệt, dữ liệu ứng dụng có thể mất. GitHub Pages không đồng bộ dữ liệu giữa các thiết bị.
Các đoạn bài đọc được sao lưu cùng dữ liệu ứng dụng. Âm thanh luyện nói chỉ tồn tại tạm trên trang; cần quyền micro và HTTPS hoặc localhost để ghi âm.

## Nhập Excel
Chọn `Nhập file Excel (.xlsx)` hoặc chọn file `.xlsx` tại mục nhập CSV. Workbook cần có các cột `Tiếng Hán`, `Pinyin`, `Nghĩa Tiếng Việt`. Chọn một hoặc nhiều sheet để nhập; tên sheet trở thành tên bài học, từ trùng trong cùng bài được bỏ qua.

## Nhập CSV
Nên dùng file CSV được xuất từ ứng dụng để đảm bảo đúng các cột: `hanzi,pinyin,meaning,lesson,example,known`.
