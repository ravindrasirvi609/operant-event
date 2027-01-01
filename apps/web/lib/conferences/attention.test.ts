import { describe, expect, it } from 'vitest';
import { attentionItems } from './attention';

const base = { conferenceId: 'c-1', status: 'OPEN' as const, canPublish: true };

describe('attentionItems', () => {
  it('counts abstracts waiting for a decision across their statuses', () => {
    const items = attentionItems({
      ...base,
      abstractsByStatus: { SUBMITTED: 3, UNDER_REVIEW: 2, RESUBMITTED: 1, ACCEPTED: 9, DRAFT: 4 },
    });
    expect(items).toEqual([
      expect.objectContaining({ title: '6 abstracts awaiting a decision', href: '/conferences/c-1/abstracts?status=awaiting' }),
    ]);
  });

  it('uses the singular and puts payments first', () => {
    const items = attentionItems({ ...base, paymentsToVerify: 1, overdueReviews: 1 });
    expect(items.map((item) => item.title)).toEqual(['1 payment to verify', '1 overdue review']);
  });

  it('leaves out zero and unknown counts', () => {
    expect(attentionItems({ ...base, paymentsToVerify: 0, overdueReviews: undefined, abstractsByStatus: {} })).toEqual([]);
  });

  it('asks only people who can publish to publish a draft', () => {
    expect(attentionItems({ ...base, status: 'DRAFT' })[0].title).toBe('Publish the conference');
    expect(attentionItems({ ...base, status: 'DRAFT', canPublish: false })).toEqual([]);
  });
});
