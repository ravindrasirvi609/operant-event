import { PublicSite } from '@/components/public/public-site';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicSite>{children}</PublicSite>;
}
