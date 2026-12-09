'use client';

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { motion, animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'framer-motion';
import { companyColor } from '../../../lib/api';

// Uno spicchio: un'azienda (ruota generale) oppure un premio (ruota della singola azienda)
export type WheelItem = { id: string; name: string; color: string | null };

export type WheelHandle = { spinTo: (companyId: string) => Promise<void>; resumeIdle: () => void };

const SIZE = 500;
const C = SIZE / 2;
const R = C - 12;
const IDLE_SECONDS = 11;

const point = (deg: number, r: number) => {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
};

function slicePath(from: number, to: number) {
  const [x0, y0] = point(from, R);
  const [x1, y1] = point(to, R);
  return `M ${C} ${C} L ${x0} ${y0} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
}

function textColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#0a1540' : '#ffffff';
}

export default function CrazyWheel({ companies, ref, onSpinClick, canSpin = true }: { companies: WheelItem[]; ref?: React.Ref<WheelHandle>; onSpinClick?: () => void; canSpin?: boolean }) {
  const reduce = useReducedMotion();
  const rotate = useMotionValue(0);
  const scale = useMotionValue(1);
  const idle = useRef<AnimationPlaybackControls | null>(null);
  const spin = useRef<AnimationPlaybackControls | null>(null);
  const pulseAnim = useRef<AnimationPlaybackControls | null>(null);
  const [isHovering, setIsHovering] = useState(false);
  const n = companies.length;
  const slice = n ? 360 / n : 360;

  const startIdle = useCallback(() => {
    idle.current?.stop();
    if (reduce) return;
    idle.current = animate(rotate, rotate.get() + 360, { duration: IDLE_SECONDS, ease: 'linear', repeat: Infinity });
  }, [reduce, rotate]);

  useEffect(() => {
    startIdle();
    if (!reduce && !isHovering) {
      pulseAnim.current?.stop();
      pulseAnim.current = animate(scale, [1, 1.08, 1], {
        duration: 2,
        repeat: Infinity,
        ease: 'easeInOut',
      });
    }
    return () => {
      idle.current?.stop();
      spin.current?.stop();
      pulseAnim.current?.stop();
    };
  }, [startIdle, reduce, isHovering]);

  useImperativeHandle(ref, () => ({
    spinTo: async (companyId: string) => {
      const index = companies.findIndex((c) => c.id === companyId);
      idle.current?.stop();
      pulseAnim.current?.stop();
      const current = rotate.get();
      const center = index >= 0 ? (index + 0.5) * slice : 0;
      const jitter = (Math.random() - 0.5) * slice * 0.6;
      const delta = (((-center - jitter - current) % 360) + 360) % 360;
      const target = current + (reduce ? 0 : 360 * 5) + delta;
      spin.current = animate(rotate, target, {
        duration: reduce ? 0.4 : 3,
        ease: [0.15, 0.85, 0.25, 1],
      });
      await spin.current;
      spin.current = null;
    },
    resumeIdle: startIdle,
  }), [companies, slice, reduce, rotate, startIdle]);

  const fontSize = Math.max(11, Math.min(19, ((2 * Math.PI * R * 0.6) / Math.max(n, 1)) * 0.3));
  const maxChars = Math.floor((R * 0.66) / (fontSize * 0.62));

  const handleClick = useCallback(() => {
    console.log('🎡 GIRA button clicked! onSpinClick available:', !!onSpinClick);
    if (onSpinClick) {
      onSpinClick();
    } else {
      console.warn('⚠️ onSpinClick prop is not defined');
    }
  }, [onSpinClick]);

  return (
    <div className="relative w-full max-w-[500px] mx-auto">
      <div aria-hidden className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[18px] border-r-[18px] border-t-[34px] border-l-transparent border-r-transparent border-t-white drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]" />
      
      <div className="relative aspect-square">
        <motion.svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Ruota con ${n} spicchi: ${companies.map((c) => c.name).join(', ')}`}
          style={{ rotate }}
          className="w-full h-full drop-shadow-[0_0_60px_rgba(255,192,28,0.25)]"
        >
          <circle cx={C} cy={C} r={C - 2} fill="#0a1540" stroke="#ffc01c" strokeOpacity={0.6} strokeWidth={8} />
          {companies.map((company, i) => {
            const fill = companyColor(company, i);
            const mid = (i + 0.5) * slice;
            const name = company.name.toUpperCase();
            const label = name.length > maxChars ? `${name.slice(0, maxChars - 1)}…` : name;
            return (
              <g key={company.id}>
                <path d={n === 1 ? '' : slicePath(i * slice, (i + 1) * slice)} fill={fill} stroke="#0a1540" strokeWidth={2} />
                {n === 1 && <circle cx={C} cy={C} r={R} fill={fill} />}
                <text
                  transform={`rotate(${mid - 90} ${C} ${C})`}
                  x={C + R - 18}
                  y={C}
                  textAnchor="end"
                  dominantBaseline="central"
                  fill={textColor(fill)}
                  fontSize={fontSize}
                  fontWeight={800}
                  fontFamily='"Baloo 2", sans-serif'
                  letterSpacing={0.5}
                >
                  {label}
                </text>
              </g>
            );
          })}
          {companies.map((_, i) => {
            const [x, y] = point(i * slice, R + 2);
            return <circle key={i} cx={x} cy={y} r={5} fill="#ffc01c" stroke="#0a1540" strokeWidth={1.5} />;
          })}
          <circle cx={C} cy={C} r={48} fill="#0a1540" stroke="#ffffff" strokeWidth={6} />
          <circle cx={C} cy={C} r={30} fill="url(#hub)" />
          <defs>
            <radialGradient id="hub">
              <stop offset="0%" stopColor="#ffc01c" />
              <stop offset="100%" stopColor="#fb621f" />
            </radialGradient>
          </defs>
        </motion.svg>

        {/* GIRA Button (solo se canSpin) */}
        {canSpin && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <motion.button
              type="button"
              onClick={handleClick}
              onMouseEnter={() => setIsHovering(true)}
              onMouseLeave={() => setIsHovering(false)}
              style={{ scale }}
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.95 }}
              className="w-28 h-28 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-lg shadow-[0_10px_40px_-10px_rgba(251,98,31,0.8)] hover:shadow-[0_15px_50px_-5px_rgba(251,98,31,1)] active:shadow-[0_5px_20px_-5px_rgba(251,98,31,0.6)] transition-shadow flex items-center justify-center cursor-pointer border-4 border-white/20 hover:border-white/40"
            >
              GIRA
            </motion.button>
          </div>
        )}

      </div>
    </div>
  );
}
