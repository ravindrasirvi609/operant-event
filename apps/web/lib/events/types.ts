/** Mirrors apps/api/src/public-events/public-events.service.ts. */
export interface PublicOrganization {
  name: string;
  slug: string;
  website: string | null;
  brandColor: string | null;
  hasLogo: boolean;
}

export interface PublicEventSummary {
  name: string;
  slug: string;
  startDate: string;
  endDate: string;
  timezone: string;
  city: string | null;
  country: string | null;
}

/** One of the upcoming events of all organizations. */
export interface DirectoryEvent extends PublicEventSummary {
  id: string;
  venueName: string | null;
  organization: PublicOrganization;
  registrationOpen: boolean;
  abstractsOpen: boolean;
}

export interface PublicOrganizationPage {
  organization: PublicOrganization;
  events: PublicEventSummary[];
}

export interface PublicEventPage {
  organization: PublicOrganization;
  event: PublicEventSummary & {
    id: string;
    description: string | null;
    venueName: string | null;
    venueAddress: string | null;
    website: string | null;
    contactEmail: string | null;
  };
  abstracts: { isOpen: boolean; closesAt: string | null };
  registration: {
    isOpen: boolean;
    closesAt: string | null;
    categories: { name: string; description: string | null; price: string; currency: string }[];
  };
}
