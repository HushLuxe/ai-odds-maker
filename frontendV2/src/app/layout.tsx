import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI Odds Maker - 0G Prediction Market',
  description: 'AI-powered prediction markets with real-time odds generation on 0G',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
