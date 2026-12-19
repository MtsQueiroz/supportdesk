import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './responsive.css';

export const metadata: Metadata = {
  title: { default: 'SupportDesk', template: '%s | SupportDesk' },
  description: 'Manage support requests, customer conversations, and ticket assignments.',
};

export default function RootLayout({ children }: { children: ReactNode; }) {
  return <html lang="en"><body>{children}</body></html>;
}
