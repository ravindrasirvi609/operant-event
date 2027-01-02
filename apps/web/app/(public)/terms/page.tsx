import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/public/legal-page';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'The rules for using Operant Event, for participants and organizers.',
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms" hue="sun" updated="2 January 2027">
      {(us) => (
        <>
          <p>
            These are the rules for using Operant Event, which is run by {us}. By creating an account you agree to them.
          </p>

          <LegalSection title="Your account">
            <ul>
              <li>Give your real name and an email address that is yours.</li>
              <li>Keep your password to yourself, and tell us if somebody else may have it.</li>
              <li>
                You can delete your account at any time. The <Link href="/privacy#deletion">privacy page</Link> says
                what happens then.
              </li>
            </ul>
          </LegalSection>

          <LegalSection title="Events belong to their organizers">
            <p>
              We provide the software. The organizer of an event decides its programme, prices, reviews and rules, and
              is the one you make an agreement with when you register. Questions about an event, including cancellations
              and refunds, go to its organizer.
            </p>
          </LegalSection>

          <LegalSection title="What you upload">
            <p>
              Abstracts, files and texts stay yours. You allow us and the organizer to store, show and process them as
              far as the event needs it. Only upload what you have the right to share.
            </p>
          </LegalSection>

          <LegalSection title="What is not allowed">
            <ul>
              <li>Breaking the law, or harming or deceiving other people.</li>
              <li>Trying to reach data that is not meant for you, or disturbing the service.</li>
              <li>Sending unwanted messages through Operant Event.</li>
            </ul>
            <p>We can suspend accounts and organizations that do this.</p>
          </LegalSection>

          <LegalSection title="For organizers">
            <ul>
              <li>
                You are responsible for your events, for what your team does, and for the data of the people who take
                part. Use that data only for your event, and follow the data protection law that applies to you.
              </li>
              <li>You collect the fees of your participants, and pay the refunds and taxes that go with them.</li>
              <li>Every organization keeps at least one owner.</li>
            </ul>
          </LegalSection>

          <LegalSection title="Plans">
            <p>
              A plan decides how many events an organization can have published at a time, how many registrations each of
              them can take, and how many people can be on the team. You see your plan and how much of it you use in the
              organization settings.
            </p>
            <p>
              We agree on paid plans and their price with you directly. When a paid plan ends, the limits of the free
              plan apply. Nothing is deleted then, but you cannot add anything above those limits.
            </p>
          </LegalSection>

          <LegalSection title="When something goes wrong">
            <p>
              We work to keep the service running and your data safe, but we cannot promise that it is always available
              or free of errors. Keep copies of what you cannot do without. Nothing here limits rights that the law
              gives you.
            </p>
          </LegalSection>

          <LegalSection title="Changes to these terms">
            <p>When something important changes, we change this page and the date at the top.</p>
          </LegalSection>
        </>
      )}
    </LegalPage>
  );
}
