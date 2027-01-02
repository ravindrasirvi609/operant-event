import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/public/legal-page';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What Operant Event knows about you, who sees it, and how to delete it.',
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" hue="mint" updated="2 January 2027">
      {(us) => (
        <>
          <p>
            Operant Event is run by {us}. Organizers use it to run conferences. This page says what we keep about you,
            who can see it, and what you can do about it.
          </p>

          <LegalSection title="What we keep">
            <ul>
              <li>
                <strong>Your account:</strong> your name, email address and password. The password is stored in a form
                that nobody can read, including us.
              </li>
              <li>
                <strong>Your logins:</strong> the time, the IP address and the browser or device, so that you can see
                and end them yourself.
              </li>
              <li>
                <strong>What you do at events:</strong> registrations, tickets, check-ins, abstracts and their authors,
                reviews, talks, feedback and certificates.
              </li>
              <li>
                <strong>Payments:</strong> amounts, invoices, references and any proof of payment you upload. When you
                pay online, the payment provider takes your card or bank details. We never receive them.
              </li>
              <li>
                <strong>What organizers add:</strong> they can enter speakers, authors, reviewers and participants
                themselves, or import them from a list.
              </li>
              <li>
                <strong>Changes by organizers:</strong> who changed what in an organization, when, and from
                which IP address and browser.
              </li>
            </ul>
          </LegalSection>

          <LegalSection title="Why we keep it">
            <p>
              To run your account and the events you take part in, to send you the emails that belong to them, to keep
              the service secure, and to meet legal duties such as keeping payment records. We do not sell your data,
              and we do not use it for advertising.
            </p>
          </LegalSection>

          <LegalSection title="Who can see it">
            <ul>
              <li>
                <strong>The organizer of an event</strong> sees what you submit to that event. Organizers decide what
                they do with it and answer for it themselves.
              </li>
              <li>
                <strong>Reviewers</strong> see the abstracts they are asked to review.
              </li>
              <li>
                <strong>Everybody</strong> can see what an organizer publishes, such as the programme with its speakers.
                Anyone who has the code of a certificate can check whose it is.
              </li>
              <li>
                <strong>Companies that work for us</strong> provide the servers, file storage, email delivery and online
                payments. They only get what they need for that.
              </li>
              <li>
                <strong>Authorities</strong>, when the law requires it.
              </li>
            </ul>
          </LegalSection>

          <LegalSection title="Cookies">
            <p>
              We only use cookies the website needs: two that keep you logged in, and one that remembers which
              organization you work in. Your browser also remembers whether you prefer light or dark. There are no
              advertising or tracking cookies.
            </p>
          </LegalSection>

          <LegalSection id="deletion" title="Deleting your account">
            <p>
              You can delete your account on your <Link href="/account">account page</Link>. It is closed at once. For
              30 days you can still log in and keep it. After that, the following happens:
            </p>
            <ul>
              <li>Your name, email address, password, logins, notifications and team memberships are removed.</li>
              <li>The certificate files with your name on them are deleted.</li>
              <li>
                Registrations, payments, check-ins, reviews and feedback stay without your name, because organizers need
                them for their records.
              </li>
            </ul>
            <p>Some things keep your name, because they are not only yours:</p>
            <ul>
              <li>Invoices and proofs of payment, which have to be kept as financial records.</li>
              <li>Abstracts with their list of authors, and the published programme.</li>
              <li>Entries an organizer made about you, records of their changes, and lists they have downloaded.</li>
            </ul>
            <p>To have one of these changed or removed, write to the organizer of the event or to us.</p>
          </LegalSection>

          <LegalSection title="Your rights">
            <p>
              You can ask us what we keep about you, get a copy, and have it corrected or deleted. Write to the address
              below. If our answer does not satisfy you, you can complain to the data protection authority where you
              live.
            </p>
          </LegalSection>

          <LegalSection title="Changes to this page">
            <p>When something important changes, we change this page and the date at the top.</p>
          </LegalSection>
        </>
      )}
    </LegalPage>
  );
}
