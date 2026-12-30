'use client';

import { QRCodeSVG } from 'qrcode.react';

// QR di convalida: apre il portale partner con il codice già inserito (serve l'accesso dell'azienda giusta)
export const redeemUrl = (code: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/app?redeem=${encodeURIComponent(code)}`;

export default function QrCode({ code, size = 96, className = '' }: { code: string; size?: number; className?: string }) {
  return (
    <span className={`inline-block rounded-xl bg-white p-1.5 ${className}`}>
      <QRCodeSVG value={redeemUrl(code)} size={size} level="M" marginSize={0} aria-label={`QR code del premio ${code}`} />
    </span>
  );
}
