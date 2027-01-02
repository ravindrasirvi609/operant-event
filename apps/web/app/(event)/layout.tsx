import { PublicFooter, PublicSite } from '@/components/public/public-site';

/** The organization leads these pages, so our own name only stands at the end. */
export default function EventLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicSite>
      {children}
      <PublicFooter />
    </PublicSite>
  );
}
