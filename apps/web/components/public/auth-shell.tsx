import Link from 'next/link';
import { Logo } from '@/components/branding/logo';
import { HUES, type Hue } from '@/lib/events/brand';
import { PatternWall } from './pattern-wall';

/** A link beside the form. */
export const AUTH_LINK = 'py-2 font-medium text-primary underline-offset-4 hover:underline';

interface AuthShellProps {
  title: string;
  description?: React.ReactNode;
  hue: Hue;
  /** Which shapes the wall shows. */
  seed: string;
  /** Turns the wall while something is being sent. */
  busy?: boolean;
  /** Large words under the wall, on wide screens. */
  slogan?: React.ReactNode;
  /** Takes the place of the wall on wide screens. */
  panel?: React.ReactNode;
  children?: React.ReactNode;
}

/** Log in, sign up and the pages around them: shapes on one side, the form on the other. */
export function AuthShell({ title, description, hue, seed, busy, slogan, panel, children }: AuthShellProps) {
  const { solid, onSolid } = HUES[hue];
  return (
    <div className="grid flex-1 grid-rows-[auto_1fr] bg-card lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <div
        aria-hidden="true"
        className="overflow-hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col"
        style={{ backgroundColor: solid, color: onSolid }}
      >
        <div className="h-20 sm:h-28 lg:hidden">
          <PatternWall seed={seed} color={solid} columns={12} rows={2} busy={busy} />
        </div>
        <div className="hidden min-h-0 flex-1 lg:block">
          {panel ?? <PatternWall seed={seed} color={solid} columns={6} rows={6} busy={busy} />}
        </div>
        {slogan ? (
          <p className="display hidden p-10 text-[clamp(3rem,5.4vw,5.5rem)] lg:block xl:p-14">{slogan}</p>
        ) : null}
      </div>

      <div className="flex flex-col px-5 py-6 sm:px-10 lg:py-8">
        <Link href="/" className="w-fit rounded-lg">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 py-10">
          <div aria-live="polite" className="space-y-3">
            <h1 className="display text-5xl sm:text-6xl">{title}</h1>
            {description ? <p className="text-lg text-pretty text-muted-foreground">{description}</p> : null}
          </div>
          {children}
        </main>
        <nav aria-label="About this website" className="flex gap-6 text-sm text-muted-foreground">
          <Link href="/privacy" className="py-2 underline-offset-4 hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="py-2 underline-offset-4 hover:underline">
            Terms
          </Link>
        </nav>
      </div>
    </div>
  );
}
