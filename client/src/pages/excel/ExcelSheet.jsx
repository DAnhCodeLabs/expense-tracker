import dayjs from 'dayjs';
import { formatMoney } from '../../utils/format.js';
import { stagger } from '../../utils/transition.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
// Gần đúng tỉ lệ cột trong file thật. Số tiền quá dài thì cột tự giãn thêm
const WIDTHS = ['w-28', 'w-28 xl:w-36', 'w-48 xl:w-72', 'w-32 xl:w-36', 'w-32 xl:w-36'];
// Ba dòng đầu của file: tên bảng, dòng trống, tiêu đề cột
const FIRST_ROW = 4;

const CELL = 'border-r border-b border-ink/10 px-3 py-2';
const EDGE = 'border-r border-b border-ink/10 bg-paper text-center text-xs font-normal text-ink/60';

// Bảng tính trông như khi mở bằng Excel: có chữ cột, số dòng, phần đầu đứng yên khi cuộn
export default function ExcelSheet({ sheet }) {
  const totalsStart = FIRST_ROW + sheet.rows.length;

  return (
    <table className="w-full min-w-2xl border-separate border-spacing-0 text-sm">
      <colgroup>
        <col className="w-10" />
        {WIDTHS.map((width, index) => (
          <col key={index} className={width} />
        ))}
      </colgroup>

      <thead className="sticky top-0 z-2">
        <tr aria-hidden="true">
          <th className={`${EDGE} sticky left-0 z-1 h-6`} />
          {LETTERS.map((letter) => (
            <th key={letter} className={EDGE}>
              {letter}
            </th>
          ))}
        </tr>
        <tr>
          <RowNumber number={1} />
          <td colSpan={5} className={`${CELL} bg-white py-1.5! text-lg font-semibold`}>
            {sheet.title}
          </td>
        </tr>
        <tr aria-hidden="true">
          <RowNumber number={2} />
          <td colSpan={5} className={`${CELL} h-5 bg-white p-0!`} />
        </tr>
        <tr>
          <RowNumber number={3} />
          {sheet.headers.map((header) => (
            <th
              key={header}
              scope="col"
              className={`border-r border-b border-white/20 bg-note px-3 py-2 font-semibold text-white ${isMoneyColumn(header) ? 'text-right' : 'text-left'}`}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {sheet.rows.map((row, index) => (
          <tr
            key={index}
            className="group animate-appear"
            style={{ animationDelay: stagger(index) }}
          >
            <RowNumber number={FIRST_ROW + index} />
            {row.map((value, column) => (
              <Cell key={column} value={column === 0 ? dayjs(value).format('DD/MM/YYYY') : value} />
            ))}
          </tr>
        ))}
        {sheet.totals.map(([label, ...values], index) => (
          <tr key={index} className="animate-appear font-semibold" style={{ animationDelay: stagger(8) }}>
            <RowNumber number={totalsStart + index} />
            <td colSpan={3} className={`${CELL} bg-[#e3ebf1]`}>
              {label}
            </td>
            {/* Chỉ có một ô thì ô đó rộng bằng hai cột, như trong file */}
            {values.map((value, column) => (
              <Cell key={column} value={value} isTotal colSpan={values.length === 1 ? 2 : 1} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RowNumber({ number }) {
  return (
    <th aria-hidden="true" className={`${EDGE} sticky left-0 z-1 transition-colors group-hover:bg-note/15 group-hover:text-ink`}>
      {number}
    </th>
  );
}

// Số thì hiện dạng tiền và căn phải, chữ thì để nguyên
function Cell({ value, isTotal, colSpan }) {
  const isMoney = typeof value === 'number';
  const background = isTotal ? 'bg-[#e3ebf1]' : 'bg-white transition-colors group-hover:bg-paper';
  return (
    <td colSpan={colSpan} className={`${CELL} ${background} ${isMoney ? 'text-right whitespace-nowrap tabular-nums' : 'wrap-anywhere'}`}>
      {isMoney ? formatMoney(value) : value}
    </td>
  );
}

function isMoneyColumn(header) {
  return ['Thu', 'Chi', 'Số tiền'].includes(header);
}
