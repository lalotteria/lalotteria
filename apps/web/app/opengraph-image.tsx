import { ImageResponse } from 'next/og'

export const alt = 'La Lotteria — Un giro al giorno, un premio'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
          justifyContent: 'center', padding: 80, color: 'white',
          background: 'linear-gradient(135deg, #022664 0%, #03307f 55%, #0a1540 100%)',
        }}
      >
        <div style={{ display: 'flex', fontSize: 84, fontWeight: 800 }}>
          <span style={{ color: '#fb621f' }}>La</span>
          <span>Lotteria</span>
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, marginTop: 40, lineHeight: 1.1 }}>
          Un giro al giorno,
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, color: '#ffc01c', lineHeight: 1.1 }}>
          un premio.
        </div>
        <div style={{ fontSize: 30, marginTop: 36, color: '#b8c4e6' }}>
          Gira la ruota, vinci premi dai nostri partner. Gratis, ogni giorno.
        </div>
      </div>
    ),
    size
  )
}
