# TechStore · Bàn giao bản dùng thử cho cửa hàng laptop

## Sản phẩm

Cửa hàng laptop độc lập có thể đưa người mua từ một nhu cầu và ngân sách tối đa tới SKU còn hàng, rồi để khách mở cấu hình hoặc đối chiếu các máy cạnh nhau. Đây là luồng tự phục vụ trước khi khách phải đọc nhiều trang cấu hình hoặc hỏi nhân viên. Phạm vi bản này là catalog, so sánh, thanh toán và khôi phục dữ liệu. [Nghiên cứu thị trường và kế hoạch pilot](PRODUCT_MARKET_BRIEF.md)

| Hành trình | Trước | Sau |
| --- | --- | --- |
| Chọn máy | Lọc mức giá thấp nhất và tồn kho tổng của cả mẫu. Hai điều kiện có thể đúng trên hai SKU khác nhau. | `/laptop-finder` yêu cầu một SKU đang bán, còn hàng sau đặt giữ và có giá nằm trong trần. Chọn SKU có giá thấp nhất cho mỗi mẫu, xếp theo giá và trả tối đa 4 máy. |
| Đối chiếu | Trang so sánh dùng ảnh chụp dữ liệu trong trình duyệt. | `/compare` đọc catalog hiện tại, xếp thông số chung thành hàng, có chế độ chỉ hiện thông số khác nhau và đường dẫn chia sẻ độc lập với danh sách đã lưu. |
| Quyết định mua | Trang chi tiết mặc định chọn phiên bản đầu tiên. Card catalog hiển thị điểm sao cố định và popup voucher tự mở với đồng hồ đếm không dựa vào dữ liệu. | Đường dẫn tư vấn và so sánh mở đúng phiên bản đã báo giá. Đã bỏ điểm sao cố định và popup voucher. Giá và tồn kho tiếp tục được kiểm tra qua luồng thêm giỏ và checkout. |
| Thanh toán và trả hàng | Chữ ký VNPay sai đặc tả 2.1.0. Luồng duyệt trả có thể gọi hoàn tiền trước khi database xác thực yêu cầu. | Ký HMAC-SHA512 và kiểm tra merchant, số tiền trong callback. Nhân viên đối soát trên cổng merchant rồi ghi nhận giao dịch hoàn đã thực hiện. |
| Phục hồi | Dump mặc định chỉ có schema. Workflow có nhánh tải tệp chưa mã hóa. | Dump roles, schema và dữ liệu, mã hóa AES-256 và tải artifact sau khi khôi phục thử vào môi trường Supabase riêng. |

## Bắt đầu sử dụng

1. Dùng Node.js 22 và chạy `npm ci`. Khởi động Docker rồi chạy `npx supabase start` cho môi trường phát triển. Điền URL và khóa local từ `npx supabase status` vào bản sao `.env.example` tại `.env.local`. [Hướng dẫn local](../README.md)
2. Chạy `npm run dev` và mở `http://localhost:3000/laptop-finder`. Chọn **Học tập**, nhập **100000000**, mở kết quả và xác nhận SKU ở trang chi tiết. Nhập **1** để kiểm tra trạng thái hết lựa chọn.
3. Mở `/compare?slugs=macbook-air-m3,dell-xps-13` trong cửa sổ riêng tư. Thử **Chỉ hiện thông số khác biệt**, mở phiên bản báo giá và sao chép đường dẫn. Dữ liệu seed mặc định có ít laptop cùng nhãn nên có thể chỉ thấy một mẫu trong công cụ tìm kiếm.
4. Khi chuẩn bị dữ liệu thật, vào **Admin → Sản phẩm → chỉnh sửa laptop**, cập nhật nhãn nhu cầu, SKU, giá, tồn kho và thông số. Nhãn do cửa hàng xác nhận. Công cụ tính theo giá máy và tồn tổng hợp, phí vận chuyển và tồn tại điểm nhận được xác nhận riêng trong luồng mua.
5. Áp dụng migration `202609230009_laptop_finder.sql` vào staging trước khi phát hành ứng dụng. Rà soát quyền sử dụng ảnh và mã, dùng dữ liệu có quyền, diễn tập đơn giao và nhận tại cửa hàng, sau đó hoàn thành các bước xác minh vận hành. [Triển khai](ops/DEPLOY.md) · [Backup và khôi phục](ops/BACKUP.md) · [Giấy phép và ảnh](ops/LICENSES.md)

