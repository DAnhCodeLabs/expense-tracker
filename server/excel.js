import writeExcelFile from 'write-excel-file/node';

const MONEY = '#,##0"đ"';
const HEADER = { fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#006fa6' };
const TOTAL = { fontWeight: 'bold', backgroundColor: '#e3ebf1' };

// Tạo file Excel các giao dịch của một tháng. categoryNames: Map từ mã danh mục sang tên
export function createMonthExcel(month, transactions, categoryNames) {
  const [year, monthNumber] = month.split('-');
  const sumOf = (type) =>
    transactions.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);
  const income = sumOf('income');
  const expense = sumOf('expense');

  const rows = transactions.map(({ date, categoryId, note, type, amount }) => [
    { value: new Date(date), format: 'dd/mm/yyyy', align: 'left' },
    { value: categoryNames.get(String(categoryId)) },
    { value: note || undefined, wrap: true, alignVertical: 'top' },
    type === 'income' ? { value: amount, format: MONEY } : null,
    type === 'expense' ? { value: amount, format: MONEY } : null,
  ]);

  const sheet = [
    [{ value: `Giao dịch tháng ${monthNumber}/${year}`, fontWeight: 'bold', fontSize: 16, columnSpan: 5 }],
    [],
    [
      { value: 'Ngày', ...HEADER },
      { value: 'Danh mục', ...HEADER },
      { value: 'Ghi chú', ...HEADER },
      { value: 'Thu', align: 'right', ...HEADER },
      { value: 'Chi', align: 'right', ...HEADER },
    ],
    ...rows,
    [
      { value: 'Tổng cộng', columnSpan: 3, ...TOTAL },
      null,
      null,
      { value: income, format: MONEY, ...TOTAL },
      { value: expense, format: MONEY, ...TOTAL },
    ],
    [
      { value: 'Còn lại (thu trừ chi)', columnSpan: 3, ...TOTAL },
      null,
      null,
      { value: income - expense, format: MONEY, columnSpan: 2, ...TOTAL },
      null,
    ],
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
