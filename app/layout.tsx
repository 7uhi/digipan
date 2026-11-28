import type { Metadata, Viewport } from 'next';
import { ServiceWorkerRegistration } from '@/components/pwa/service-worker-registration';
import { Toaster } from '@/components/ui/sonner';
import { SyncEngine } from '@/hooks/use-sync';
import splashScreens from '@/lib/splash-screens.json';
import './globals.css';

export const metadata: Metadata = {
  title: 'DigiPan — My pantry',
  description: 'Keep track of your groceries and find what to use next.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'DigiPan', statusBarStyle: 'default', startupImage: splashScreens },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#193f32',
  // Lets the layout use the full screen; globals.css pads around the notch and home bar.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-center" />
        <ServiceWorkerRegistration />
        <SyncEngine />
      </body>
    </html>
  );
}
