import {
  BookHeart,
  BookOpen,
  CalendarDays,
  CheckCheck,
  Leaf,
  Sparkles,
  Video,
  Users,
  Scissors,
  Package,
  Camera,
  Heart,
  Gift,
  Send,
  Wallet,
  Target,
  House,
  Sun,
  ChartNoAxesCombined,
  Bell,
  Settings,
  UserRound,
  Trash2,
} from "lucide-react";
const icons = {
  book: BookOpen,
  calendar: CalendarDays,
  check: CheckCheck,
  leaf: Leaf,
  sparkles: Sparkles,
  video: Video,
  users: Users,
  scissors: Scissors,
  box: Package,
  camera: Camera,
  heart: Heart,
  gift: Gift,
  send: Send,
  wallet: Wallet,
  target: Target,
  home: House,
  today: Sun,
  stats: ChartNoAxesCombined,
  notifications: Bell,
  settings: Settings,
  profile: UserRound,
  trash: Trash2,
  logo: BookHeart,
};
export default function Icon({
  name,
  size = 19,
}: {
  name: string;
  size?: number;
}) {
  const C = icons[name as keyof typeof icons] || Leaf;
  return <C size={size} strokeWidth={1.7} />;
}
