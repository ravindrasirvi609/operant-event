'use client';

import { useRouter } from 'next/navigation';

/** Back to wherever the visitor came from, or to `fallback` when they opened this page directly. */
export function BackButton({ fallback, children = 'Back' }: { fallback: string; children?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className="leaf min-h-11 border-2 border-current px-3 py-2 sm:px-5 font-semibold [--leaf:1rem]"
    >
      {children}
    </button>
  );
}
