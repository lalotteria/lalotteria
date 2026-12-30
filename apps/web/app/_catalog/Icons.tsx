import type { SVGProps } from 'react';

// Set di icone proprie de La Lotteria: tratto morbido e riempimento a due toni.
// Stessa interfaccia di lucide (size, className, strokeWidth…) così si scambiano senza toccare il resto.
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number | string; strokeWidth?: number };

type Def = { fills?: string[]; lines?: string[]; dots?: [number, number, number][] };

function make(name: string, d: Def) {
  const Icon = ({ size = 24, strokeWidth = 1.6, ...p }: IconProps) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {d.fills?.map((x, i) => <path key={'f' + i} d={x} fill="currentColor" fillOpacity={0.22} />)}
      {d.lines?.map((x, i) => <path key={'l' + i} d={x} />)}
      {d.dots?.map(([cx, cy, r], i) => <circle key={'d' + i} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />)}
    </svg>
  );
  Icon.displayName = name;
  return Icon;
}

export const Gift = make('Gift', {
  fills: ['M4.5 11.5h15v6.8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6.8Z'],
  lines: ['M3.5 8.5a1.5 1.5 0 0 1 1.5-1.5h14a1.5 1.5 0 0 1 1.5 1.5V10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 10V8.5Z', 'M12 7v13.3', 'M12 7C12 7 10.6 3.6 8.2 4.1 6.2 4.6 6.9 7 9.3 7H12Z', 'M12 7c0 0 1.4-3.4 3.8-2.9 2 .5 1.3 2.9-1.1 2.9H12Z'],
});
export const Trophy = make('Trophy', {
  fills: ['M7.6 3.8h8.8v5.4a4.4 4.4 0 0 1-8.8 0V3.8Z'],
  lines: ['M7.6 3.8h8.8v5.4a4.4 4.4 0 0 1-8.8 0V3.8Z', 'M7.6 5.8H5.3c-.3 2.7.9 4.2 3.1 4.7', 'M16.4 5.8h2.3c.3 2.7-.9 4.2-3.1 4.7', 'M12 13.6v3.4', 'M8.8 20.2h6.4', 'M9.6 17h4.8'],
});
export const Sparkles = make('Sparkles', {
  fills: ['M10 3.8c.6 3.9 2.2 5.5 6.1 6.1-3.9.6-5.5 2.2-6.1 6.1-.6-3.9-2.2-5.5-6.1-6.1 3.9-.6 5.5-2.2 6.1-6.1Z'],
  lines: ['M18.2 14.2c.3 1.9 1 2.6 2.9 2.9-1.9.3-2.6 1-2.9 2.9-.3-1.9-1-2.6-2.9-2.9 1.9-.3 2.6-1 2.9-2.9Z', 'M17.5 3.2v2.6M16.2 4.5h2.6'],
});
export const Zap = make('Zap', {
  fills: ['M13.6 2.8 5.2 13.4h5.7l-.9 7.8 8.8-11h-5.9l.7-7.4Z'],
  lines: ['M13.6 2.8 5.2 13.4h5.7l-.9 7.8 8.8-11h-5.9l.7-7.4Z'],
});
export const Ticket = make('Ticket', {
  fills: ['M4 7.6A1.6 1.6 0 0 1 5.6 6h12.8A1.6 1.6 0 0 1 20 7.6V10a2 2 0 0 0 0 4v2.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 16.4V14a2 2 0 0 0 0-4V7.6Z'],
  lines: ['M4 7.6A1.6 1.6 0 0 1 5.6 6h12.8A1.6 1.6 0 0 1 20 7.6V10a2 2 0 0 0 0 4v2.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 16.4V14a2 2 0 0 0 0-4V7.6Z', 'M14.5 7.8v1.4M14.5 11.3v1.4M14.5 14.8v1.4'],
});
export const Layers = make('Layers', {
  fills: ['M12 4 20.2 8.2 12 12.4 3.8 8.2 12 4Z'],
  lines: ['M12 4 20.2 8.2 12 12.4 3.8 8.2 12 4Z', 'M3.8 12.2 12 16.4l8.2-4.2', 'M3.8 16 12 20.2 20.2 16'],
});
export const Star = make('Star', {
  fills: ['M12 3.8l2.4 5 5.4.7-4 3.8 1 5.4L12 16l-4.8 2.7 1-5.4-4-3.8 5.4-.7L12 3.8Z'],
  lines: ['M12 3.8l2.4 5 5.4.7-4 3.8 1 5.4L12 16l-4.8 2.7 1-5.4-4-3.8 5.4-.7L12 3.8Z'],
});
export const PartyPopper = make('PartyPopper', {
  fills: ['M4 20.2 7.6 9.8l6.6 6.6L4 20.2Z'],
  lines: ['M4 20.2 7.6 9.8l6.6 6.6L4 20.2Z', 'M12 4.2v2.4M17.6 6.2l-1.7 1.7M20 12h-2.4M13.6 9.4l1-1'],
  dots: [[19, 4.5, 1]],
});
export const Flame = make('Flame', {
  fills: ['M12 3c.5 3.3-3.6 5.2-3.6 9.2a3.6 3.6 0 0 0 7.2 0c0-1.7-.8-2.8-1.7-3.7-.2 1.5-.9 2.1-1.6 2.4C12.6 8.5 12.5 5.8 12 3Z'],
  lines: ['M12 3c.5 3.3-3.6 5.2-3.6 9.2a3.6 3.6 0 0 0 7.2 0c0-1.7-.8-2.8-1.7-3.7-.2 1.5-.9 2.1-1.6 2.4C12.6 8.5 12.5 5.8 12 3Z', 'M12 20.6a2 2 0 0 1-2-2c0-1.3 1.2-1.9 2-3 .8 1.1 2 1.7 2 3a2 2 0 0 1-2 2Z'],
});
export const Dices = make('Dices', {
  fills: ['M4 12.2a3 3 0 0 1 3-3h5.2a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5.8Z'],
  lines: ['M4 12.2a3 3 0 0 1 3-3h5.2a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5.8Z', 'M9 6.2V6a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v5.2a3 3 0 0 1-3 3h-.8'],
  dots: [[7.6, 12.6, 1], [11.6, 17, 1], [9.6, 14.8, 1]],
});
// ruota privata: una ruota con i raggi e il perno
export const Ruota = make('Ruota', {
  fills: ['M12 12 12 3.5A8.5 8.5 0 0 1 18 6L12 12Z'],
  lines: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', 'M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18'],
  dots: [[12, 12, 2], [12, 3.5, 1], [12, 20.5, 1], [3.5, 12, 1], [20.5, 12, 1], [6, 6, 1], [18, 6, 1], [6, 18, 1], [18, 18, 1]],
});

