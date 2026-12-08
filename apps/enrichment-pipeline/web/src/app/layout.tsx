import type { ReactNode } from 'react';
import './globals.css';

export const metadata = {
  title: 'NOCO Ads Platform',
  description: 'Enterprise EDDM advertising platform for Northern Colorado',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
