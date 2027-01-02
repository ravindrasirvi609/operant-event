import { Badge } from '@/components/ui/badge';
import { SPONSOR_TIER_LABELS, type SponsorTier } from '@/lib/sponsors/types';

const VARIANTS: Record<SponsorTier, 'default' | 'secondary' | 'outline'> = {
  PLATINUM: 'default',
  GOLD: 'default',
  SILVER: 'secondary',
  BRONZE: 'outline',
};

export function SponsorTierBadge({ tier }: { tier: SponsorTier }) {
  return <Badge variant={VARIANTS[tier]}>{SPONSOR_TIER_LABELS[tier]}</Badge>;
}
