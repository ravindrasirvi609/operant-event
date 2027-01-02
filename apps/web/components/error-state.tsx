'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';

/** Shown when a page crashes; `retry` renders it again. */
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page stopped working</h1>
      <p className="text-sm text-muted-foreground">
        Anything you already saved is safe. Load the page again, or go back to your conferences.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>Load again</Button>
        <ButtonLink variant="outline" href="/">
          Go to conferences
        </ButtonLink>
      </div>
    </div>
  );
}
