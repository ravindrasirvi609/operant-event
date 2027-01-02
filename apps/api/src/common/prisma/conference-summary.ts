/** What somebody needs to recognize an event, whoever organizes it. */
export const CONFERENCE_SUMMARY = {
  select: {
    id: true,
    name: true,
    slug: true,
    startDate: true,
    endDate: true,
    timezone: true,
    venueName: true,
    city: true,
    country: true,
    organization: { select: { name: true, slug: true, brandColor: true } },
  },
} as const;
