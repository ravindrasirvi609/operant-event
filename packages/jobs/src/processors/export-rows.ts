import type { AbstractRow, AuditLogRow, PaymentRow, Person, RegistrationRow } from './export-row.types';

const nameOf = (person: Person | undefined): string =>
  person ? `${person.firstName} ${person.lastName}`.trim() : '';

/** One flat-row mapper per export type — keeps the exact column set independently reviewable and testable per type. */
export function mapAbstractRow(row: AbstractRow, submitter: Person | undefined): Record<string, unknown> {
  return {
    submissionNumber: row.submissionNumber,
    title: row.title,
    track: row.track?.name ?? null,
    submissionType: row.submissionType,
    status: row.status,
    submittedBy: nameOf(submitter),
    email: submitter?.email ?? null,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    id: row.id,
  };
}

export function mapRegistrationRow(row: RegistrationRow): Record<string, unknown> {
  return {
    registrationNumber: row.registrationNumber,
    name: nameOf(row.user),
    email: row.user.email,
    category: row.registrationType.category.name,
    type: row.registrationType.name,
    status: row.status,
    totalAmount: row.totalAmount.toString(),
    currency: row.currency,
    registeredAt: row.registeredAt.toISOString(),
    id: row.id,
  };
}

export function mapPaymentRow(row: PaymentRow): Record<string, unknown> {
  return {
    orderNumber: row.order.orderNumber,
    registrationNumber: row.order.registration.registrationNumber,
    name: nameOf(row.order.registration.user),
    email: row.order.registration.user.email,
    provider: row.provider,
    amount: row.amount.toString(),
    currency: row.currency,
    status: row.status,
    reference: row.reference,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    id: row.id,
  };
}

export function mapAuditLogRow(row: AuditLogRow, actor: Person | undefined): Record<string, unknown> {
  return {
    createdAt: row.createdAt.toISOString(),
    actor: nameOf(actor),
    actorEmail: actor?.email ?? null,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    id: row.id,
  };
}
