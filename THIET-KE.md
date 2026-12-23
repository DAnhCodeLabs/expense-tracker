# Phân tích thiết kế hệ thống: Quản lý chi tiêu cá nhân và cặp đôi

Trạng thái: **đã duyệt** · Ngày: 23/12/2026 · Công nghệ: React, Ant Design, Tailwind CSS, Node.js, Express, MongoDB

## 1. Mục tiêu

Ứng dụng web giúp một người ghi lại thu chi hằng ngày, biết tiền đi đâu và biết khi nào sắp tiêu quá ngân sách. Khi có người yêu, hai người có thêm một ví chung để cùng theo dõi khoản chi chung và biết ai cần gửi ai bao nhiêu.

## 2. Khảo sát mã nguồn mở

Đã đọc trực tiếp mô hình dữ liệu của 5 repo dưới đây, và phần xử lý (controller) của 4 repo MERN.

| Repo | Giấy phép | Học được gì |
|---|---|---|
| [bradtraversy/expense-tracker-mern](https://github.com/bradtraversy/expense-tracker-mern) | Không có | Một bảng giao dịch duy nhất, rất gọn. Chưa có đăng nhập, danh mục, chức năng sửa |
| [shamahoque/mern-expense-tracker](https://github.com/shamahoque/mern-expense-tracker) | MIT | Lọc theo khoảng ngày, thống kê bằng MongoDB aggregation. Chỉ có khoản chi |
| [NhanPhamThanh-IT/MERN-Fullstack-Expense-Tracker](https://github.com/NhanPhamThanh-IT/MERN-Fullstack-Expense-Tracker) | MIT | Có dashboard và xuất Excel. Tách thu và chi thành hai bảng nên code bị lặp đôi |
| [maciekt07/ExpenseTracker](https://github.com/maciekt07/ExpenseTracker) | MIT | Gộp thu và chi vào một bảng bằng trường `type`. Có kiểm tra chủ sở hữu khi sửa, xóa |
| [actualbudget/actual](https://github.com/actualbudget/actual) | MIT | Sản phẩm lớn (31.000 sao). Tiền lưu bằng số nguyên, danh mục là bảng riêng |

Xem thêm mô hình dữ liệu của [mayswind/ezbookkeeping](https://github.com/mayswind/ezbookkeeping) (MIT): tiền cũng là số nguyên, danh mục có thể ẩn thay vì xóa.

Về chi tiêu chung: [ninidas/cowallet](https://github.com/ninidas/cowallet) (AGPL-3.0) mời người yêu bằng link riêng, tách dữ liệu từng cặp và giữ ngân sách cá nhân riêng tư. [spliit-app/spliit](https://github.com/spliit-app/spliit) ghi rõ ai trả từng khoản và đánh dấu khoản hoàn tiền.

### Lỗi gặp trong các repo và cách mình tránh

| Vấn đề | Thấy ở | Cách làm của mình |
|---|---|---|
| Xóa khoản chi chỉ theo `id`, không kiểm tra chủ sở hữu, nên người này có thể xóa dữ liệu người khác | NhanPhamThanh-IT | Luôn kiểm tra người dùng có trong ví, và chỉ người ghi mới được sửa, xóa |
| Ghi thẳng `req.body` vào database, người dùng có thể sửa cả trường không được phép | shamahoque, maciekt07 | Chỉ nhận các trường đã khai báo bằng Zod |
| Mật khẩu băm bằng SHA-1 | shamahoque | Dùng bcrypt |
| Tính tháng bằng `$lt` ngày cuối tháng nên bỏ sót ngày cuối | shamahoque | Lọc từ ngày đầu tháng này đến trước ngày đầu tháng sau |
| Lưu token đăng nhập trong `localStorage`, dễ bị đánh cắp nếu trang dính XSS | NhanPhamThanh-IT | Dùng cookie `httpOnly` |

> Bản thiết kế chỉ tham khảo ý tưởng. Không chép code từ repo không có giấy phép.

## 3. Phạm vi

Ứng dụng có hai loại ví:

| | Ví cá nhân | Ví đôi |
|---|---|---|
| Có khi nào | Tự có khi đăng ký | Khi người dùng chủ động kết nối |
| Ai thấy | Chỉ mình chủ ví | Cả hai người |
| Ghi gì | Thu và chi | Chỉ khoản chi chung |
| Ngân sách | Có | Có |
| Chia tiền | Không | Có, 50/50 |

**Phiên bản 1**

1. Đăng ký, đăng nhập, đăng xuất
2. Thêm, sửa, xóa, xem khoản thu và chi
3. Lọc theo tháng, loại, danh mục, từ khóa; có phân trang
4. Danh mục có sẵn, và tự tạo thêm được
5. Đặt ngân sách tháng cho từng danh mục, cảnh báo khi đạt 80% và 100%
6. Tổng quan: tổng thu, tổng chi, chênh lệch, biểu đồ
7. Tải Excel
8. Kết nối người yêu bằng mã mời, rời ví đôi
9. Tính ai cần gửi ai bao nhiêu, ghi nhận đã thanh toán

**Để sau:** quên mật khẩu, chia theo tỉ lệ khác 50/50, thông báo, mục tiêu tiết kiệm chung, giao dịch định kỳ, đa tiền tệ, ảnh hóa đơn, liên kết ngân hàng.

## 4. Tác nhân và chức năng

```mermaid
flowchart LR
  K([Khách]) --> A[Đăng ký, đăng nhập]
  U([Người dùng]) --> C[Giao dịch]
  U --> D[Danh mục]
  U --> E[Ngân sách]
  U --> F[Tổng quan, tải Excel]
  U --> G[Kết nối người yêu]
  P([Thành viên ví đôi]) --> H[Xem khoản chi chung]
  P --> I[Thanh toán]
  P --> J[Rời ví đôi]
```

Thành viên ví đôi cũng là người dùng, nên vẫn có đủ các chức năng cá nhân. Phiên bản 1 không có vai trò admin.

## 5. Quy tắc nghiệp vụ

**Ví và quyền**

| Mã | Quy tắc |
|---|---|
| QT1 | Chỉ thành viên của ví mới xem và ghi được dữ liệu trong ví |
| QT2 | Mỗi người có đúng 1 ví cá nhân và tối đa 1 ví đôi |
| QT3 | Ví đôi có tối đa 2 người. Mã mời dùng một lần |
| QT4 | Ai ghi giao dịch hoặc khoản thanh toán nào thì chỉ người đó sửa, xóa |
| QT5 | Không mời người mới vào ví đôi cũ, để họ không thấy lịch sử của người trước. Muốn kết nối người khác thì rời ví cũ, tạo ví mới |
| QT6 | Rời ví đôi không ảnh hưởng ví cá nhân. Người ở lại vẫn xem được lịch sử |
| QT7 | Người cuối cùng rời thì ví đôi và dữ liệu trong đó bị xóa, có hỏi xác nhận |

**Giao dịch và danh mục**

| Mã | Quy tắc |
|---|---|
| QT8 | Số tiền là số nguyên dương, đơn vị đồng. Thu hay chi do `type` quyết định, không dùng số âm |
| QT9 | Mỗi giao dịch thuộc đúng một danh mục. Ví và `type` của giao dịch lấy theo danh mục đó. Không ghi cho ngày tương lai, số tiền tối đa 999.999.999.999đ |
| QT10 | Mỗi ví có danh mục riêng. Tạo sẵn danh mục chi: Ăn uống, Đi lại, Nhà ở, Học tập, Giải trí, Sức khỏe, Khác. Ví cá nhân có thêm danh mục thu: Lương, Trợ cấp, Thu khác |
| QT11 | Ví đôi chỉ có danh mục chi |
| QT12 | Danh mục đã có giao dịch thì không xóa, chỉ ẩn, để báo cáo cũ vẫn đúng. Danh mục ẩn không chọn được khi ghi giao dịch mới |
| QT13 | Không đổi loại thu/chi của danh mục sau khi tạo. Tên tối đa 30 ký tự, không trùng trong cùng ví và cùng loại, không phân biệt hoa thường |

**Ngân sách và chia tiền**

| Mã | Quy tắc |
|---|---|
| QT14 | Ngân sách chỉ đặt cho danh mục chi. Mỗi danh mục có tối đa một ngân sách mỗi tháng |
| QT15 | Từ 80% ngân sách: cảnh báo. Từ 100%: báo vượt. Chỉ cảnh báo, không chặn ghi chi |
| QT16 | Chênh lệch tháng của ví cá nhân = tổng thu trừ tổng chi trong tháng |
| QT17 | Trong ví đôi, người ghi giao dịch là người đã trả. Mọi khoản chia đôi 50/50 |
| QT18 | Số tiền cần gửi luôn được tính từ giao dịch và thanh toán, không lưu lại. Ứng dụng chỉ ghi nhận, không chuyển tiền thật |

**Cách tính chia tiền**

```text
Người kia cần gửi A = (A đã trả - B đã trả) / 2 + A đã gửi - B đã gửi

Ví dụ: A trả 600.000đ, B trả 200.000đ, chưa ai gửi ai
       (600.000 - 200.000) / 2 = 200.000đ → B cần gửi A 200.000đ
       B gửi 200.000đ → 200.000 - 200.000 = 0
```

Kết quả âm nghĩa là A cần gửi B. Tính trên toàn bộ lịch sử của ví, không theo từng tháng.

## 6. Kiến trúc

```mermaid
flowchart LR
  R[React + Vite] -->|JSON, cookie httpOnly| M
  subgraph Express
    M[Middleware: đăng nhập] --> C[Routes: kiểm tra dữ liệu, xử lý nghiệp vụ] --> S[Models]
  end
  S --> DB[(MongoDB)]
```

Khi chạy thật, Express phục vụ luôn bản build của React. Giao diện và API cùng một địa chỉ, nên cookie hoạt động đơn giản và không cần cấu hình CORS.

## 7. Cơ sở dữ liệu

```mermaid
erDiagram
  USER }|--o{ WALLET : "thành viên"
  WALLET ||--o{ CATEGORY : "có"
  WALLET ||--o{ TRANSACTION : "có"
  WALLET ||--o{ BUDGET : "có"
  WALLET ||--o{ SETTLEMENT : "có"
  CATEGORY ||--o{ TRANSACTION : "phân loại"
  CATEGORY ||--o{ BUDGET : "giới hạn"
  USER {
    ObjectId _id
    string name
    string email "duy nhất"
    string passwordHash
  }
  WALLET {
    ObjectId _id
    string type "personal hoặc couple"
    ObjectId[] members
    string inviteCode "chỉ có khi đang chờ người kia"
  }
  CATEGORY {
    ObjectId _id
    ObjectId walletId
    string name
    string type "income hoặc expense"
    string icon
    boolean hidden
  }
  TRANSACTION {
    ObjectId _id
    ObjectId walletId
    ObjectId userId "người ghi"
    ObjectId categoryId
    string type
    int amount "đồng"
    string date "YYYY-MM-DD"
    string note
  }
  BUDGET {
    ObjectId _id
    ObjectId walletId
    ObjectId categoryId
    string month "YYYY-MM"
    int limit "đồng"
  }
  SETTLEMENT {
    ObjectId _id
    ObjectId walletId
    ObjectId userId "người gửi tiền"
    int amount "đồng"
    string date "YYYY-MM-DD"
  }
```

**Index**

- `users`: `email` duy nhất
- `wallets`: `members + type` duy nhất, để database tự bảo đảm QT2; `inviteCode` duy nhất
- `categories`: `walletId + type + name` duy nhất, so sánh kiểu tiếng Việt, không phân biệt hoa thường
- `transactions`: `walletId + date`
- `budgets`: `walletId + month + categoryId` duy nhất
- `settlements`: `walletId`

**Vì sao `date` là chuỗi?** Người dùng chọn một ngày, không phải một thời điểm. Lưu `2026-12-31` tránh lỗi múi giờ làm giao dịch nhảy sang tháng khác, và vẫn sắp xếp, lọc theo khoảng được.

## 8. API

Tất cả bắt đầu bằng `/api`. Trừ đăng ký, đăng nhập và đăng xuất, mọi API đều cần đăng nhập.

| Phương thức | Đường dẫn | Công dụng |
|---|---|---|
| POST | `/auth/register` | Đăng ký, tạo ví cá nhân và danh mục có sẵn |
| POST | `/auth/login` | Đăng nhập |
| POST | `/auth/logout` | Đăng xuất |
| GET | `/auth/me` | Thông tin người đang đăng nhập |
| GET | `/wallets` | Các ví của tôi |
| POST | `/wallets` | Tạo ví đôi, nhận mã mời |
| POST | `/wallets/join` | Nhập mã mời để vào ví đôi |
| POST | `/wallets/:id/leave` | Rời ví đôi |
| GET | `/categories?walletId=` | Danh sách danh mục |
| POST | `/categories` | Thêm |
| PUT | `/categories/:id` | Đổi tên, biểu tượng, ẩn/hiện |
| DELETE | `/categories/:id` | Xóa nếu chưa có giao dịch |
| GET | `/transactions?walletId=&month=&type=&categoryId=&q=&page=` | Danh sách có lọc và phân trang |
| POST | `/transactions` | Thêm |
| PUT | `/transactions/:id` | Sửa |
| DELETE | `/transactions/:id` | Xóa |
| GET | `/transactions/export?walletId=&month=` | Tải file Excel |
| GET | `/budgets?walletId=&month=` | Ngân sách kèm số đã chi |
| PUT | `/budgets` | Đặt hoặc cập nhật |
| DELETE | `/budgets/:id` | Bỏ ngân sách |
| GET | `/stats/summary?walletId=&month=` | Tổng thu, chi, chi theo danh mục, theo người |
| GET | `/stats/trend?walletId=&months=6` | Thu và chi từng tháng |
| GET | `/settlements?walletId=` | Ai cần gửi ai bao nhiêu, và lịch sử thanh toán |
| POST | `/settlements` | Ghi nhận mình đã gửi tiền |
| DELETE | `/settlements/:id` | Xóa khoản mình ghi nhầm |

Lỗi trả về một dạng thống nhất: `{ "message": "..." }`, với mã HTTP 400, 401, 403, 404, 409 hoặc 429. Truy cập ví không phải của mình trả 404, để không lộ rằng ví đó tồn tại. Sửa giao dịch của người kia trong ví đôi trả 403.

### Luồng thêm khoản chi

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant R as React
  participant A as Express
  participant D as MongoDB
  U->>R: Nhập số tiền, danh mục, ngày
  R->>A: POST /api/transactions
  A->>A: Kiểm tra cookie và dữ liệu
  A->>D: Tìm danh mục, kiểm tra người dùng có trong ví của danh mục
  A->>D: Lưu giao dịch
  A-->>R: 201, giao dịch vừa ghi
  R->>A: Tải lại danh sách và tổng của tháng
  R-->>U: Hiện khoản mới, tổng tháng đổi theo
```

## 9. Màn hình

Trên đầu trang có nút chuyển **Cá nhân | Chúng mình**. Hai ví dùng chung các màn hình.

| Màn hình | Ví cá nhân | Ví đôi |
|---|---|---|
| Tổng quan | Thu, chi, chênh lệch, biểu đồ | Tổng chi, mỗi người trả bao nhiêu, biểu đồ |
| Giao dịch | Có | Có, kèm tên người trả |
| Ngân sách | Có | Có |
| Danh mục | Có | Có |
| Thanh toán | Không | Có |

Ngoài ra có trang đăng nhập, đăng ký và kết nối người yêu. Giao diện tiếng Việt, dùng được trên điện thoại.

## 10. Bảo mật

- Mật khẩu băm bằng bcrypt, từ 8 ký tự, tối đa 72 byte
- JWT hạn 7 ngày trong cookie `httpOnly`, `SameSite=Lax`, thêm `Secure` khi chạy thật
- Giới hạn số lần thử đăng nhập và nhập mã mời
- Mã mời tạo ngẫu nhiên bằng `crypto`, xóa ngay khi có người dùng
- Khóa bí mật để trong `.env`, không đưa lên GitHub

Giới hạn đã biết: đăng xuất chỉ xóa cookie, còn token cũ vẫn hợp lệ đến khi hết hạn. Chấp nhận được với phiên bản 1.

## 11. Kiểm thử

Test tự động cho API, tập trung vào chỗ dễ sai:

- Người ngoài không xem, sửa được dữ liệu trong ví; người yêu không thấy ví cá nhân của nhau
- Không sửa, xóa được giao dịch của người kia
- Mã mời không dùng được lần hai; rời ví thì mất quyền xem ngay
- Tính đúng số tiền cần gửi, kể cả sau khi thanh toán và khi số tiền lẻ
- Giao dịch ngày cuối tháng, ngưỡng 80% và 100%, danh mục đã dùng không xóa được

## 12. Lộ trình

Mỗi bước làm trọn một chức năng, cả backend lẫn frontend.

- [x] Bước 1: Khung dự án, cài thư viện
- [x] Bước 2: Model

**Cá nhân**

- [x] Bước 3: Đăng ký, đăng nhập
- [x] Bước 4: Danh mục
- [x] Bước 5: Giao dịch
- [ ] Bước 6: Ngân sách (nhớ xóa ngân sách của danh mục khi danh mục bị xóa)
- [ ] Bước 7: Tổng quan, biểu đồ

**Cặp đôi**

- [ ] Bước 8: Kết nối, rời ví đôi
- [ ] Bước 9: Chia tiền, thanh toán

**Hoàn thiện**

- [ ] Bước 10: Rà soát, giao diện điện thoại, README, đưa lên GitHub
- [ ] Bước 11: Triển khai bằng Render và MongoDB Atlas

## 13. Các điểm đã duyệt

| # | Quyết định | Đã chọn |
|---|---|---|
| 1 | Đối tượng | Dùng cá nhân và cặp đôi trong một ứng dụng |
| 2 | Tổ chức dữ liệu | Hai loại ví tách riêng |
| 3 | Chia tiền | Ví đôi có tính ai cần gửi ai, chia 50/50 |
| 4 | Ví đôi | Chỉ ghi khoản chi |
| 5 | Thu và chi | Chung một bảng |
| 6 | Đăng nhập | Cookie `httpOnly`, giữ 7 ngày, đăng ký xong vào luôn |
| 7 | Công nghệ | JavaScript, chỉ VND, backend chỉ có `models` và `routes` |
