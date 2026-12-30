import type { ComponentType } from 'react';
import {
  Appendiabiti, Baby, Basket, Borsa, Briefcase, Caffe, Calcio, Car, Chiave, Cloche, Cuffie, Dolce, Forbici, Gelato, House, Lavaggio, Loto,
  Medaglia, Nuoto, PawPrint, Pesi, Pizza, Plane, Shirt, Smalto, Smartphone, Sneaker, Sparkles, Tag, Tennis, Utensils, type IconProps,
} from './Icons';

// Ogni sottocategoria ha la sua icona (per slug); in mancanza si usa quella della categoria, poi quella scelta dall'admin.
const BY_SLUG: Record<string, ComponentType<IconProps>> = {
  // sport
  sport: Medaglia, palestre: Pesi, palestra: Pesi, calcio: Calcio, basket: Basket, tennis: Tennis, padel: Tennis, nuoto: Nuoto,
  // ristorazione
  ristorazione: Utensils, pizzerie: Pizza, pizzeria: Pizza, 'bar-e-caffe': Caffe, bar: Caffe, ristoranti: Cloche, gelaterie: Gelato, pasticcerie: Dolce,
  // benessere
  benessere: Sparkles, parrucchieri: Forbici, 'centri-estetici': Smalto, spa: Loto,
  // shopping
  shopping: Borsa, abbigliamento: Appendiabiti, calzature: Sneaker, elettronica: Cuffie,
  // auto
  auto: Car, autolavaggi: Lavaggio, officine: Chiave,
};

const BY_KEY: Record<string, ComponentType<IconProps>> = {
  dumbbell: Pesi, smartphone: Smartphone, shirt: Shirt, sparkles: Sparkles, utensils: Utensils, home: House, car: Car, plane: Plane,
  briefcase: Briefcase, baby: Baby, paw: PawPrint, 'shopping-bag': Borsa,
};

export const CATEGORY_ICON_KEYS = Object.keys(BY_KEY);

export function categoryIconFor(icon?: string | null, slug?: string | null) {
  return (slug && BY_SLUG[slug]) || (icon && BY_KEY[icon]) || Tag;
}

export default function CategoryIcon({ icon, slug, ...props }: { icon?: string | null; slug?: string | null } & IconProps) {
  const Icon = categoryIconFor(icon, slug);
  return <Icon {...props} />;
}
