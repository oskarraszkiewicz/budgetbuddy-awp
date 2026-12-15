import type { ReactNode } from 'react';
import './globals.css';

export const metadata = {
  title: 'BudgetBuddy',
  description: 'Twój asystent finansowy',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="pl"><body>{children}</body></html>;
}
