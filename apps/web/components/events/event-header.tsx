import Link from 'next/link';
import { brandStyle } from '@/lib/events/brand';
import type { PublicOrganization } from '@/lib/events/types';

export function EventHeader({ organization, children }: { organization: PublicOrganization; children: React.ReactNode }) {
  return (
    <header className="bg-primary text-primary-foreground" style={brandStyle(organization.brandColor)}>
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:py-12">
        <Link href={`/events/${organization.slug}`} className="inline-flex items-center gap-3 font-medium">
          {organization.hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- served by the API, size unknown
            <img
              src={`/api/proxy/public/organizations/${encodeURIComponent(organization.slug)}/logo`}
              alt=""
              className="h-10 w-auto max-w-40 rounded bg-white object-contain p-1"
            />
          ) : null}
          {organization.name}
        </Link>
        {children}
      </div>
    </header>
  );
}
