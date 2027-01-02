import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { PaymentsService } from './payments.service';
import type { FilesService } from '../files/files.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { PaymentProvider } from './providers/payment-provider.interface';
import type { InvoicesService } from '../invoices/invoices.service';
function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const base = {
    webhookEvent: { create: jest.fn().mockResolvedValue(undefined) },
    payment: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
    order: { update: jest.fn(), findFirst: jest.fn() },
    registration: { update: jest.fn() },
    /** Locking an order answers with its status. */
    $queryRaw: jest.fn(async () => [await base.order.findFirst()]),
    $transaction: jest.fn((run: (tx: unknown) => unknown) => run(base)),
  };
  const baseRecord = base as unknown as Record<
    string,
    Record<string, jest.Mock>
  >;
  for (const [model, methods] of Object.entries(overrides)) {
    Object.assign(baseRecord[model], methods);
  }
  return base as unknown as PrismaService;
}
/** An order as the service loads it: with the person it belongs to. */
const registrantOrder = {
  id: 'order-1',
  orderNumber: 'ORD-1',
  conferenceId: 'conf-1',
  registrationId: 'reg-1',
  registration: { userId: 'user-1' },
};
function fakeFilesService(): FilesService {
  return {
    assertSelfOwnedFile: jest.fn().mockResolvedValue(undefined),
  } as unknown as FilesService;
}
function fakeInvoices(
  overrides: Partial<Record<keyof InvoicesService, jest.Mock>> = {},
): InvoicesService {
  return {
    generateForOrder: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as InvoicesService;
}
function fakeEventEmitter(): EventEmitter2 {
  return { emit: jest.fn() } as unknown as EventEmitter2;
}
function fakeProvider(
  overrides: Partial<PaymentProvider> = {},
): PaymentProvider {
  return {
    name: 'razorpay',
    createCheckout: jest.fn(),
    verifyWebhookSignature: jest.fn().mockReturnValue(true),
    parseWebhookEvent: jest.fn().mockReturnValue({
      eventId: 'pay_abc',
      providerOrderId: 'order_xyz',
      providerPaymentId: 'pay_abc',
      status: 'SUCCESS',
      amount: 2000,
      currency: 'INR',
    }),
    ...overrides,
  };
}
describe('PaymentsService.handleWebhook', () => {
  it('throws NotFoundException for an unknown provider', async () => {
    const service = new PaymentsService(
      fakePrisma(),
      new Map(),
      fakeInvoices(),
      fakeEventEmitter(),
      fakeFilesService(),
    );
    await expect(
      service.handleWebhook('unknown', '{}', 'sig'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('throws UnauthorizedException and never touches the database when the signature is invalid', async () => {
    const webhookEventCreate = jest.fn();
    const provider = fakeProvider({
      verifyWebhookSignature: jest.fn().mockReturnValue(false),
    });
    const prisma = fakePrisma({ webhookEvent: { create: webhookEventCreate } });
    const service = new PaymentsService(
      prisma,
      new Map([['razorpay', provider]]),
      fakeInvoices(),
      fakeEventEmitter(),
      fakeFilesService(),
    );
    await expect(
      service.handleWebhook('razorpay', '{}', 'bad-sig'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(webhookEventCreate).not.toHaveBeenCalled();
  });
});
describe('PaymentsService.submitManualPaymentProof', () => {
  it('rejects an order that does not belong to the caller', async () => {
    const prisma = fakePrisma({
      order: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    });
    const service = new PaymentsService(
      prisma,
      new Map(),
      fakeInvoices(),
      fakeEventEmitter(),
      fakeFilesService(),
    );
    await expect(
      service.submitManualPaymentProof('user-1', 'order-x', {
        reference: 'UTR123',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('creates a PENDING manual payment claim', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'payment-1' });
    const prisma = fakePrisma({
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          status: 'PENDING',
          total: 2000,
          currency: 'INR',
        }),
        update: jest.fn(),
      },
      payment: { create, findFirst: jest.fn(), update: jest.fn() },
    });
    const service = new PaymentsService(
      prisma,
      new Map(),
      fakeInvoices(),
      fakeEventEmitter(),
      fakeFilesService(),
    );
    await service.submitManualPaymentProof('user-1', 'order-1', {
      reference: 'UTR123',
      proofFileId: 'file-1',
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        orderId: 'order-1',
        provider: 'MANUAL',
        amount: 2000,
        currency: 'INR',
        status: 'PENDING',
        reference: 'UTR123',
        proofFileId: 'file-1',
      },
    });
  });
  it('updates an existing PENDING manual payment instead of creating a duplicate', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'payment-existing' });
    const create = jest.fn();
    const prisma = fakePrisma({
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          status: 'PENDING',
          total: 2000,
          currency: 'INR',
        }),
        update: jest.fn(),
      },
      payment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'payment-existing',
          reference: 'OLD-UTR',
        }),
        update,
        create,
      },
    });
    const service = new PaymentsService(
      prisma,
      new Map(),
      fakeInvoices(),
      fakeEventEmitter(),
      fakeFilesService(),
    );
    await service.submitManualPaymentProof('user-1', 'order-1', {
      reference: 'NEW-UTR',
      proofFileId: 'file-new',
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'payment-existing' },
      data: {
        reference: 'NEW-UTR',
        proofFileId: 'file-new',
      },
    });
    expect(create).not.toHaveBeenCalled();
  });
});
describe('PaymentsService messages to the registrant', () => {
  const message = (templateData: object, entity: object) => ({
    organizationId: 'org-1',
    conferenceId: 'conf-1',
    userId: 'user-1',
    templateData,
    ...entity,
  });
  function serviceFor(status: string, payment: object | null) {
    const eventEmitter = fakeEventEmitter();
    const service = new PaymentsService(
      fakePrisma({
        order: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ ...registrantOrder, status }),
        },
        payment: {
          findFirst: jest.fn().mockResolvedValue(payment),
          updateMany: jest.fn().mockResolvedValue({ count: payment ? 1 : 0 }),
        },
      }),
      new Map(),
      fakeInvoices(),
      eventEmitter,
      fakeFilesService(),
    );
    return { service, eventEmitter };
  }
  it('says why a payment was rejected and leads back to the payment step', async () => {
    const { service, eventEmitter } = serviceFor('PENDING', { id: 'p-1' });
    const entity = { entityType: 'registrationPayment', entityId: 'reg-1' };
    await service.rejectManualPayment('org-1', 'order-1', 's-1', 'Unreadable.');
    await service.rejectManualPayment('org-1', 'order-1', 's-1');
    expect(eventEmitter.emit).toHaveBeenNthCalledWith(
      1,
      'payment.rejected',
      message({ orderNumber: 'ORD-1', reason: 'Unreadable.' }, entity),
    );
    expect(eventEmitter.emit).toHaveBeenNthCalledWith(
      2,
      'payment.rejected',
      message({ orderNumber: 'ORD-1', reason: '' }, entity),
    );
  });
  it('says when an order was refunded', async () => {
    const { service, eventEmitter } = serviceFor('PAID', { id: 'p-1' });
    await service.refund('org-1', 'order-1', 's-1');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'payment.refunded',
      message(
        { orderNumber: 'ORD-1' },
        { entityType: 'order', entityId: 'order-1' },
      ),
    );
  });
  it('says nothing when there was nothing to reject or refund', async () => {
    const pending = serviceFor('PENDING', null);
    await expect(
      pending.service.rejectManualPayment('org-1', 'order-1', 's-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      pending.service.refund('org-1', 'order-1', 's-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(pending.eventEmitter.emit).not.toHaveBeenCalled();
  });
});
