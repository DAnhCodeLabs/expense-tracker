import {
  AppstoreOutlined,
  BankOutlined,
  BookOutlined,
  CarOutlined,
  CoffeeOutlined,
  CustomerServiceOutlined,
  DollarOutlined,
  GiftOutlined,
  HeartOutlined,
  HomeOutlined,
  LaptopOutlined,
  LineChartOutlined,
  MedicineBoxOutlined,
  MobileOutlined,
  PlayCircleOutlined,
  RocketOutlined,
  ShoppingCartOutlined,
  SkinOutlined,
  SmileOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  TrophyOutlined,
  WalletOutlined,
} from '@ant-design/icons';

// label dùng cho trình đọc màn hình và khi rê chuột
export const ICONS = {
  coffee: { label: 'Đồ uống', Icon: CoffeeOutlined },
  cart: { label: 'Mua sắm', Icon: ShoppingCartOutlined },
  car: { label: 'Xe cộ', Icon: CarOutlined },
  home: { label: 'Nhà cửa', Icon: HomeOutlined },
  electricity: { label: 'Điện nước', Icon: ThunderboltOutlined },
  phone: { label: 'Điện thoại', Icon: MobileOutlined },
  book: { label: 'Sách vở', Icon: BookOutlined },
  laptop: { label: 'Máy tính', Icon: LaptopOutlined },
  play: { label: 'Phim ảnh', Icon: PlayCircleOutlined },
  music: { label: 'Âm nhạc', Icon: CustomerServiceOutlined },
  travel: { label: 'Du lịch', Icon: RocketOutlined },
  clothes: { label: 'Quần áo', Icon: SkinOutlined },
  medicine: { label: 'Y tế', Icon: MedicineBoxOutlined },
  heart: { label: 'Tình cảm', Icon: HeartOutlined },
  friends: { label: 'Bạn bè', Icon: TeamOutlined },
  smile: { label: 'Niềm vui', Icon: SmileOutlined },
  gift: { label: 'Quà tặng', Icon: GiftOutlined },
  tool: { label: 'Sửa chữa', Icon: ToolOutlined },
  money: { label: 'Tiền', Icon: DollarOutlined },
  wallet: { label: 'Ví', Icon: WalletOutlined },
  bank: { label: 'Ngân hàng', Icon: BankOutlined },
  chart: { label: 'Đầu tư', Icon: LineChartOutlined },
  trophy: { label: 'Giải thưởng', Icon: TrophyOutlined },
  other: { label: 'Khác', Icon: AppstoreOutlined },
};

const COLORS = {
  expense: 'bg-note/10 text-note',
  income: 'bg-gold/15 text-gold',
};

export function CategoryIcon({ icon, type, className }) {
  const { Icon } = ICONS[icon] ?? ICONS.other;
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-2xl transition ${COLORS[type]} ${className}`}
    >
      <Icon />
    </span>
  );
}
