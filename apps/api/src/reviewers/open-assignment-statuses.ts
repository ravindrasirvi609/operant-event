/** The reviewer still has to answer. The database allows one per abstract. */
export const OPEN_ASSIGNMENT_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'OVERDUE',
] as const;
