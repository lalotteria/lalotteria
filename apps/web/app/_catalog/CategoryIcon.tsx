import { Baby, Briefcase, Car, Dumbbell, House, PawPrint, Plane, Shirt, Smartphone, Sparkles, Tag, Utensils, type LucideProps } from 'lucide-react';

const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  dumbbell: Dumbbell,
  smartphone: Smartphone,
  shirt: Shirt,
  sparkles: Sparkles,
  utensils: Utensils,
  home: House,
  car: Car,
  plane: Plane,
  briefcase: Briefcase,
  baby: Baby,
  paw: PawPrint,
};

export const CATEGORY_ICON_KEYS = Object.keys(ICONS);

export default function CategoryIcon({ icon, ...props }: { icon?: string | null } & LucideProps) {
  const Icon = (icon && ICONS[icon]) || Tag;
  return <Icon aria-hidden {...props} />;
}
