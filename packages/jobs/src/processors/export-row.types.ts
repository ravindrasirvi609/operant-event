/** What each export needs of the database rows, with the names that make an id readable. */
export interface Person {
  firstName: string;
  lastName: string;
  email: string;
}

export interface AbstractRow {
  id: string;
  submissionNumber: string | null;
  title: string;
  submissionType: string;
  status: string;
  track: { name: string } | null;
  submittedAt: Date | null;
}

export interface RegistrationRow {
  id: string;
  registrationNumber: string;
  user: Person;
  registrationType: { name: string; category: { name: string } };
  status: string;
  totalAmount: { toString(): string };
  currency: string;
  registeredAt: Date;
}

export interface PaymentRow {
  id: string;
  order: { orderNumber: string; registration: { registrationNumber: string; user: Person } };
  provider: string;
  amount: { toString(): string };
  currency: string;
  status: string;
  reference: string | null;
  paidAt: Date | null;
}

export interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: Date;
}
