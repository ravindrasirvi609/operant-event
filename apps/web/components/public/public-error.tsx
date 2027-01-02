'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { MAIN_ACTION } from './main-action';

/** Shown when a page for visitors fails; `retry` renders it again. */
export function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      role="alert"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-start justify-center gap-6 px-5 py-20 sm:px-8"
    >
      <h1 className="display text-5xl sm:text-6xl">This page didn&apos;t load</h1>
      <p className="max-w-xl text-lg text-muted-foreground">The server may be busy. Try again in a moment.</p>
      <Button onClick={() => retry()} className={MAIN_ACTION}>
        Load again
      </Button>
    </main>
  );
}
