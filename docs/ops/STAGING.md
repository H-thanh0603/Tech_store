# Staging — tách preview khỏi DB production (OPS-003)

## Vấn đề

Nếu Vercel Preview dùng Supabase production, thao tác thử checkout, duyệt
trả hàng hoặc chỉnh tồn kho có thể làm thay đổi đơn và kho thật. Kiểm tra
project Supabase của từng scope trước khi cho phép ghi.

## Hai lớp bảo vệ

### Lớp 1 — Guard chỉ-đọc (đã có trong code)

`proxy.ts` chặn yêu cầu ghi và các tuyến vận hành `/api/cron/*`, `/api/vnpay/*`
khi `VERCEL_ENV=preview`. Các tuyến vận hành có thể cập nhật dữ liệu qua GET.
Preview đọc vẫn tải storefront và catalog. Test: `tests/security/preview-guard.test.ts`.

Khi Preview đã dùng Supabase riêng, giới hạn quyền truy cập deployment cho đội
kiểm thử rồi bật `ALLOW_PREVIEW_WRITES=1` trong scope Preview của nhánh staging.

### Lớp 2 — Supabase project riêng cho staging

Guard chỉ là vòng đai; đúng nghĩa staging cần data riêng:

1. **Tạo project Supabase thứ 2**: supabase.com/dashboard → New project →
   đặt tên `techstore-staging` → cùng region với prod (sin1).
2. **Apply schema**: từ repo root:

   ```bash
   supabase login
   supabase link --project-ref <STAGING_REF>
   supabase db push --dry-run
   supabase db push
   ```

   Nạp SKU hướng dẫn mà cửa hàng đã duyệt cùng ảnh có quyền sử dụng. File
   `.vercelignore` loại các thư mục ảnh demo chưa xác minh khi triển khai.

3. **Tạo Vercel env scope Preview**: Project → Settings → Environment
   Variables, thêm cho scope **Preview** (không đè Production):

   | Biến | Giá trị |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL project staging |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key staging |
   | `SUPABASE_SERVICE_ROLE_KEY` | service key staging |
   | `CRON_SECRET` | giá trị khác prod (không dùng chung) |
   | `ALLOW_PREVIEW_WRITES` | `1` — preview được ghi tự do vào staging DB |
   | `VNP_URL` | URL VNPay Sandbox và thông tin merchant Sandbox khi diễn tập thanh toán |

   Giữ nguyên biến của Production scope trỏ tới project prod.

4. **Verify**: mở preview deployment của một PR bất kỳ → thêm hàng vào giỏ →
   checkout → đơn phải xuất hiện trong **staging** project, không thấy trong
   prod. Vào `/api/health?check=db` của preview xem latency — nó đang query
   project staging.

5. **Backup thử** bằng kết nối Session pooler của staging và passphrase chỉ
   dùng cho staging. Thiết lập cấu hình chạy riêng với các secrets production.

## Checklist deploy sau khi có staging

- [ ] Prod env ở Vercel trỏ Supabase prod, Preview env trỏ staging.
- [ ] `CRON_SECRET` khác nhau giữa prod và staging (guard `monitor.yml` chỉ
      ping prod qua `PROD_BASE_URL`, không đụng staging).
- [ ] Diễn tập dump, mã hóa, restore và kiểm tra artifact ở staging trước khi bật lịch production.
- [ ] Xoá `ALLOW_PREVIEW_WRITES` khỏi **Production** env nếu từng đặt nhầm.
