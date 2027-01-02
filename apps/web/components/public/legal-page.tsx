import type { Hue } from '@/lib/events/brand';
import { loadCompany, type Company } from '@/lib/legal/company';
import { PageBanner } from './page-banner';
import { PublicFooter, PublicHeader } from './public-site';

interface LegalPageProps {
  title: string;
  hue: Hue;
  /** When the text last changed, e.g. "2 January 2027". */
  updated: string;
  /** `us` names the company, or shows where its name goes until it is filled in. */
  children: (us: string) => React.ReactNode;
}

/** Privacy and terms: one readable column under the title. */
export async function LegalPage({ title, hue, updated, children }: LegalPageProps) {
  const company = await loadCompany();
  return (
    <>
      <PublicHeader />
      <main className="w-full pb-16">
        <PageBanner title={title} hue={hue} seed={title}>
          <p className="text-lg">Last changed on {updated}</p>
        </PageBanner>
        <div className="mx-auto w-full max-w-6xl px-5 pt-10 sm:px-8">
          <div className="max-w-[68ch] space-y-10 text-lg leading-relaxed text-pretty">
            {company ? null : (
              <p role="note" className="rounded-xl bg-card p-5 font-medium ring-2 ring-brand">
                This is a draft and not in force yet: the details of the company that runs this website are still
                missing.
              </p>
            )}
            {children(company?.name ?? '[company name]')}
            <Contact company={company} />
          </div>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      className="space-y-4 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
    >
      <h2 className="display text-3xl sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

function Contact({ company }: { company: Company | null }) {
  return (
    <LegalSection id="contact" title="Contact">
      {company ? (
        <address className="whitespace-pre-line not-italic">
          {company.name}
          {'\n'}
          {company.address}
          {'\n'}
          <a href={`mailto:${company.email}`}>{company.email}</a>
        </address>
      ) : (
        <p>The name, address and email address will be here.</p>
      )}
    </LegalSection>
  );
}
