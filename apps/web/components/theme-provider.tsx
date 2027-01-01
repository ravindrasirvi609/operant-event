'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useSelectedLayoutSegment } from 'next/navigation';
import type { ReactNode } from 'react';

/** Dark mode covers the organizer workspace only; other screens still use fixed light colours. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const inWorkspace = useSelectedLayoutSegment() === '(dashboard)';
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
      forcedTheme={inWorkspace ? undefined : 'light'}
    >
      {children}
    </NextThemesProvider>
  );
}
