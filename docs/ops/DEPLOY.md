# Triển khai TechStore với Vercel và Supabase

| Thành phần | Demo cá nhân | Vận hành thương mại |
| --- | --- | --- |
| Next.js storefront và admin | Vercel Hobby | Vercel Pro hoặc Enterprise theo điều khoản nền tảng. [Điều khoản Vercel](https://vercel.com/legal/terms) |
| Postgres, Auth và RPC | Supabase Free | Chọn gói theo tải và mục tiêu phục hồi. Pro từ USD 25/tháng, có backup hằng ngày giữ 7 ngày. [Bảng giá Supabase](https://supabase.com/pricing) |

Vercel Pro niêm yết từ USD 20/tháng. Dùng cùng Supabase Pro là khoảng USD 45/tháng trước thuế và chi phí phát sinh. [Bảng giá Vercel](https://vercel.com/pricing)

## 1. Chuẩn bị nguồn triển khai và database

1. Dùng Node.js 22 như CI và chạy `npm ci` trong checkout được phép triển khai. Trước khi dựng bản công khai, xác minh quyền với ảnh demo và loại tệp chưa có quyền khỏi `public/` trong bản phát hành. [Kiểm kê ảnh](LICENSES.md)
2. Tạo project Supabase cho môi trường mục tiêu, chọn vùng gần người dùng. Lưu mật khẩu DB trong kho secrets của đội vận hành. Bật đăng ký và xác minh TOTP trong cấu hình Supabase Auth.
3. Áp dụng migrations từ thư mục gốc. Thay `YOUR_PROJECT_REF` bằng project ref mục tiêu và kiểm tra danh sách thay đổi từ dry run.

```bash
npx supabase login
npx supabase link --project-ref "YOUR_PROJECT_REF"
npx supabase db push --dry-run
npx supabase db push
```

Production dùng migrations và danh mục thật. `supabase/config.toml` chứa hai seed demo cho local và CI. Giữ lệnh production ở dạng `db push` để tránh `--include-seed`. Dùng DB riêng cho staging và chỉ nạp dữ liệu, ảnh có quyền sử dụng ở môi trường đó. Tạo migration mới khi cập nhật schema đã phát hành. [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-push)

## 2. Deploy ứng dụng

1. Nhập kho mã đã rà quyền vào Vercel. Chọn framework Next.js và thư mục gốc `.`.
2. Cấu hình các biến sau theo môi trường. Preview dùng Supabase staging và thông tin tích hợp sandbox. Lấy URL, anon key và service role key từ cấu hình project Supabase.

| Biến | Mục đích |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | URL và anon key công khai cho luồng có RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret ở server cho nghiệp vụ quản trị |
| `NEXT_PUBLIC_SITE_URL` | Origin chính thức dùng trong sitemap và metadata. Deploy lại sau khi đổi. |
| `CRON_SECRET` | Secret ngẫu nhiên cho cron và monitor. Có thể tạo bằng `openssl rand -hex 32`. |
| `VIETQR_BANK_ID` / `VIETQR_ACCOUNT_NO` / `VIETQR_ACCOUNT_NAME` | Tùy chọn VietQR. Xác nhận tài khoản người nhận của cửa hàng trước khi bật. |
| `VNPAY_TMN_CODE` / `VNPAY_SECRET` | Tùy chọn VNPay. Checkout ẩn VNPay khi thiếu credentials. |
| `VNP_URL` | Preview dùng URL và credentials VNPay Sandbox. Production dùng URL và credentials live sau khi thanh toán, IPN và đối soát đã được kiểm tra. |
| `RESEND_API_KEY` / `EMAIL_FROM` | Tùy chọn email. Thiếu key thì email ở trạng thái chờ trong outbox. |
| `SENTRY_DSN` | Tùy chọn thu thập lỗi |
| `GHN_TOKEN` / `GHN_SHOP_ID`, `GHTK_TOKEN` | Tùy chọn tích hợp vận chuyển. Kiểm tra báo giá và tracking sandbox trước khi bật. |
| `ANTHROPIC_API_KEY` hoặc khóa nhà cung cấp trong `.env.assistant.example` | Tùy chọn trợ lý hội thoại. Tìm laptop dùng danh mục và kho của TechStore. |

3. Tạo người dùng đầu tiên trong Supabase Auth rồi thêm UUID vào `admin_users` với role `admin` và `is_active = true`. Đăng nhập tại `/admin/login`, đăng ký và xác minh TOTP.
4. Nhập danh mục, giá và tồn kho thật qua `/admin/products`. Cập nhật nhãn nhu cầu cho laptop và dùng ảnh đúng SKU đã được cấp quyền trước khi xuất bản.
5. Gắn tên miền, cập nhật `NEXT_PUBLIC_SITE_URL` và deploy lại. Kiểm tra `/api/health` trả HTTP 200 với `ok: true`.

Nếu triển khai từ máy hiện tại bằng Vercel CLI, cập nhật CLI trước bằng `npm i -g vercel@latest`.

## 3. Kiểm tra trước khi nhận đơn thật

1. Xác nhận thông tin cửa hàng, kênh liên hệ, chính sách bán hàng, quyền tài sản và nơi lưu dữ liệu khách.
2. Kiểm tra `/`, `/products`, trang sản phẩm, `/robots.txt` và `/sitemap.xml`. Chọn nhu cầu và ngân sách tại `/laptop-finder`, xác nhận kết quả có SKU mua được và đi tiếp qua so sánh hoặc chi tiết sản phẩm.
3. Diễn tập tại staging một đơn giao, một đơn nhận tại cửa hàng và một đơn hủy. Kiểm tra `/track-order` với mã đơn và số điện thoại, tồn mạng, phân bổ nhận tại cửa hàng và bản ghi thanh toán. Chạy giao dịch sandbox với các cổng thanh toán và nhà vận chuyển sẽ bật.
4. Xác nhận health, cảnh báo lỗi, cron, backup và lần khôi phục thử. Lưu credentials cục bộ trong `.env.local` hoặc kho secrets của nền tảng. [Runbook](RUNBOOK.md) · [Staging](STAGING.md) · [Demo](DEMO.md)
