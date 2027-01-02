import Link from 'next/link';
import { PatternWall } from '@/components/public/pattern-wall';
import { surfaceOf } from '@/lib/events/brand';
import type { PublicOrganization } from '@/lib/events/types';

interface EventHeaderProps {
  organization: PublicOrganization;
  /** Decides the shapes, and the colour when the organization has none. */
  seed: string;
  children: React.ReactNode;
}

/** A poster in the organization's colour: the words on one side, the shapes of the event on the other. */
export function EventHeader({ organization, seed, children }: EventHeaderProps) {
  const surface = surfaceOf(organization.brandColor, seed);
  return (
    <header className="grid lg:min-h-136 lg:grid-cols-[1.35fr_1fr]" style={surface}>
      <div className="flex flex-col justify-between gap-14 px-5 py-6 sm:px-8 sm:py-8 lg:gap-20 lg:ps-[max(2rem,calc((100vw-72rem)/2+2rem))] lg:pb-14">
        <Link
          href={`/events/${organization.slug}`}
          className="inline-flex w-fit items-center gap-3 rounded-lg py-1 text-lg font-semibold underline-offset-4 outline-current hover:underline"
        >
          {organization.hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- served by the API, size unknown
            <img
              src={`/api/proxy/public/organizations/${encodeURIComponent(organization.slug)}/logo`}
              alt=""
              className="h-12 w-auto max-w-40 rounded-lg bg-white object-contain p-1.5"
            />
          ) : null}
          {organization.name}
        </Link>
        {children}
      </div>
      <div className="relative h-32 max-lg:order-first sm:h-44 lg:h-full">
        <PatternWall seed={seed} color={surface.backgroundColor} columns={6} rows={2} className="absolute inset-0 lg:hidden" />
        <PatternWall seed={seed} color={surface.backgroundColor} columns={4} rows={5} className="absolute inset-0 max-lg:hidden" />
      </div>
    </header>
  );
}