## Bằng chứng hiệu năng

Chạy `node scripts/benchmark-laptop-finder.mjs` với `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` của Supabase local đã nạp seed. Hai đường đọc phải trả cùng shortlist trong từng lượt. Baseline ghép catalog, biến thể, và tồn khả dụng qua các API hiện có. Hai truy vấn SKU của từng mẫu chạy song song. Sau 5 lượt làm nóng, mỗi đường chạy 50 mẫu cặp, luân phiên thứ tự.

| Chỉ số | Baseline | RPC tìm laptop |
| --- | ---: | ---: |
| Lượt gọi PostgREST trên ca văn phòng có 1 mẫu | 3 | 1 |
| p50 | 5,43 ms | 3,47 ms |
| p95 | 7,83 ms | 5,71 ms |

Mức giảm trong ca đo là khoảng **36% p50** và **27% p95**. Số liệu gồm HTTP loopback tới PostgREST. Chưa có đo tải catalog thương mại, Core Web Vitals thực địa hoặc dữ liệu về thời gian chọn máy của người dùng.

## Kiểm chứng

| Cổng kiểm tra | Kết quả |
| --- | --- |
| Next.js 16.4.5 | Production build, TypeScript và ESLint đạt. ESLint còn 4 cảnh báo có sẵn. Vitest tăng từ **674** lên **696** ca đạt, 2 ca Jev live được bỏ qua do cấu hình. |
| PostgreSQL 17 local | **342/342** qua 40 tệp, gồm 8 kiểm thử Finder với vai trò `anon`. Fixture giỏ bỏ dở được sửa để đối chiếu cả hai lần nhắc dù chúng có cùng timestamp. |
| Trình duyệt | **75/75** ca trên production build với Supabase local. Gồm 52 ca storefront desktop và mobile, 18 ca admin có MFA và 5 ca assistant ở chế độ thiếu model key. Đã kiểm tra thêm Finder → Compare với hai mẫu có cùng nhãn trong một fixture local được hoàn tác. Dùng Chrome cài sẵn vì Chromium đi kèm Playwright trên máy này không chạy callback animation để mở nội dung streaming. |
| Dependency production | **12 → 5** cảnh báo trong `npm audit --omit=dev`. Mức nghiêm trọng **2 → 0** và mức cao **5 → 0**. Năm cảnh báo mức vừa thuộc chuỗi công cụ build của Sentry. [Khuyến cáo và bản vá Next.js](https://nextjs.org/blog/november-2026-security-release) |
| Kiểm tra cấu hình | Schema contract cho vai trò public, kiểm tra secret hygiene và kiểm tra tính nhất quán của lớp agent/MCP đều đạt. |

Diễn tập backup đã xuất, mã hóa và khôi phục **120 sản phẩm và 3 đơn hàng** từ Supabase local sang một instance trống. Bản sao dùng CLI 2.120.0 và khôi phục với cron tắt. Kiểm thử GnuPG cũng từ chối passphrase sai và tệp bị cắt. Bước upload GitHub Actions, Storage và kết nối Session pooler cloud cần được chạy ở staging.

### Diễn tập staging

- Checkout mobile tạo đơn COD nhận tại cửa hàng, tra cứu được và hủy thành công. Kiểm tra trực tiếp Postgres xác nhận cả trạng thái hủy và việc giải phóng giữ hàng tại chi nhánh.
- Build thử từ tập nguồn loại **117 ảnh demo** theo `.vercelignore`. Preview chạy local trả health DB 200, gắn `noindex`, và trả 403 cho ghi checkout, cron và callback VNPay khi ở chế độ chỉ đọc.
- Kiểm thử cấu hình xác nhận Preview chỉ dùng VNPay Sandbox và production từ chối URL Sandbox. Cần merchant Sandbox thật để diễn tập giao dịch và IPN.
- Việc triển khai cloud đang chờ xác thực Vercel và Supabase, rồi xác nhận Preview dùng project staging riêng. [Checklist staging](ops/STAGING.md)

## Tiêu chí đánh giá

Điểm là tự đánh giá kỹ thuật dựa trên các luồng đã có, baseline và các kiểm thử bên dưới. Điểm thương mại cần được cập nhật sau pilot.

| Hạng mục | Trước | Sau | Căn cứ |
| --- | ---: | ---: | --- |
| Giá trị thực tế / 20 | 13 | 16 | Từ lọc sản phẩm tới quyết định có thể mua đúng SKU. Cần đo tỷ lệ tự hoàn thành và phút tư vấn tiết kiệm. |
| Tính năng và khác biệt / 20 | 12 | 16 | Kết hợp trần giá, tồn trên cùng SKU, so sánh có liên kết chia sẻ. Phụ thuộc độ phủ nhãn và thông số. |
| UI/UX / 15 | 10 | 12 | Trang chuyên dụng hỗ trợ bàn phím, có trạng thái chờ, rỗng, lỗi và bố cục responsive. Cần thử với người mua thật. |
| Hiệu năng / 10 | 6 | 8 | Đo p50, p95 và lượt gọi với output tương đương trên mẫu local. Cần thêm catalog lớn và số liệu trình duyệt production. |
| Kiến trúc và mã / 10 | 8 | 9 | Dùng lại RLS, catalog, lựa chọn biến thể và analytics. Tách kiểm thử parse, SQL và trình duyệt. |
| Bảo mật và riêng tư / 10 | 5 | 8 | Chặn hoàn tiền trước xác thực, sửa chữ ký, loại SKU soft-delete khỏi chi tiết, kiểm tra quyền public và bảo vệ backup. Còn gate merchant sandbox và cảnh báo dependency mức vừa. |
| Độ ổn định / 10 | 7 | 8 | Có kiểm thử phân biệt hết hàng, SKU xóa, đúng ngân sách, và đối soát. Cần smoke staging và khôi phục định kỳ. |
| Triển khai và thương mại / 5 | 3 | 4 | Có hướng dẫn triển khai, kế hoạch quyền ảnh, kịch bản ROI và pilot. Chưa có nhà bán lẻ trả tiền. |
| **Tổng / 100** | **64** | **81** | Mục tiêu **90** cần thêm bằng chứng vận hành và thị trường. |

## Quyết định và giới hạn thương mại

- Giữ Next.js App Router và Supabase Postgres. Truy vấn SQL `LATERAL` chọn mức giá thấp nhất trên các biến thể đủ điều kiện, với RLS của vai trò gọi. Dùng lại Next Form, analytics first-party và định tuyến chi tiết sản phẩm. Không phát sinh chi phí suy luận hoặc dịch vụ bổ sung cho Finder. [PostgreSQL](https://www.postgresql.org/docs/current/queries-table-expressions.html)
- Giá triển khai **1.000 USD** là giả thuyết kiểm chứng với một cửa hàng. Trong ví dụ lãi đóng góp **25 USD mỗi đơn** và hạ tầng **45 USD mỗi tháng**, cần **62 đơn hoàn tất tăng thêm mỗi năm** để bù chi phí triển khai và hạ tầng. Cần báo giá được chấp nhận hoặc đo hiệu quả từ pilot để xác nhận giá trị.
- Cần xác nhận quyền ảnh demo trước khi xuất bản, đối soát giao dịch hoàn VNPay cũ từng ghi `mock_recorded`, và chạy cổng VNPay merchant sandbox với credentials hợp lệ. Phạm vi bàn giao là thay đổi mã và kiểm chứng local. [Checklist triển khai](ops/DEPLOY.md)
