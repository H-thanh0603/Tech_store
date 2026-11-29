# Sao lưu và khôi phục TechStore

1. Đặt `SUPABASE_DB_URL` bằng URL Session pooler. Đặt `BACKUP_PASSPHRASE` trong GitHub Secrets và giữ một bản trong trình quản lý mật khẩu. Workflow báo lỗi trước khi tạo bản sao nếu thiếu passphrase.
2. Workflow **Backup** chạy hằng ngày lúc 03:00 UTC. Nó xuất roles, schema và dữ liệu, mã hóa AES-256 bằng GnuPG, khôi phục vào Supabase tạm và kiểm tra số dòng ở bốn bảng chính trước khi lưu artifact 30 ngày. `SUPABASE_SERVICE_ROLE_KEY` bật thêm bản sao trong bucket `backups`.
3. Mục tiêu RPO là 24 giờ, phụ thuộc lần chạy gần nhất thành công. Bản sao logic áp dụng cho cơ sở dữ liệu production. Khôi phục tệp ảnh từ nguồn lưu trữ riêng và dùng tài liệu Supabase để thiết lập lại cấu hình Auth, các tích hợp và lịch sử migration nếu cần. [Hướng dẫn khôi phục của Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

## Khôi phục vào một dự án Supabase mới

1. Tải `backup.sql.gz.gpg` từ artifact của lần chạy thành công. Có thể dùng `db-YYYY-MM-DD.sql.gz.gpg` từ Storage. Đặt `RESTORE_DB_URL` trỏ đến dự án Supabase trống dùng riêng cho khôi phục và bật các extension nguồn sử dụng.
2. Chạy lệnh dưới đây từ thư mục làm việc riêng. GnuPG yêu cầu passphrase. Lệnh xác minh và giải mã toàn bộ tệp trước khi chạy SQL trong một giao dịch.

   ```bash
   (
     set -euo pipefail
     umask 077
     restore_file=$(mktemp)
     trap 'rm -f -- "$restore_file"' EXIT
     gpg --decrypt backup.sql.gz.gpg | gunzip -c > "$restore_file"
     psql -X "$RESTORE_DB_URL" --single-transaction --set ON_ERROR_STOP=1 --file "$restore_file"
   )
   ```

3. Đối chiếu tổng số sản phẩm, đơn, khách hàng và đánh giá với log của lần sao lưu. Kiểm tra quyền truy cập các RPC và chạy smoke test storefront trước khi chuyển lưu lượng.

Các artifact `.sql.gz.enc` và `.sql.gz` từ workflow cũ chỉ chứa schema. Dùng chúng để tham khảo cấu trúc hoặc lấy bản sao chứa dữ liệu qua Supabase khi cần phục hồi từ thời điểm cũ hơn.
