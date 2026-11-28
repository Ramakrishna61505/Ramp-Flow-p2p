import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import './globals.css';

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RAMP-FLOW — Institutional INR P2P Crypto Protocol',
  description:
    'Buy & Sell USDT & USDC with INR instantly on RAMP-FLOW. Direct UPI & IMPS settlement with automated double-entry custody and transparent platform fees.',
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '32x32', type: 'image/png' },
      { url: '/rampflow-icon.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.png',
    apple: '/rampflow-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0c0d0f',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} dark h-full antialiased font-mono`}
    >
      <body className="min-h-full flex flex-col bg-[#0c0d0f] text-[#f1f3f5] antialiased selection:bg-emerald-500 selection:text-white font-mono">
        {children}
      </body>
    </html>
  );
}
