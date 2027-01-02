
export const SPONSOR_TIERS = ['PLATINUM', 'GOLD', 'SILVER', 'BRONZE'] as const;
export type SponsorTier = (typeof SPONSOR_TIERS)[number];

export const SPONSOR_TIER_LABELS: Record<SponsorTier, string> = {
  PLATINUM: 'Platinum',
  GOLD: 'Gold',
  SILVER: 'Silver',
  BRONZE: 'Bronze',
};

export const PAYMENT_STATUSES = ['PENDING', 'INVOICED', 'PAID'] as const;
export type SponsorPaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SPONSOR_PAYMENT_STATUS_LABELS: Record<SponsorPaymentStatus, string> = {
  PENDING: 'Pending',
  INVOICED: 'Invoiced',
  PAID: 'Paid',
};

export interface Sponsor {
  id: string;
  conferenceId: string;
  name: string;
  tier: SponsorTier;
  contactName: string | null;
  contactEmail: string | null;
  website: string | null;
  notes: string | null;
  paymentStatus: SponsorPaymentStatus;
  logoFileId: string | null;
}
