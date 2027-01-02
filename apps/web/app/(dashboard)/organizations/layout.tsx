import type { Metadata } from 'next';
import { layoutTitle } from '@/lib/navigation/page-title';

/** Only here for the title. */
export const metadata: Metadata = { title: layoutTitle('All organizations') };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
