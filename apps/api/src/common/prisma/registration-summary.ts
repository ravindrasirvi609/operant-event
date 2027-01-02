/** Who a check-in belongs to. Never the whole registration: its QR code opens the door. */
export const REGISTRATION_SUMMARY = {
  select: {
    id: true,
    registrationNumber: true,
    user: { select: { firstName: true, lastName: true } },
  },
} as const;
