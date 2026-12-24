---
name: kiem-thu-hoi-quy
description: Quy trình kiểm thử hồi quy khép kín 2 tầng (mock/sandbox tối đa 5 vòng, rồi smoke test trên máy thật), tự sửa lỗi đến khi đạt mới bàn giao. Dùng khi người dùng nói "kiểm thử hồi quy", "test hồi quy", "chạy hồi quy" hoặc "regression test".
---

# Kiểm thử hồi quy

Tự đọc codebase, cấu hình và tài liệu để nhận diện bản chất dự án (Web/UI App, Backend/API, Desktop/CLI Tool, AI Agent/Pipeline hoặc hệ thống kết hợp) và thực hiện quy trình kiểm thử hồi quy khép kín 2 tầng đến khi đạt mới bàn giao.

## 1. Tầng 1: Vòng lặp kiểm thử & tự hồi quy trên Mock/Sandbox (tối đa 5 vòng)

- Dùng dữ liệu mẫu nhẹ và môi trường giả lập (mock) để chạy nhanh, an toàn, tiết kiệm chi phí.
- Bộ test phải bao phủ 4 nhóm:
  - **Luồng chuẩn:** Mọi chức năng chính, tương tác UI, điều hướng hoặc chuỗi gọi công cụ (tool-calling) chạy đúng kỳ vọng.
  - **Trường hợp biên:** Đầu vào rỗng, sai định dạng, ký tự đặc biệt, dữ liệu lớn hoặc ngữ cảnh mơ hồ.
  - **Xử lý lỗi & phục hồi:** Mất kết nối, lỗi API ngoài, thiếu file/tham số. Bắt lỗi gọn, thoát đúng mã lỗi, không crash hay lặp vô tận.
  - **Toàn vẹn đầu ra:** UI không lỗi console/network 5xx; file/dữ liệu/artifact sinh ra tồn tại, đúng định dạng, không rỗng và đúng yêu cầu.
- Quy trình lặp: Khi có test FAIL, crash hoặc sai đầu ra -> phân tích log/trace tìm nguyên nhân gốc (trong code, schema hoặc prompt) -> sửa trực tiếp vào hệ thống -> **BẮT BUỘC CHẠY LẠI TOÀN BỘ** bộ test (gồm cả phần đã pass) để đảm bảo zero regression. Lặp tối đa 5 vòng đến khi 100% PASS.

## 2. Tầng 2: Nghiệm thu thực tế trên máy thật (smoke test chốt cuối)

- Chỉ chạy bước này sau khi Tầng 1 đã đạt 100% PASS.
- Tạo bản sao cô lập của dữ liệu thật vào một thư mục nháp riêng biệt (tuyệt đối không chạm vào file/DB gốc) và chạy thử 1–2 luồng chính trên môi trường máy thật để kiểm tra thư viện hệ thống, đường dẫn, phân quyền và thành phẩm thực tế.
- Nếu Tầng 2 phát hiện lỗi môi trường/dữ liệu thật -> sửa lỗi và chạy lại cả Tầng 1 lẫn Tầng 2 để xác nhận không hồi quy.

## 3. Kỷ luật bắt buộc

- **Cấm gian lận:** Không xóa/skip test, không làm yếu assertions, không hardcode kết quả theo test case để báo xanh giả.
- **An toàn & sạch sẽ:** Chỉ thao tác trên bản sao/mock; tắt sạch server/tiến trình chạy ngầm và xóa toàn bộ thư mục nháp/file tạm sau khi test xong.
- **Giới hạn:** Quá 5 vòng chưa giải quyết được thì dừng lại, giữ nguyên trạng thái sạch và báo cáo điểm nghẽn.

## 4. Điều kiện bàn giao

- Chỉ bàn giao khi cả Tầng 1 (100% test) và Tầng 2 (smoke test thực tế) đều PASS.
- Kèm báo cáo ngắn:
  1. Loại hệ thống & số kịch bản đã chạy.
  2. Danh sách lỗi đã sửa ở cả 2 tầng.
  3. Bằng chứng kết quả thực tế & các lưu ý/rủi ro còn lại.

## Ghi chú riêng cho dự án này

Ghi ngày 24/12/2026. Kiểm tra lại với code hiện tại trước khi dựa vào.

- Test dùng database riêng, tên phải kết thúc bằng `-test` (xem `server/tests/env.js`), không đọc `server/.env`. Khi kiểm thử hồi quy, bật một MongoDB tạm với cổng và thư mục dữ liệu riêng, rồi đặt `TEST_MONGODB_URI` trỏ tới đó.
- Test giao diện dùng cổng 5001 và 5174, mất khoảng 4 phút. Có thể chạy song song với `test:server` nếu mỗi bên một database.
- Tầng 2: chạy `npm run build` và `npm start` trong một bản sao của dự án, trên bản sao của database thật, với `PORT` và `MONGODB_URI` riêng.
- Chạy cả `npm run lint`.
- Vite chỉ cho một bản `vite preview` mỗi dự án. Nếu đang bật bản xem trên điện thoại (cổng 5175) thì tắt trước khi chạy test giao diện.
- Chỉ tắt những tiến trình do lần kiểm thử này bật, không tắt app người dùng đang chạy ở cổng 27017, 5000, 5173.
