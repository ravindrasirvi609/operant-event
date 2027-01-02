import { Bricolage_Grotesque } from 'next/font/google';
import Link from 'next/link';
import { Logo, LogoMark } from '@/components/branding/logo';
import { cn } from '@/lib/utils';

const bricolage = Bricolage_Grotesque({ variable: '--font-bricolage', subsets: ['latin'], axes: ['opsz', 'wdth'] });

/** Everything a visitor sees without an account wears this look. */
export function PublicSite({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn(bricolage.variable, 'public-site flex min-h-dvh flex-1 flex-col', className)}>{children}</div>
  );
}

interface PublicHeaderProps {
  /** Shows only the mark on phones, for when `children` need the room. */
  shortLogo?: boolean;
  children?: React.ReactNode;
}

export function PublicHeader({ shortLogo, children }: PublicHeaderProps) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-5 py-5 sm:px-8">
      <Link href="/" aria-label="Operant Event" className="rounded-lg">
        <Logo className={cn(shortLogo && 'hidden sm:flex')} />
        {shortLogo ? <LogoMark className="sm:hidden" /> : null}
      </Link>
      {children}
    </header>
  );
}

const FOOTER_LINKS = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/login', label: 'Log in' },
];

export function PublicFooter() {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8">
        <Logo />
        <nav aria-label="About this website" className="flex flex-wrap gap-x-6">
          {FOOTER_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="py-2 font-medium underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
