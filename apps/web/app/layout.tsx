import "./globals.css"
import type { Metadata, Viewport } from "next"
import ApiWake from "./_catalog/ApiWake"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
const title = "La Lotteria — Un giro al giorno, un premio"
const description = "Gira la ruota ogni giorno e vinci premi dai nostri partner. Gratis, senza rischi."

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "La Lotteria",
  openGraph: { title, description, siteName: "La Lotteria", locale: "it_IT", type: "website" },
  twitter: { card: "summary_large_image", title, description },
}

export const viewport: Viewport = { themeColor: "#0a1f6b" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="bg-royal-deep text-white font-manrope">
        {children}
        <ApiWake />
      </body>
    </html>
  )
}
