# Phân tích thiết kế hệ thống: Quản lý chi tiêu cá nhân và cặp đôi

Trạng thái: **đã duyệt** · Ngày: 23/12/2026 · Cập nhật: 24/12/2026 · Công nghệ: React, Ant Design, Tailwind CSS, Node.js, Express, MongoDB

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

1. Đăng ký, đăng nhập, đăng xuất, đổi mật khẩu
2. Thêm, sửa, xóa, xem khoản thu và chi
3. Lọc theo tháng, loại, danh mục, từ khóa; có phân trang
4. Danh mục có sẵn, và tự tạo thêm được
5. Đặt ngân sách tháng cho từng danh mục, cảnh báo khi đạt 80% và 100%
6. Tổng quan: số dư hiện có, tổng thu, tổng chi, chênh lệch, biểu đồ
7. Xem file Excel ngay trên web, rồi tải về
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
  U --> F[Tổng quan, xem và tải Excel]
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
| QT6 | Rời ví đôi không ảnh hưởng ví cá nhân. Người ở lại chỉ xem lại được lịch sử, không ghi thêm |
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
| QT14 | Ngân sách chỉ đặt cho danh mục chi. Hạn mức tự lặp lại mỗi tháng cho tới khi đổi hoặc bỏ; đổi ở tháng nào thì các tháng trước đó giữ nguyên. Đặt trước được cho tháng sau, không xa hơn |
| QT15 | Từ 80% số được tiêu: báo sắp hết. Đúng 100%: báo đã dùng hết. Trên 100%: báo vượt. Chỉ cảnh báo, không chặn ghi chi |
| QT21 | Số được tiêu = hạn mức + phần chuyển từ tháng trước. Tháng dư thì cộng, tháng vượt thì trừ vào tháng sau, có thể xuống dưới 0. Luôn được tính từ giao dịch, không lưu lại, nên sửa khoản cũ thì các tháng sau đổi theo |
| QT22 | Bỏ hạn mức từ tháng nào thì phần dư hay vượt dừng ở đó, đặt lại sẽ bắt đầu từ 0đ. Danh mục đang ẩn chỉ bỏ được hạn mức, không đặt mới |
| QT16 | Chênh lệch tháng của ví cá nhân = tổng thu trừ tổng chi trong tháng. Âm thì vẫn cho ghi, chỉ báo "Chi vượt thu" |
| QT17 | Trong ví đôi, người ghi giao dịch là người đã trả. Mọi khoản chia đôi 50/50 |
| QT24 | Chia đôi bị lẻ thì bỏ phần lẻ. Ví dụ một người trả 300.001đ thì người kia gửi 150.000đ |
| QT25 | Chỉ người đang nợ ghi nhận đã gửi, và không ghi quá số đang nợ |
| QT18 | Số tiền cần gửi luôn được tính từ giao dịch và thanh toán, không lưu lại. Ứng dụng chỉ ghi nhận, không chuyển tiền thật |
| QT19 | Số dư hiện có của ví cá nhân = số tiền ban đầu + mọi khoản thu - mọi khoản chi, cộng dồn qua các tháng. Luôn được tính, không lưu lại. Âm thì cảnh báo: có thể đang nợ hoặc ghi thiếu khoản thu |
| QT23 | Tổng quan so tháng đang chạy với cùng số ngày của tháng trước, ví dụ 1–24/12 với 1–24/11, vì tháng chưa hết. Các tháng đã qua so với cả tháng trước |
| QT20 | Số tiền ban đầu do người dùng tự nhập và sửa được, là số nguyên từ 0đ, chưa nhập thì tính là 0đ. Ví đôi không có |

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

Giao diện và API luôn cùng một địa chỉ, nên cookie hoạt động đơn giản và không cần cấu hình CORS. Khi lập trình, Vite chuyển các lời gọi `/api` sang Express. Khi chạy bằng `npm start`, Express phục vụ luôn bản build của React.

Mỗi file trong `routes` là một nhóm API. Kiểm tra đăng nhập nằm ở `middlewares/auth.js`. Hàm dùng chung nằm ở `utils`, ví dụ `wallet.js` (kiểm tra thành viên của ví) và `excel.js` (dựng nội dung và tạo file Excel).

## 7. Cơ sở dữ liệu

