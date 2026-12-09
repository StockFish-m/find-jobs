# 🕵️‍♂️ Facebook Group Tech Intern & Fresher Job Scraper

Công cụ tự động quét các nhóm tuyển dụng IT trên Facebook bằng Playwright, lọc thông minh theo cấp độ **Intern / Fresher** cho **mọi vị trí công nghệ** (Java, Web, Mobile, .NET, Python, C/C++, Embedded, Tester/QA, DevOps, AI/Data, Security, BA, UI/UX...), xuất báo cáo Markdown và gửi thông báo Windows Toast Notification.

---

## ✨ Tính năng chính

- **Quét theo thứ tự bài đăng mới nhất (`CHRONOLOGICAL`)**: Đảm bảo không bỏ sót bài mới đăng, tự động bấm *"Xem thêm"* để lấy toàn bộ nội dung JD.
- **Lọc thông minh theo Khối vị trí (Job Section Chunking)**:
  - Chấp nhận mọi vị trí thuộc ngành Công nghệ thông tin / Kỹ thuật phần mềm ở mức **Intern / Thực tập sinh / Fresher / No-exp / 0–1 năm KN**.
  - Tự động phân tách bài đăng nhiều vị trí để loại bỏ các tin tuyển Senior / Middle / yêu cầu kinh nghiệm cao mà vẫn giữ lại bài có kèm vị trí Intern/Fresher.
  - Tự động loại bỏ bài hỏi đáp của sinh viên, bài tự đi xin việc và các tin phi kỹ thuật (Sales, Marketing, HR, Học bổng...).
- **Dừng cuộn thông minh & Lưu phiên đăng nhập**: Ghi nhớ các bài đã xem (`seen_posts.json`) để tăng tốc độ quét và tự động làm mới cookie đăng nhập (`session.json`).
- **Giao diện quản trị Web Dashboard**: Xem danh sách job, cấu hình từ khóa/nhóm, chạy scraper trực tiếp và quản lý lịch trình trên trình duyệt (`http://localhost:3088`).

---

## 🛠️ Cài đặt và sử dụng

### 1. Cài đặt thư viện
```bash
npm install
npx playwright install chromium
```

### 2. Đăng nhập Facebook lần đầu (`session.json`)
Để lưu phiên đăng nhập tránh bị Facebook chặn khi quét tự động:
```bash
npm run login
```
1. Trình duyệt Chromium sẽ mở ra trang Facebook.
2. Đăng nhập vào tài khoản Facebook của bạn và chờ trang chủ tải xong hoàn toàn.
3. Quay lại cửa sổ Terminal và nhấn **[ENTER]** để lưu phiên đăng nhập vào `session.json`.

### 3. Chạy quét dữ liệu thủ công
```bash
npm run scrape
```
- Kết quả sẽ được lưu vào `jobs_db.json` và tự động tạo báo cáo tại `Intern_Jobs.md`.
- Nếu có tin tuyển dụng mới phù hợp, thông báo **Windows Toast Notification** sẽ hiện ở góc màn hình.
- Nhật ký chạy được ghi vào `scraper_log.txt`.

### 4. Mở Web Dashboard (Tùy chọn)
```bash
npm start
```
Truy cập `http://localhost:3088` để xem việc làm đã quét, chỉnh sửa `config.json`, theo dõi log theo thời gian thực và cài đặt lịch chạy tự động.

---

## ⏰ Cấu hình chạy tự động hàng ngày trên Windows

Sử dụng **Windows Task Scheduler** để chạy file `run.bat` mỗi ngày:

```cmd
schtasks /create /tn "FB_Job_Scraper" /tr "\"<đường-dẫn-thư-mục>\run.bat\"" /sc daily /st 18:00 /f
```

Hoặc cấu hình thủ công trong **Task Scheduler** → **Create Basic Task** → chọn lịch **Daily** → **Start a program** → trỏ tới file `run.bat`.
