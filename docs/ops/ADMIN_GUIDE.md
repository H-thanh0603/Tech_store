# Admin Guide — TechStore

- Login: `/admin/login` bằng Supabase Auth + dòng active trong `admin_users`. Mọi Admin/Manager/Staff bắt buộc TOTP AAL2 (`/admin/mfa/*`).
- Dashboard `/admin`: KPI + đơn gần đây + cảnh báo tồn kho.
- Products `/admin/products`: tạo/sửa/archive, bulk giá/tồn (`202609010001`), CSV import `/admin/products/import`, 5 ảnh/sản phẩm. Không xóa cứng SP đã bán (trigger `chk_block_product_delete`).
- Đơn tại `/admin/orders/[code]` có trạng thái, xác nhận thanh toán và ghi chú nội bộ. Khi xử lý trả hàng VNPay, kiểm tra giao dịch và hoàn tiền trên cổng merchant. Sau khi cổng báo thành công, ghi số tiền đã hoàn và mã giao dịch hoàn khi duyệt. Kiểm tra lịch sử cổng trước khi thử lại yêu cầu hoàn.
- Coupons `/admin/coupons`, Customers, Content, Audit export `/api/admin/audit/export`.
- Seed local: `npm run admin:seed` (mặc định `admin@techstore.local`).
