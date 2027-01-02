import { ButtonLink } from '@/components/ui/button-link';
import { HUES } from '@/lib/events/brand';
import { PatternWall } from './pattern-wall';
import { MAIN_ACTION } from './main-action';
import { PublicHeader } from './public-site';

export function PageNotFound() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-5 py-10 sm:px-8">
        <div aria-hidden="true" className="display flex items-center gap-[0.04em] text-[clamp(9rem,30vw,22rem)]">
          <span>4</span>
          <span className="relative h-[0.72em] w-[0.56em] overflow-hidden rounded-full">
            <PatternWall
              seed="not-found"
              color={HUES.pink.solid}
              columns={3}
              rows={4}
              className="absolute inset-0"
            />
          </span>
          <span>4</span>
        </div>
        <div className="space-y-4">
          <h1 className="display text-5xl">Page not found</h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            The address may be mistyped, or the page may have been moved or removed.
          </p>
        </div>
        <ButtonLink href="/" className={`${MAIN_ACTION} w-fit`}>
          Go to the start page
        </ButtonLink>
      </main>
    </>
  );
}
