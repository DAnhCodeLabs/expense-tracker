# Quản lý chi tiêu cá nhân và cặp đôi

Ứng dụng web ghi lại thu chi hằng ngày. Dùng một mình với ví cá nhân, và khi có đôi thì mở thêm ví chung để biết ai đã trả gì, ai cần gửi ai bao nhiêu.

![Tổng quan của ví cá nhân](docs/images/tong-quan.png)

![Tổng quan của ví đôi](docs/images/vi-doi.png)

| Giao dịch | Ngân sách |
|---|---|
| ![Trang giao dịch](docs/images/giao-dich.png) | ![Trang ngân sách](docs/images/ngan-sach.png) |
| **Danh mục** | **Xem file Excel** |
| ![Trang danh mục](docs/images/danh-muc.png) | ![Xem trước file Excel](docs/images/xem-excel.png) |

**Đăng nhập**

![Trang đăng nhập](docs/images/dang-nhap.png)

**Trên điện thoại**

<img src="docs/images/dien-thoai.png" alt="Ví cá nhân trên điện thoại" width="220"> <img src="docs/images/dien-thoai-vi-doi.png" alt="Ví đôi trên điện thoại" width="220">

Số liệu trong ảnh là ví dụ.

## Tính năng

- Đăng ký, đăng nhập, đăng xuất, đổi mật khẩu
- Tổng quan: số dư hiện có cộng dồn qua các tháng, biểu đồ thu chi 6 tháng, so với tháng trước, chi vào đâu
- Ví cá nhân và 10 danh mục có sẵn khi tạo tài khoản
- Danh mục: thêm, sửa, chọn biểu tượng, ẩn, xóa
- Giao dịch: ghi, sửa, xóa khoản thu và chi; xem theo tháng; lọc, tìm trong ghi chú; báo khi chi vượt thu
- Ngân sách theo danh mục, tự lặp mỗi tháng: dư thì cộng, vượt thì trừ vào tháng sau; nhắc ở mức 80% và 100%
- Ví đôi: kết nối bằng mã mời, ghi khoản chi chung, tự tính ai cần gửi ai (chia 50/50), ghi nhận đã gửi tiền
- Xem giao dịch của tháng dạng bảng Excel ngay trên web, có dòng tổng cộng, rồi tải file về
- Giao diện tiếng Việt, dùng được trên máy tính, máy tính bảng và điện thoại

## Công nghệ

| Phần | Dùng |
|---|---|
| Giao diện | React, Ant Design, Tailwind CSS, Vite |
| Máy chủ | Node.js, Express, Zod, write-excel-file |
| Cơ sở dữ liệu | MongoDB, Mongoose |
| Kiểm thử | Node test runner, Supertest, Playwright |

## Chạy trên máy

