import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  icons: { icon: '/ilc-light.png' },
  title: 'ILC Merchant Dashboard',
  description: 'Island Living Channel merchant partner rewards portal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
