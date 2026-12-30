import type { ComponentType } from 'react';
import { Baby, Briefcase, Car, Dumbbell, House, PawPrint, Plane, Shirt, Smartphone, Sparkles, Tag, Utensils, type IconProps } from './Icons';

const ICONS: Record<string, ComponentType<IconProps>> = {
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

export default function CategoryIcon({ icon, ...props }: { icon?: string | null } & IconProps) {
  const Icon = (icon && ICONS[icon]) || Tag;
  return <Icon {...props} />;
}