```mermaid
erDiagram
  USER }|--o{ WALLET : "thành viên"
  USER ||--o{ SESSION : "đăng nhập"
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
    ObjectId leftMember "người đã rời ví đôi"
    int openingBalance "số tiền ban đầu, chỉ ví cá nhân"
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
    string month "YYYY-MM, áp dụng từ tháng này"
    int limit "đồng, 0 là bỏ hạn mức"
  }
  SESSION {
    ObjectId _id
    ObjectId userId
    date expiresAt "tự xóa khi hết hạn"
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
- `sessions`: `userId`; `expiresAt` tự xóa khi hết hạn

**Vì sao `date` là chuỗi?** Người dùng chọn một ngày, không phải một thời điểm. Lưu `2026-12-31` tránh lỗi múi giờ làm giao dịch nhảy sang tháng khác, và vẫn sắp xếp, lọc theo khoảng được.

## 8. API

Tất cả bắt đầu bằng `/api`. Trừ đăng ký, đăng nhập và đăng xuất, mọi API đều cần đăng nhập. Cột "Bước" cho biết API được làm ở bước nào của lộ trình; mọi API dưới đây đã có.

| Phương thức | Đường dẫn | Công dụng | Bước |
|---|---|---|---|
| POST | `/auth/register` | Đăng ký, tạo ví cá nhân và danh mục có sẵn | 3 |
| POST | `/auth/login` | Đăng nhập | 3 |
| POST | `/auth/logout` | Đăng xuất | 3 |
| PUT | `/auth/password` | Đổi mật khẩu, các thiết bị khác phải đăng nhập lại | 10 |
| GET | `/auth/me` | Thông tin người đang đăng nhập | 3 |
| GET | `/wallets` | Các ví của tôi | 4 |
| POST | `/wallets` | Tạo ví đôi, nhận mã mời | 8 |
| PUT | `/wallets/:id` | Đặt số tiền ban đầu của ví cá nhân | 7 |
| POST | `/wallets/join` | Nhập mã mời để vào ví đôi | 8 |
| POST | `/wallets/:id/leave` | Rời ví đôi, hoặc hủy lời mời. Người cuối cùng rời thì xóa ví | 8 |
| GET | `/categories?walletId=` | Danh sách danh mục | 4 |
| POST | `/categories` | Thêm | 4 |
| PUT | `/categories/:id` | Đổi tên, biểu tượng, ẩn/hiện | 4 |
| DELETE | `/categories/:id` | Xóa nếu chưa có giao dịch | 4 |
| GET | `/transactions?walletId=&month=&type=&categoryId=&payer=&q=&page=` | Danh sách có lọc và phân trang | 5 |
| POST | `/transactions` | Thêm | 5 |
| PUT | `/transactions/:id` | Sửa | 5 |
| DELETE | `/transactions/:id` | Xóa | 5 |
| GET | `/transactions/export/preview?walletId=&month=` | Nội dung file Excel để xem trước trên web | 5 |
| GET | `/transactions/export?walletId=&month=` | Tải file Excel | 5 |
| GET | `/budgets?walletId=&month=` | Hạn mức, phần chuyển từ tháng trước, số được tiêu và đã chi của mọi danh mục chi | 6 |
| PUT | `/budgets` | Đặt hạn mức từ một tháng trở đi | 6 |
| DELETE | `/budgets/:categoryId?month=` | Bỏ hạn mức từ một tháng trở đi | 6 |
| GET | `/stats?walletId=&today=` | Số tiền ban đầu, số dư hiện có; thu, chi và các danh mục đã chi của 6 tháng gần nhất, kèm số của tháng trước để so sánh | 7 |
| GET | `/settlements?walletId=` | Ai cần gửi ai bao nhiêu, và lịch sử thanh toán | 9 |
| POST | `/settlements` | Ghi nhận mình đã gửi tiền, không quá số đang nợ | 9 |
| DELETE | `/settlements/:id` | Xóa khoản mình ghi nhầm | 9 |

Lỗi trả về một dạng thống nhất: `{ "message": "..." }`, với mã HTTP 400, 401, 403, 404, 409 hoặc 429. Truy cập ví không phải của mình trả 404, để không lộ rằng ví đó tồn tại. Sửa giao dịch của người kia trong ví đôi trả 403.

**Danh sách giao dịch** trả về 20 khoản mỗi trang. Tổng thu, chi là của cả tháng, không đổi theo bộ lọc. Tổng từng ngày tính trên mọi khoản tìm được, không chỉ của trang đang xem.

**File Excel** gồm cả tháng, không theo bộ lọc: các cột Ngày, Danh mục, Ghi chú, Thu, Chi, rồi dòng Tổng cộng và Còn lại. Bảng xem trước và file tải về dùng chung một nguồn (`server/utils/excel.js`), nên luôn giống nhau.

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

Máy tính có menu bên trái, điện thoại có menu dưới đáy. Có nút chuyển **Cá nhân | Chúng mình**; hai ví dùng chung các màn hình.

| Màn hình | Ví cá nhân | Ví đôi |
|---|---|---|
| Tổng quan | Số dư hiện có; thu, chi, chênh lệch so với tháng trước; biểu đồ 6 tháng; chi vào đâu | Ai cần gửi ai, lịch sử gửi tiền; tổng chi, mỗi người trả bao nhiêu; biểu đồ 6 tháng; chi vào đâu |
| Giao dịch | Có | Có, kèm tên người trả |
| Xem file Excel | Mở từ trang Giao dịch: cột Thu, Chi | Mở từ trang Giao dịch: cột Người trả, tổng của từng người |
| Ngân sách | Có | Có |
| Danh mục | Có | Có |

Ngoài ra có trang đăng nhập, đăng ký và kết nối người yêu. Giao diện tiếng Việt, dùng được trên điện thoại.

## 10. Bảo mật

- Mật khẩu băm bằng bcrypt, từ 8 ký tự, tối đa 72 byte
- Mỗi lần đăng nhập là một phiên lưu trong database. Đăng xuất thì xóa phiên của thiết bị đó, nên token cũ hết dùng được ngay. Đổi mật khẩu thì xóa mọi phiên khác
- Đổi mật khẩu phải nhập đúng mật khẩu hiện tại, thử sai tối đa 10 lần trong 15 phút
- JWT hạn 7 ngày trong cookie `httpOnly`, `SameSite=Lax`, thêm `Secure` khi chạy thật
- Giới hạn số lần thử đăng nhập và nhập mã mời theo từng IP: 10 lần trong 15 phút. Đứng sau proxy thì phải đặt `TRUST_PROXY`
- Đăng nhập còn giới hạn theo từng email: 20 lần trong 15 phút, để chống dò mật khẩu từ nhiều IP
- Email không tồn tại vẫn mất thời gian so mật khẩu như thật, để không đoán được email nào có tài khoản
- Mã mời tạo ngẫu nhiên bằng `crypto`, xóa ngay khi có người dùng
- Khóa bí mật để trong `.env`, không đưa lên GitHub. Khóa ngắn hơn 32 ký tự thì server không chạy

Giới hạn đã biết: kẻ xấu cố tình thử sai 20 lần có thể khiến chủ tài khoản không đăng nhập mới được trong 15 phút; thiết bị đang đăng nhập không bị ảnh hưởng. Trang đăng ký vẫn cho biết email đã được dùng, vì người dùng cần biết điều đó.

## 11. Kiểm thử

| Loại | Công cụ | Nằm ở |
|---|---|---|
| Model, API, file Excel | Node test runner, Supertest | `server/tests` |
| Giao diện trên trình duyệt thật | Playwright với Brave hoặc Edge | `client/tests` |

`npm test` chạy trên database riêng có tên kết thúc bằng `-test`, tạo mới khi bắt đầu và xóa khi xong.

**Đã kiểm tra**

- Người ngoài không xem, sửa được dữ liệu trong ví; không sửa, xóa được giao dịch của người kia
- Giao dịch ngày đầu và cuối tháng, danh mục đã dùng không xóa được, danh mục ẩn không ghi mới được
- Bấm hoặc nhấn Enter hai lần liền chỉ ghi một lần; kết quả về trễ không đè lên kết quả mới
- Mất mạng, server lỗi, hết phiên đăng nhập
- Ngân sách: các mốc 80% và 100%; dư cộng, vượt trừ qua nhiều tháng và qua năm mới; đổi, bỏ hạn mức giữa chừng
- Tổng quan: số dư khi sửa, xóa khoản cũ và khi đổi số tiền ban đầu; so sánh cùng kỳ, qua năm mới, tháng ngắn ngày
- Vừa một màn hình, căn giữa, không tràn chữ ở nhiều cỡ từ 320px đến 1920px; dùng được bằng bàn phím và khi tắt hiệu ứng
- Ví đôi: mã mời dùng một lần, kể cả khi hai người cùng nhập; rời ví thì mất quyền xem ngay; không thấy ví cá nhân của nhau
- Chia tiền: đúng sau khi gửi, khi số tiền lẻ, và khi hai lần ghi nhận tới cùng lúc

## 12. Lộ trình

Mỗi bước làm trọn một chức năng, cả backend lẫn frontend.

- [x] Bước 1: Khung dự án, cài thư viện
- [x] Bước 2: Model

**Cá nhân**

- [x] Bước 3: Đăng ký, đăng nhập
- [x] Bước 4: Danh mục
- [x] Bước 5: Giao dịch
- [x] Bước 6: Ngân sách
- [x] Bước 7: Tổng quan, số dư hiện có, biểu đồ

**Cặp đôi**

- [x] Bước 8: Kết nối, rời ví đôi
- [x] Bước 9: Chia tiền, thanh toán

**Hoàn thiện**

- [ ] Bước 10: Rà soát toàn bộ, tách nhỏ file JavaScript, thử trên điện thoại thật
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
| 7 | Công nghệ | JavaScript, chỉ VND, backend chia theo `models`, `routes`, `middlewares`, `utils` |
| 8 | Danh mục | Đang dùng thì chỉ ẩn, không xóa; có biểu tượng; không có danh mục con |
| 9 | Giao dịch | Không ghi cho ngày tương lai; tìm ghi chú phải đúng dấu; xem file Excel trên web trước khi tải |
| 10 | Chi vượt thu | Vẫn cho ghi, chỉ cảnh báo; có số dư hiện có cộng dồn qua các tháng |
| 11 | Ngân sách | Hạn mức tự lặp lại; dư thì cộng, vượt thì trừ vào tháng sau |
| 12 | Thanh toán | Nằm trong Tổng quan của ví đôi, không làm trang riêng |

## 14. Quy tắc viết code

Mục tiêu: người mới học lập trình web đọc vào là hiểu. Có nhiều cách làm thì chọn cách **dễ hiểu nhất**, không chọn cách hay nhất hay ngắn nhất.

**Code đơn giản, nhưng tính năng phải đạt mức chạy thật (production).** Đơn giản là ở cách viết, không phải làm thiếu nghiệp vụ hay bỏ qua trường hợp lỗi.

**Code**

- Mỗi hàm làm một việc. Tên hàm, tên biến nói rõ nó là gì, không viết tắt
- Ưu tiên cú pháp quen thuộc: `if`, `map`, `filter`, `async/await`. Không gộp nhiều bước vào một dòng khó đọc
- Không viết sẵn cho nhu cầu chưa có. Chỉ tách phần dùng chung khi đã có ít nhất hai nơi dùng
- Không thêm thư viện nếu vài dòng code là đủ
- Ghi chú bằng tiếng Việt, ngắn gọn, giải thích **vì sao** làm vậy. Đoạn khó tránh khỏi thì ghi chú kỹ hơn
- Xóa code không còn dùng

**Thư mục và file**

- Giao diện (`client/src`): mỗi trang một thư mục trong `pages`; phần nhiều trang dùng chung để ở `components`; hàm hỗ trợ không vẽ giao diện để ở `utils`
- Máy chủ (`server`): API ở `routes`, dữ liệu ở `models`, bước kiểm tra trước API ở `middlewares`, hàm hỗ trợ ở `utils`
- Nhìn tên file là đoán được bên trong có gì. Mỗi file một nhiệm vụ
- File dài quá khoảng 200 dòng thì xem lại để tách
- Không lồng thư mục quá sâu. Phần chỉ một trang dùng thì để trong thư mục của trang đó

**Khi sửa lỗi**

- Tìm ra nguyên nhân thật trước, rồi sửa đúng chỗ gây lỗi. Không che lỗi bằng cách viết thêm code ở chỗ khác
- Làm tới khi hết hẳn lỗi đó. Có test báo lỗi với code cũ và đạt với code mới
- Không tiện tay sửa chỗ không liên quan. Thấy vấn đề khác thì báo lại, làm riêng

**Khi làm tính năng mới**

- Trước khi viết, tìm trong `components`, `utils` và các trang đã có xem dùng lại được gì
- Có sẵn thì dùng lại. Gần giống thì sửa nhẹ cái cũ để dùng chung, không chép ra bản thứ hai
- Chỉ viết đúng phần được yêu cầu, không thêm thứ chưa ai cần

**Trước khi báo xong:** đọc lại toàn bộ thay đổi, xóa phần thừa và phần trùng, rồi chạy kiểm tra.

**Mỗi tính năng phải có đủ, không được bỏ để cho gọn**

- Nghiệp vụ đúng và đủ theo mục 5, kể cả trường hợp hiếm: số 0, số rất lớn, cuối tháng, sang năm mới
- Server luôn tự kiểm tra dữ liệu nhập và phân quyền, không tin giao diện
- Mất mạng, server lỗi hay hết phiên đăng nhập đều có thông báo tiếng Việt dễ hiểu, không mất dữ liệu đang nhập
- Bấm hai lần liền hoặc hai yêu cầu cùng lúc không tạo dữ liệu trùng hay sai
- Có trạng thái đang tải, trống và lỗi; dùng được trên điện thoại
- Mật khẩu, khóa bí mật không nằm trong code
- Có test cho luồng chính, trường hợp biên và trường hợp lỗi

Khi hai mục tiêu mâu thuẫn thì **đúng và an toàn đứng trước**, rồi mới tới đơn giản. Đoạn buộc phải phức tạp thì tách riêng và ghi chú kỹ.

Quy tắc áp dụng từ ngày 24/12/2026. Code cũ đã được rà và viết lại theo quy tắc này.
