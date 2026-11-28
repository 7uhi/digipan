import type { Metadata, Viewport } from 'next';
import { Nunito } from 'next/font/google';
import { ServiceWorkerRegistration } from '@/components/pwa/service-worker-registration';
import { Toaster } from '@/components/ui/sonner';
import { SyncEngine } from '@/hooks/use-sync';
import splashScreens from '@/lib/splash-screens.json';
import './globals.css';

// Self-hosted by Next.js, so the font also works offline.
const nunito = Nunito({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-nunito', display: 'swap' });

export const metadata: Metadata = {
  title: 'DigiPan — My pantry',
  description: 'Keep track of your groceries and find what to use next.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'DigiPan', statusBarStyle: 'default', startupImage: splashScreens },
  // Next.js writes `capable` as the generic mobile-web-app-capable tag, but iOS only
  // shows the launch screens (startupImage) when it sees the Apple-specific one.
  other: { 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FBF7F0',
  // Lets the layout use the full screen; globals.css pads around the notch and home bar.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        {children}
        <Toaster position="top-center" />
        <ServiceWorkerRegistration />
        <SyncEngine />
      </body>
    </html>
  );
}
