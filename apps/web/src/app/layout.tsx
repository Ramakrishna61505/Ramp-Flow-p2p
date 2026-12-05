import type { Metadata, Viewport } from 'next';
import { ThemeProvider } from '@/lib/ThemeProvider';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { NavigationTransitionLoader } from '@/components/NavigationTransitionLoader';
import './globals.css';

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
  themeColor: '#09090B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased font-sans">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-main)] antialiased selection:bg-emerald-500/30 selection:text-[var(--text-main)] font-sans">
        <ThemeProvider>
          <NavigationTransitionLoader />
          <AnnouncementBanner />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