Cần có [Node.js](https://nodejs.org) 22.12 trở lên và [MongoDB](https://www.mongodb.com/try/download/community) Community Server. Lệnh `mongod` phải chạy được trong terminal; nếu không, đặt đường dẫn của nó vào biến môi trường `MONGOD_PATH`.

1. Tải mã nguồn và cài thư viện:

   ```bash
   git clone https://github.com/DAnhCodeLabs/expense-tracker.git
   cd expense-tracker
   npm install
   ```

2. Sao chép `server/.env.example` thành `server/.env`, rồi thay `JWT_SECRET` bằng một chuỗi ngẫu nhiên từ 32 ký tự; để nguyên khóa mẫu thì máy chủ không chạy. Tạo chuỗi bằng lệnh:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Chạy cả MongoDB, máy chủ và giao diện:

   ```bash
   npm run dev
   ```

Mở http://localhost:5173. Dữ liệu MongoDB nằm trong thư mục `.local/db` của dự án.

## Chạy tiếp trên máy khác

Máy đã có sẵn dự án thì kéo bản mới về:

```bash
git pull
npm install
npm run dev
```

Những thứ **không** nằm trên GitHub, mỗi máy có riêng:

- **File `server/.env`:** nếu server báo `JWT_SECRET cần ít nhất 32 ký tự`, tạo khóa mới theo bước 2 ở trên.
- **Dữ liệu:** tài khoản và giao dịch nằm trong `.local/db`. Muốn mang theo thì tắt ứng dụng ở cả hai máy rồi chép cả thư mục này sang. Bản MongoDB ở máy nhận phải bằng hoặc mới hơn. Thư mục này chứa dữ liệu cá nhân, đừng đưa lên GitHub.

## Kiểm thử

Mở terminal thứ hai trong khi `npm run dev` đang chạy:

```bash
npm test
```

Lệnh này chạy toàn bộ test cho API, model và giao diện. Test dùng database riêng tên `expense-tracker-test`, tạo mới khi bắt đầu và xóa khi xong, không đụng tới dữ liệu của ứng dụng. Muốn dùng MongoDB khác thì đặt `TEST_MONGODB_URI`; tên database phải kết thúc bằng `-test`.

Kiểm tra lỗi code bằng `npm run lint`. Mỗi lần đẩy code lên nhánh `main` hoặc mở pull request, GitHub tự chạy lint, build và test máy chủ.

Muốn nhìn tận mắt trình duyệt tự thao tác, dùng `npm run test:xem`.

Phần test giao diện hiện cần Windows và trình duyệt Brave hoặc Edge. Trên hệ điều hành khác, chạy riêng phần máy chủ bằng `npm run test:server`.

## Chạy bản hoàn chỉnh

```bash
npm run build
npm start
```

Máy chủ phục vụ luôn giao diện, mở http://localhost:5000. Khi đưa lên mạng cần có HTTPS vì cookie đăng nhập chỉ gửi qua HTTPS, và đặt `TRUST_PROXY` bằng số proxy đứng trước máy chủ. Thiếu bước này, mọi người dùng bị tính chung một địa chỉ khi giới hạn số lần đăng nhập.

## Cấu trúc

```text
client/                  Giao diện (React)
├── src/
│   ├── main.jsx         Điểm bắt đầu của giao diện
│   ├── App.jsx          Danh sách các trang và đường dẫn
│   ├── index.css        Màu sắc, font chữ, hiệu ứng
│   ├── pages/           Mỗi trang một thư mục
│   │   ├── auth/        Đăng nhập, đăng ký
│   │   ├── couple/      Ví đôi: kết nối, tổng quan, gửi tiền
│   │   ├── home/        Tổng quan
│   │   ├── transactions/  Giao dịch
│   │   ├── excel/       Xem trước file Excel
│   │   ├── budgets/     Ngân sách
│   │   └── categories/  Danh mục
│   ├── components/      Phần giao diện nhiều trang dùng chung
│   └── utils/           Hàm hỗ trợ: gọi API, định dạng tiền
└── tests/               Test trên trình duyệt

server/                  Máy chủ (Express)
├── index.js             Điểm bắt đầu: kết nối database, mở cổng
├── app.js               Ghép các API lại với nhau
├── start-mongodb.js     Bật MongoDB khi chạy trên máy
├── routes/              Các API
├── models/              Khai báo dữ liệu
├── middlewares/         Kiểm tra đăng nhập, giới hạn số lần thử
├── utils/               Hàm hỗ trợ: tính ngân sách, chia tiền, xuất Excel
└── tests/               Test API và dữ liệu

docs/                    Bản thiết kế và ảnh chụp màn hình
```

**Tìm code ở đâu?** Ví dụ trang Ngân sách: giao diện ở `client/src/pages/budgets/`, API ở `server/routes/budgets.js`, dữ liệu ở `server/models/Budget.js`.

Phân tích nghiệp vụ, thiết kế cơ sở dữ liệu và danh sách API: [docs/THIET-KE.md](docs/THIET-KE.md).

Code trong dự án viết đơn giản, dễ hiểu cho người mới học, còn tính năng vẫn làm đủ như sản phẩm chạy thật: xem [Quy tắc viết code](docs/THIET-KE.md#14-quy-tắc-viết-code).

## Vài điểm kỹ thuật

- **Bảo mật đăng nhập:** mật khẩu băm bằng bcrypt, JWT nằm trong cookie `httpOnly`, mỗi thiết bị một phiên đăng nhập hủy được, giới hạn 10 lần thử sai trong 15 phút, áp dụng cả khi nhập mã mời.
- **Phân quyền:** mọi API đụng tới dữ liệu trong ví đều kiểm tra người gọi có phải thành viên của ví không. Người ngoài nhận lỗi 404, nên không biết dữ liệu đó có tồn tại.
- **Ràng buộc ở database:** mỗi người một ví cá nhân và tối đa một ví đôi, không trùng email, không trùng tên danh mục (so sánh kiểu tiếng Việt, không phân biệt hoa thường). Hai yêu cầu gửi cùng lúc cũng không tạo được dữ liệu trùng.
- **Chia tiền:** số cần gửi luôn được tính lại từ toàn bộ khoản chi và lần gửi tiền, không lưu sẵn, nên sửa khoản cũ thì số vẫn đúng.
- **Dễ tiếp cận:** dùng được bằng bàn phím, tôn trọng cài đặt giảm chuyển động, màu biểu đồ phân biệt được với người mù màu.

## Ghi chú

Dự án có sự hỗ trợ của Claude.
