'use client';

import { BackButton } from '@/components/public/back-button';
import { PageBanner } from '@/components/public/page-banner';
import { PublicHeader } from '@/components/public/public-site';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { usePublicSponsors, type PublicSponsor } from '@/hooks/use-public-sponsors';
import { externalHref, hueOf } from '@/lib/events/brand';
import { SPONSOR_TIER_LABELS, SPONSOR_TIERS, type SponsorTier } from '@/lib/sponsors/types';
import { cn } from '@/lib/utils';

/** The higher the tier, the larger its logos. */
const TIERS: Record<SponsorTier, { grid: string; logo: string; minHeight: string; name: string }> = {
  PLATINUM: { grid: 'md:grid-cols-2', logo: 'h-60', minHeight: 'min-h-60', name: 'text-5xl' },
  GOLD: { grid: 'sm:grid-cols-2 lg:grid-cols-3', logo: 'h-44', minHeight: 'min-h-44', name: 'text-4xl' },
  SILVER: { grid: 'grid-cols-2 lg:grid-cols-4', logo: 'h-32', minHeight: 'min-h-32', name: 'text-2xl' },
  BRONZE: { grid: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5', logo: 'h-24', minHeight: 'min-h-24', name: 'text-xl' },
};

export function PublicSponsorsView({ conferenceId }: { conferenceId: string }) {
  const sponsorsQuery = usePublicSponsors(conferenceId);

  return (
    <>
      <PublicHeader>
        <BackButton fallback={`/conferences/${encodeURIComponent(conferenceId)}/program/view`} />
      </PublicHeader>
      <main className="pb-20">
        <PageBanner title="Sponsors" hue="mint" seed={`${conferenceId}/sponsors`}>
          <p className="text-lg text-pretty">The people who make this event possible.</p>
        </PageBanner>

        <div className="mx-auto w-full max-w-6xl px-5 pt-12 sm:px-8">
          <AsyncBoundary
            query={sponsorsQuery}
            empty={
              <div className="space-y-3 py-8">
                <h2 className="display text-4xl">No sponsors yet</h2>
                <p className="text-lg text-muted-foreground">They appear here as soon as the organizer adds them.</p>
              </div>
            }
          >
            {(sponsors) => (
              <div className="space-y-14">
                {SPONSOR_TIERS.map((tier) => {
                  const members = sponsors
                    .filter((sponsor) => sponsor.tier === tier)
                    .sort((a, b) => a.name.localeCompare(b.name));
                  return members.length > 0 ? (
                    <section key={tier} className="space-y-5">
                      <h2 className="display text-4xl">{SPONSOR_TIER_LABELS[tier]}</h2>
                      <ul className={cn('grid gap-4', TIERS[tier].grid)}>
                        {members.map((sponsor) => (
                          <Sponsor key={sponsor.id} conferenceId={conferenceId} sponsor={sponsor} />
                        ))}
                      </ul>
                    </section>
                  ) : null;
                })}
              </div>
            )}
          </AsyncBoundary>
        </div>
      </main>
    </>
  );
}

function Sponsor({ conferenceId, sponsor }: { conferenceId: string; sponsor: PublicSponsor }) {
  const { logo, minHeight, name } = TIERS[sponsor.tier];
  const { soft, ink } = hueOf(sponsor.name);
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-card">
      {sponsor.logoFileId ? (
        <div className={cn('p-6', logo)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, size unknown */}
          <img
            src={`/api/proxy/conferences/${encodeURIComponent(conferenceId)}/public-sponsors/${encodeURIComponent(sponsor.logoFileId)}/logo`}
            alt=""
            className="size-full object-contain"
            loading="lazy"
          />
        </div>
      ) : (
        // Without a logo the name takes its place.
        <div
          className={cn('flex flex-1 items-center justify-center p-5 text-center', minHeight)}
          style={{ backgroundColor: soft, color: ink }}
        >
          <h3 className={cn('display', name)}>{sponsor.name}</h3>
        </div>
      )}
      {sponsor.logoFileId || sponsor.website ? (
        <div className="p-5">
          {sponsor.logoFileId ? <h3 className="font-semibold wrap-anywhere">{sponsor.name}</h3> : null}
          {sponsor.website ? (
            <a
              href={externalHref(sponsor.website)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Visit website of ${sponsor.name}`}
              className="inline-block py-1.5 font-medium text-primary underline-offset-4 hover:underline"
            >
              Visit website
            </a>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
