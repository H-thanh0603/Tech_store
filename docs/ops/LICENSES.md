# Giấy phép mã nguồn và tài sản

## Mã nguồn và thư viện

Kho mã hiện chưa có `LICENSE` ở thư mục gốc. Chủ sở hữu cần xác nhận các quyền sử dụng, chuyển giao và phân phối trước khi bán bản sao hoặc bàn giao mã cho một đơn vị khác. [Hướng dẫn giấy phép kho mã](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)

Kết quả kiểm kê lịch sử ngày 2026-09-22 bằng `license-checker` trên production deps:

- Không có GPL/AGPL trong dependency graph production.
- Ngoại lệ duy nhất: `@img/sharp-libvips-*` (LGPL-3.0-or-later) — native
  image lib đi kèm `sharp`. Dùng dưới dạng shared library liên kết động
  (không sửa source, không static-link vào app), đúng với điều khoản LGPL
  cho phép dùng trong phần mềm proprietary.
- Chạy lại `npx license-checker --production --summary` trên lockfile của bản chuẩn bị phát hành và rà điều kiện phân phối của các mục có ngoại lệ.

## Ảnh demo trong `public/`

| Nhóm | Căn cứ và việc cần xác minh |
| --- | --- |
| `public/product-images/cellphones/` | 100 ảnh tải từ nguồn của CellphoneS. CSV ghi lại nguồn. Quyền sử dụng thương mại chưa được xác minh. [CSV nguồn](../../supabase/seeds/cellphones-products.sources.csv) |
| `public/product-images/real/` | 17 tệp ảnh demo. Script nêu các ảnh ứng viên Wikimedia Commons, trong đó có ảnh khác model với SKU demo. Cần xác định ảnh thực tế đã lưu, kiểm tra đúng model, trang nguồn, tác giả, quyền và ghi công theo từng tệp. [Script nguồn](../../scripts/download-real-product-images.py) · [Quy định tái sử dụng Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) |

Next.js phục vụ trực tiếp tệp trong `public/`, kể cả khi DB production không có hàng demo. Tạo bản build thương mại từ nguồn đã được rà quyền, loại ảnh chưa được cấp quyền khỏi `public/` trong bản phát hành và xác nhận lại URL trực tiếp sau deploy. Nạp danh mục thật cùng ảnh do nhà bán lẻ sở hữu hoặc được cấp quyền rõ ràng. [Next.js public folder](https://nextjs.org/docs/app/api-reference/file-conventions/public-folder) · [Hướng dẫn deploy](DEPLOY.md)
