import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button-link';
import { SponsorForm } from '@/components/sponsors/sponsor-form';
import { SponsorTable } from '@/components/sponsors/sponsor-table';

export const metadata: Metadata = { title: 'Sponsors' };

export default async function SponsorsPage({
  params,
}: {
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = await params;

  return (
    <div className="w-full min-w-0 max-w-none space-y-6">
      <ButtonLink variant="outline" href={`/conferences/${encodeURIComponent(conferenceId)}/sponsors/view`}>
        View public sponsors page
      </ButtonLink>

      <section className="w-full min-w-0">
        <SponsorTable conferenceId={conferenceId} />
      </section>

      <section className="w-full min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <SponsorForm conferenceId={conferenceId} />
      </section>
    </div>
  );
}