// icone delle categorie
export const Dumbbell = make('Dumbbell', {
  fills: ['M4.500 8h2.500v8H4.500zM17 8h2.500v8H17z'],
  lines: ['M4.500 8h2.500v8H4.500zM17 8h2.500v8H17z', 'M7 12h10', 'M2.500 10.200v3.600M21.500 10.200v3.600'],
});
export const Smartphone = make('Smartphone', {
  fills: ['M8.500 3h7A1.500 1.500 0 0 1 17 4.500v15a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19.500v-15A1.500 1.500 0 0 1 8.500 3Z'],
  lines: ['M8.500 3h7A1.500 1.500 0 0 1 17 4.500v15a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19.500v-15A1.500 1.500 0 0 1 8.500 3Z', 'M10.500 18h3'],
});
export const Shirt = make('Shirt', {
  fills: ['M8.500 4 4 6.500l1.800 4 2.200-1V20h8V9.500l2.200 1 1.800-4L15.500 4a3.500 3.500 0 0 1-7 0Z'],
  lines: ['M8.500 4 4 6.500l1.800 4 2.200-1V20h8V9.500l2.200 1 1.800-4L15.500 4a3.500 3.500 0 0 1-7 0Z'],
});
export const Utensils = make('Utensils', {
  fills: ['M15.500 3c-1.800 1.300-2.800 3.600-2.800 6.500V13h2.800V3Z'],
  lines: ['M15.500 3c-1.800 1.300-2.800 3.600-2.800 6.500V13h2.800V3Z', 'M15.500 13v8', 'M6 3v5a2 2 0 0 0 4 0V3', 'M8 10v11'],
});
export const House = make('House', {
  fills: ['M4 11 12 4l8 7v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19v-8Z'],
  lines: ['M4 11 12 4l8 7v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19v-8Z', 'M10 20.500v-5a2 2 0 0 1 4 0v5'],
});
export const Car = make('Car', {
  fills: ['M4 15.500v-3l1.700-4.200A2 2 0 0 1 7.600 7h8.800a2 2 0 0 1 1.900 1.300L20 12.500v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z'],
  lines: ['M4 15.500v-3l1.700-4.200A2 2 0 0 1 7.600 7h8.800a2 2 0 0 1 1.900 1.300L20 12.500v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z', 'M4.500 12.500h15', 'M6.500 16.500V18M17.500 16.500V18'],
  dots: [[7.8, 14.5, 0.9], [16.2, 14.5, 0.9]],
});
export const Plane = make('Plane', {
  fills: ['M20.500 3.500 3.500 10.300l6.200 2.400 2.400 6.200 8.400-15.400Z'],
  lines: ['M20.500 3.500 3.500 10.300l6.200 2.400 2.400 6.200 8.400-15.400Z', 'M9.700 12.700 20.500 3.500'],
});
export const Briefcase = make('Briefcase', {
  fills: ['M5.800 7.500h12.400a2.300 2.300 0 0 1 2.300 2.300v7.900a2.300 2.300 0 0 1-2.300 2.300H5.800a2.300 2.300 0 0 1-2.300-2.300V9.800a2.300 2.300 0 0 1 2.300-2.300Z'],
  lines: ['M5.800 7.500h12.400a2.300 2.300 0 0 1 2.300 2.300v7.900a2.300 2.300 0 0 1-2.300 2.300H5.800a2.300 2.300 0 0 1-2.300-2.300V9.800a2.300 2.300 0 0 1 2.300-2.300Z', 'M9 7.500V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v1.500', 'M3.500 12.800h17', 'M11 12.800v1.600h2v-1.600'],
});
export const Baby = make('Baby', {
  fills: ['M12 4.500a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z'],
  lines: ['M12 4.500a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z', 'M12 4.500c-.2-1.300.8-2 1.800-1.700', 'M10 15.800c1 .8 3 .8 4 0'],
  dots: [[9.3, 12.3, 0.9], [14.7, 12.3, 0.9]],
});
export const PawPrint = make('PawPrint', {
  fills: ['M12 13.200c-2.600 0-4.800 2-4.800 4 0 1.500 1.200 2.300 2.600 2.300 1 0 1.500-.4 2.200-.4s1.200.4 2.200.4c1.400 0 2.600-.8 2.600-2.300 0-2-2.200-4-4.800-4Z'],
  lines: ['M12 13.200c-2.600 0-4.800 2-4.800 4 0 1.500 1.200 2.300 2.600 2.300 1 0 1.500-.4 2.200-.4s1.200.4 2.200.4c1.400 0 2.600-.8 2.600-2.300 0-2-2.200-4-4.800-4Z'],
  dots: [[6.5, 10.2, 1.6], [10, 6.8, 1.7], [14, 6.8, 1.7], [17.5, 10.2, 1.6]],
});
export const Tag = make('Tag', {
  fills: ['M3.800 12.300V5.500a1.700 1.700 0 0 1 1.700-1.700h6.800l8.300 8.300a1.700 1.700 0 0 1 0 2.400l-6.400 6.400a1.700 1.700 0 0 1-2.400 0L3.800 12.300Z'],
  lines: ['M3.800 12.300V5.500a1.700 1.700 0 0 1 1.700-1.700h6.800l8.300 8.300a1.700 1.700 0 0 1 0 2.400l-6.400 6.400a1.700 1.700 0 0 1-2.400 0L3.800 12.300Z'],
  dots: [[8.2, 8.2, 1.2]],
});
