import { mapAbstractRow, mapAuditLogRow, mapPaymentRow, mapRegistrationRow } from './export-rows';

const asha = { firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' };

describe('export rows', () => {
  it('says whose abstract it is and in which track', () => {
    const abstract = {
      id: 'abs-1',
      submissionNumber: 'ABS-000001',
      title: 'A Study',
      submissionType: 'ORAL',
      status: 'ACCEPTED',
      track: { name: 'Cardiology' },
      submittedAt: new Date('2027-01-01T00:00:00.000Z'),
    };
    expect(mapAbstractRow(abstract, asha)).toEqual({
      submissionNumber: 'ABS-000001',
      title: 'A Study',
      track: 'Cardiology',
      submissionType: 'ORAL',
      status: 'ACCEPTED',
      submittedBy: 'Asha Rao',
      email: 'asha@example.com',
      submittedAt: '2027-01-01T00:00:00.000Z',
      id: 'abs-1',
    });
    expect(mapAbstractRow({ ...abstract, track: null, submittedAt: null }, undefined)).toMatchObject({
      track: null,
      submittedBy: '',
      submittedAt: null,
    });
  });

  it('names the registrant and the category', () => {
    expect(
      mapRegistrationRow({
        id: 'reg-1',
        registrationNumber: 'REG-000001',
        user: asha,
        registrationType: { name: 'Early bird', category: { name: 'Student' } },
        status: 'CONFIRMED',
        totalAmount: { toString: () => '150.00' },
        currency: 'USD',
        registeredAt: new Date('2027-01-01T00:00:00.000Z'),
      }),
    ).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@example.com',
      category: 'Student',
      type: 'Early bird',
      totalAmount: '150.00',
      registeredAt: '2027-01-01T00:00:00.000Z',
    });
  });

  it('names the payer, and leaves the date of an unpaid payment empty', () => {
    expect(
      mapPaymentRow({
        id: 'pay-1',
        order: { orderNumber: 'ORD-000001', registration: { registrationNumber: 'REG-000001', user: asha } },
        provider: 'razorpay',
        amount: { toString: () => '100.00' },
        currency: 'INR',
        status: 'SUCCESS',
        reference: null,
        paidAt: null,
      }),
    ).toMatchObject({ orderNumber: 'ORD-000001', name: 'Asha Rao', amount: '100.00', paidAt: null });
  });

  it('names who did what', () => {
    expect(
      mapAuditLogRow(
        {
          id: 'log-1',
          action: 'organization.update',
          entityType: 'organization',
          entityId: 'org-1',
          createdAt: new Date('2027-01-01T00:00:00.000Z'),
        },
        asha,
      ),
    ).toMatchObject({ actor: 'Asha Rao', action: 'organization.update', createdAt: '2027-01-01T00:00:00.000Z' });
  });
});
