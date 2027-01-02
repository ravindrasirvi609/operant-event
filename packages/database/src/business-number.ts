import type { Prisma } from '@prisma/client';

/**
 * Takes the next human-friendly number, e.g. REG-000123. Call it inside the
 * transaction that stores the number: the counter row stays locked until then,
 * so simultaneous callers queue up and a rolled-back number is not lost.
 *
 * REG, ORD, CERT and A (abstracts) count per conference; INV counts per organization, which
 * is the one issuing invoices.
 */
export async function nextBusinessNumber(
  tx: Prisma.TransactionClient,
  prefix: 'REG' | 'ORD' | 'CERT' | 'INV' | 'A',
  scopeId: string,
): Promise<string> {
  const { lastValue } = await tx.numberSequence.upsert({
    where: { scopeId_prefix: { scopeId, prefix } },
    create: { scopeId, prefix, lastValue: 1 },
    update: { lastValue: { increment: 1 } },
  });
  return `${prefix}-${String(lastValue).padStart(6, '0')}`;
}
