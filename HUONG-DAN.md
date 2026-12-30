# Hán ngữ 246 · HSK 1 và HSK 2

Đây là trang tĩnh, dùng được tại tên miền riêng hoặc đường dẫn dạng `https://ten-ban.github.io/ten-kho/`. Không cần cài Node.js hay chạy lệnh biên dịch.

## Đưa lên GitHub Pages

1. Giải nén tệp ZIP. Mở thư mục chứa `index.html`. Giữ nguyên các thư mục `audio`, `css`, `data`, `fonts`, `images` và `js`.
2. Nếu đang có website, hãy dùng đúng thư mục và nhánh mà GitHub Pages đang xuất bản. Thay `index.html` cũ và đặt các thư mục mới ngay cạnh nó. Không cần xóa tệp cấu hình tên miền `CNAME` nếu đã có.
3. Với **GitHub Desktop**, mở kho đã sao chép về máy. Chép toàn bộ nội dung đã giải nén vào thư mục xuất bản, chọn **Commit** rồi **Push origin**.
4. Với kho mới, mở **Settings → Pages → Build and deployment**. Chọn **Deploy from a branch**, chọn nhánh chứa website, thường là `main`. Chọn `/(root)` nếu `index.html` ở thư mục gốc hoặc `/docs` nếu các tệp nằm trong `docs`. Bấm **Save**.
5. Khi GitHub Pages hoàn tất triển khai, mở liên kết trong **Settings → Pages**. Thử chọn HSK 2, vào Bài đọc, rồi thử Trắc nghiệm → Luyện nghe.

### Nếu tải trực tiếp bằng trình duyệt trên GitHub.com

Có 120 tệp MP3 nên hãy chia thành các lần tải nhỏ. Nếu thay website cũ, nên tải `index.html` ở bước cuối để trang cũ vẫn chạy trong lúc chuẩn bị.

1. Tại thư mục xuất bản, chọn **Add file → Upload files**, kéo các thư mục `css`, `data`, `fonts`, `images`, `js` cùng `LICENSES.txt` vào và lưu thay đổi. Kéo nguyên thư mục để giữ đường dẫn.
2. Nếu chưa có thư mục `audio`, chọn **Add file → Create new file**, nhập tên `audio/README.md`, viết “Âm thanh luyện nghe HSK 1 và HSK 2” rồi chọn **Commit changes**.
3. Mở `audio` trên GitHub, chọn **Add file → Upload files**, kéo nguyên thư mục `hsk1` từ `audio` trên máy vào rồi lưu. Lặp lại với `hsk2`. Mỗi thư mục có 60 tệp MP3.
4. Trở lại thư mục xuất bản, tải `index.html` và lưu. Kiểm tra đường dẫn tương đối của một tệp nghe là `audio/hsk1/bai-01-1.mp3`.

## Thử trên máy

- Nếu mở trực tiếp `index.html` trên máy tính, dùng nút **Chọn thư mục data** và chọn đúng thư mục `data` trong bản vừa giải nén. Chỉ dùng bộ dữ liệu đi kèm mà bạn tin cậy. Tệp được đọc tại máy. Khi dùng trang trên GitHub Pages, dữ liệu tự tải.
- Nếu trình duyệt hạn chế mở tệp cục bộ, có thể mở terminal trong thư mục chứa `index.html`, chạy `python -m http.server 8000 --bind 127.0.0.1` nếu máy có Python, rồi truy cập `http://127.0.0.1:8000/`. Dùng Ctrl+C để dừng.
- Nếu một phần trang bị thiếu sau khi cập nhật, kiểm tra tên thư mục, chữ hoa thường và tải lại trang sau khi GitHub Pages đã cập nhật xong. Nếu chỉ có tệp ZIP trên GitHub, cần giải nén và tải lên các tệp bên trong.

## Cách tải nội dung

- Trang đầu hiển thị HSK 1. Khi chuyển sang HSK 2 hoặc Tất cả, trang lấy thêm `data/hsk2.json`.
- Nội dung giải nghĩa từ trong bài đọc, câu hỏi hội thoại, nhận diện chữ viết và các nhóm nét viết được tải khi cần và lưu tạm trong phiên mở trang.
- Mỗi câu nghe dùng một tệp MP3. Nút nghe phát âm từ vựng và câu riêng sử dụng giọng tiếng Trung của thiết bị.
- Pinyin, chế độ sáng tối, kiểu hiển thị và từ yêu thích vẫn dùng bộ nhớ của trình duyệt. Nhớ giữ nguyên địa chỉ website và trình duyệt để tiếp tục dùng dữ liệu đã lưu.
