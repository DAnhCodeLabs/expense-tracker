import writeExcelFile from 'write-excel-file/node';

const MONEY = '#,##0"đ"';
const HEADER = { fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#006fa6' };
const TOTAL = { fontWeight: 'bold', backgroundColor: '#e3ebf1' };

// Trang xem trước và file tải về đều lấy nội dung từ hai hàm build bên dưới, nên luôn giống nhau.
// Mỗi bảng có 5 cột, ô trống là chuỗi rỗng.
// totals: các dòng tổng, mỗi dòng gồm nhãn và hai ô cuối. Chỉ có một ô thì ô đó rộng bằng hai cột

// Bảng một tháng của ví cá nhân. categoryNames: Map từ mã danh mục sang tên
export function buildMonthSheet(month, transactions, categoryNames) {
  const income = sum(transactions.filter((item) => item.type === 'income'));
  const expense = sum(transactions.filter((item) => item.type === 'expense'));

  return {
    ...describeFile(month, 'Giao dịch'),
    headers: ['Ngày', 'Danh mục', 'Ghi chú', 'Thu', 'Chi'],
    rows: transactions.map((item) => [
      ...describeItem(item, categoryNames),
      item.type === 'income' ? item.amount : '',
      item.type === 'expense' ? item.amount : '',
    ]),
    totals: [
      ['Tổng cộng', income, expense],
      ['Còn lại (thu trừ chi)', income - expense],
    ],
  };
}

// Bảng một tháng của ví đôi. people: { myId, myName, partnerName }
export function buildCoupleSheet(month, transactions, categoryNames, { myId, myName, partnerName }) {
  const isMine = (item) => item.userId.equals(myId);
  const mine = sum(transactions.filter(isMine));
  const total = sum(transactions);

  return {
    ...describeFile(month, 'Chi chung'),
    headers: ['Ngày', 'Danh mục', 'Ghi chú', 'Người trả', 'Số tiền'],
    rows: transactions.map((item) => [
      ...describeItem(item, categoryNames),
      isMine(item) ? myName : partnerName,
      item.amount,
    ]),
    totals: [
      ['Tổng cộng', '', total],
      [`${myName} đã trả`, '', mine],
      [`${partnerName} đã trả`, '', total - mine],
    ],
  };
}

// Xuất bảng thành file Excel
export function createExcel({ title, sheetName, headers, rows, totals }) {
  const sheet = [
    [{ value: title, fontWeight: 'bold', fontSize: 16, columnSpan: 5 }],
    [],
    headers.map((value) => ({ value, align: isMoneyHeader(value) ? 'right' : undefined, ...HEADER })),
    ...rows.map(([date, category, note, ...cells]) => [
      { value: new Date(date), format: 'dd/mm/yyyy', align: 'left' },
      toCell(category),
      { ...toCell(note), wrap: true, alignVertical: 'top' },
      ...cells.map(toCell),
    ]),
    ...totals.map(([label, ...cells]) => [
      { value: label, columnSpan: 3, ...TOTAL },
      null, // hai ô bị nhãn che
      null,
      ...toTotalCells(cells),
    ]),
  ];

  return writeExcelFile(sheet, {
    sheet: sheetName,
    columns: [{ width: 13 }, { width: 20 }, { width: 40 }, { width: 18 }, { width: 18 }],
    // Tiêu đề cột luôn hiện khi cuộn xuống
    stickyRowsCount: 3,
    // In khổ ngang để đủ cả bảng trên một trang
    orientation: 'landscape',
  }).toBuffer();
}

function sum(transactions) {
  return transactions.reduce((total, item) => total + item.amount, 0);
}

function describeFile(month, title) {
  const [year, monthNumber] = month.split('-');
  return {
    fileName: `giao-dich-${month}.xlsx`,
    sheetName: `Tháng ${monthNumber}-${year}`,
    title: `${title} tháng ${monthNumber}/${year}`,
  };
}

// Ba cột đầu giống nhau ở cả hai loại ví
function describeItem({ date, categoryId, note }, categoryNames) {
  return [date, categoryNames.get(String(categoryId)) ?? '', note ?? ''];
}

function isMoneyHeader(header) {
  return ['Thu', 'Chi', 'Số tiền'].includes(header);
}

// Số là tiền. Chuỗi rỗng thì để ô trống
function toCell(value) {
  if (typeof value === 'number') return { value, format: MONEY };
  return { value: value || undefined };
}

function toTotalCells(cells) {
  const styled = cells.map((cell) => ({ ...toCell(cell), ...TOTAL }));
  // Một ô rộng bằng hai cột: ô thứ hai bị che
  return styled.length === 1 ? [{ ...styled[0], columnSpan: 2 }, null] : styled;
}
