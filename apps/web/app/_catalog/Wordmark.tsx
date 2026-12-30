// Marchio testuale unico: stesse proporzioni in header, pop-up e footer
const SIZES = {
  sm: 'text-xl',
  md: 'text-[1.6rem] md:text-[1.75rem]',
  lg: 'text-3xl md:text-[2.1rem]',
} as const;

export default function Wordmark({ size = 'md', glow = false, className = '' }: { size?: keyof typeof SIZES; glow?: boolean; className?: string }) {
  return (
    <span className={`inline-block font-baloo font-extrabold leading-none tracking-[-0.025em] whitespace-nowrap ${SIZES[size]} ${className}`}>
      <span className={`text-orange ${glow ? 'text-glow' : ''}`}>La</span>
      <span className="text-white">Lotteria</span>
    </span>
  );
}
