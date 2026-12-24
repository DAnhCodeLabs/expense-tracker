import writeExcelFile from 'write-excel-file/node';

const MONEY = '#,##0"đ"';
const HEADER = { fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#006fa6' };
const TOTAL = { fontWeight: 'bold', backgroundColor: '#e3ebf1' };

// File Excel một tháng của ví cá nhân. categoryNames: Map từ mã danh mục sang tên
export function createMonthExcel(month, transactions, categoryNames) {
  const income = sum(transactions.filter((item) => item.type === 'income'));
  const expense = sum(transactions.filter((item) => item.type === 'expense'));

  return createFile(month, {
    title: 'Giao dịch',
    columns: [{ value: 'Thu', align: 'right' }, { value: 'Chi', align: 'right' }],
    rows: transactions.map((item) => [
      ...describeItem(item, categoryNames),
      item.type === 'income' ? money(item.amount) : null,
      item.type === 'expense' ? money(item.amount) : null,
    ]),
    totals: [
      ['Tổng cộng', money(income), money(expense)],
      ['Còn lại (thu trừ chi)', { ...money(income - expense), columnSpan: 2 }, null],
    ],
  });
}

// File Excel một tháng của ví đôi. people: { myId, myName, partnerName }
export function createCoupleExcel(month, transactions, categoryNames, { myId, myName, partnerName }) {
  const isMine = (item) => item.userId.equals(myId);
  const mine = sum(transactions.filter(isMine));
  const total = sum(transactions);

  return createFile(month, {
    title: 'Chi chung',
    columns: [{ value: 'Người trả' }, { value: 'Số tiền', align: 'right' }],
    rows: transactions.map((item) => [
      ...describeItem(item, categoryNames),
      { value: isMine(item) ? myName : partnerName },
      money(item.amount),
    ]),
    totals: [
      // Ô ở cột Người trả để trống nhưng vẫn có nền
      ['Tổng cộng', {}, money(total)],
      [`${myName} đã trả`, {}, money(mine)],
      [`${partnerName} đã trả`, {}, money(total - mine)],
    ],
  });
}

function sum(transactions) {
  return transactions.reduce((total, item) => total + item.amount, 0);
}

function money(value) {
  return { value, format: MONEY };
}

// Ba cột đầu giống nhau ở cả hai loại ví: ngày, danh mục, ghi chú
function describeItem({ date, categoryId, note }, categoryNames) {
  return [
    { value: new Date(date), format: 'dd/mm/yyyy', align: 'left' },
    { value: categoryNames.get(String(categoryId)) },
    { value: note || undefined, wrap: true, alignVertical: 'top' },
  ];
}

// columns: hai cột cuối. totals: các dòng tổng, mỗi dòng gồm nhãn và hai ô cuối
function createFile(month, { title, columns, rows, totals }) {
  const [year, monthNumber] = month.split('-');
  const headers = [{ value: 'Ngày' }, { value: 'Danh mục' }, { value: 'Ghi chú' }, ...columns];

  const sheet = [
    [{ value: `${title} tháng ${monthNumber}/${year}`, fontWeight: 'bold', fontSize: 16, columnSpan: 5 }],
    [],
    headers.map((header) => ({ ...header, ...HEADER })),
    ...rows,
    ...totals.map(([label, ...cells]) => [
      { value: label, columnSpan: 3, ...TOTAL },
      null, // hai ô bị nhãn che
      null,
      ...cells.map((cell) => cell && { ...cell, ...TOTAL }),
    ]),
  ];

  return writeExcelFile(sheet, {
    sheet: `Tháng ${monthNumber}-${year}`,
    columns: [{ width: 13 }, { width: 20 }, { width: 40 }, { width: 18 }, { width: 18 }],
    // Tiêu đề cột luôn hiện khi cuộn xuống
    stickyRowsCount: 3,
    // In khổ ngang để đủ cả bảng trên một trang
    orientation: 'landscape',
  }).toBuffer();
}
