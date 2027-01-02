import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { OrderStatus, Prisma } from '@operant-event/database';
import { FilesService } from '../files/files.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintViolation } from '../common/utils/prisma-errors.util';
import { generateQrCode } from '../common/utils/qr-code.util';
import {
  PAYMENT_PROVIDERS,
  type PaymentProvider,
} from './providers/payment-provider.interface';
import type { SubmitManualPaymentProofDto } from './dto/submit-manual-payment-proof.dto';
import { InvoicesService } from '../invoices/invoices.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification.events';

type PaidOrder = Prisma.OrderGetPayload<{
  include: {
    registration: { select: { userId: true } };
    conference: { select: { organizationId: true } };
  };
}>;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDERS)
    private readonly providers: Map<string, PaymentProvider>,
    private readonly invoicesService: InvoicesService,
    private readonly eventEmitter: EventEmitter2,
    private readonly filesService: FilesService,
  ) {}

  /**
   * PAY-002: signature-verified, idempotent. A client-side success
   * callback never reaches this path at all — this is the only code that
   * can mark an order PAID (see also approveManualPayment for the
   * MANUAL-mode equivalent, which is likewise never reachable from an
   * unauthenticated/unpermissioned caller).
   */
  async handleWebhook(
    providerName: string,
    rawBody: string,
    signatureHeader: string | undefined,
  ): Promise<void> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new NotFoundException(
        `Unknown payment provider "${providerName}".`,
      );
    }

    if (
      !signatureHeader ||
      !provider.verifyWebhookSignature(rawBody, signatureHeader)
    ) {
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    const event = provider.parseWebhookEvent(rawBody);
    if (!event) {
      return; // Not about a payment that went through or failed.
    }
    const payloadHash = createHash('sha256').update(rawBody).digest('hex');

    let paidOrder: PaidOrder | null;
    try {
      // One transaction, so that an event which could not be handled is not
      // remembered either, and the provider's next attempt is.
      paidOrder = await this.prisma.$transaction(async (tx) => {
        await tx.webhookEvent.create({
          data: { provider: providerName, eventId: event.eventId, payloadHash },
        });
        const payment = await tx.payment.findFirst({
          where: {
            provider: providerName,
            providerOrderId: event.providerOrderId,
          },
        });
        if (!payment) {
          throw new NotFoundException(
            `No payment record found for provider order ${event.providerOrderId}.`,
          );
        }
        const orderStatus = await this.lockOrder(tx, payment.orderId);

        if (event.status === 'FAILED') {
          // Events can arrive late: money that came in stays in.
          await tx.payment.updateMany({
            where: { id: payment.id, status: { in: ['INITIATED', 'PENDING'] } },
            data: {
              status: 'FAILED',
              providerPaymentId: event.providerPaymentId,
            },
          });
          return null;
        }

        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'SUCCESS',
            providerPaymentId: event.providerPaymentId,
            paidAt: new Date(),
          },
        });
        return orderStatus === 'PENDING'
          ? this.markOrderPaid(tx, payment.orderId)
          : null;
      });
    } catch (error) {
      if (
        isUniqueConstraintViolation(error) &&
        (await this.isWebhookEventKnown(providerName, event.eventId))
      ) {
        return; // Already processed this exact event — replay is a silent no-op.
      }
      throw error;
    }

    if (paidOrder) {
      await this.afterPayment(paidOrder);
    }
  }

  /**
   * Registrant-facing: submits or updates a manual payment claim.
   * Uploading proof does not automatically confirm payment.
   */

  async submitManualPaymentProof(
    userId: string,
    orderId: string,
    dto: SubmitManualPaymentProofDto,
  ) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        registration: { userId },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException(
        `This order is ${order.status}; no payment proof can be submitted.`,
      );
    }
    if (dto.proofFileId) {
      await this.filesService.assertSelfOwnedFile(dto.proofFileId, userId);
    }

    // Reuse the existing pending manual payment, if present.
    const existingPayment = await this.prisma.payment.findFirst({
      where: {
        orderId,
        provider: 'MANUAL',
        status: 'PENDING',
      },
    });

    if (existingPayment) {
      return this.prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          reference: dto.reference ?? existingPayment.reference,
          proofFileId: dto.proofFileId,
        },
      });
    }

    // The partial unique index protects against concurrent submissions.
    try {
      return await this.prisma.payment.create({
        data: {
          orderId,
          provider: 'MANUAL',
          amount: order.total,
          currency: order.currency,
          status: 'PENDING',
          reference: dto.reference,
          proofFileId: dto.proofFileId,
        },
      });
    } catch (error) {
      if (!isUniqueConstraintViolation(error)) {
        throw error;
      }

      // Another request may have created the pending payment first.
      const racedPayment = await this.prisma.payment.findFirst({
        where: {
          orderId,
          provider: 'MANUAL',
          status: 'PENDING',
        },
      });

      if (!racedPayment) {
        throw error;
      }

      return this.prisma.payment.update({
        where: { id: racedPayment.id },
        data: {
          reference: dto.reference ?? racedPayment.reference,
          proofFileId: dto.proofFileId,
        },
      });
    }
  }

  async getManualPaymentProof(
    organizationId: string,
    orderId: string,
    paymentId: string,
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        orderId,
        provider: 'MANUAL',
        proofFileId: { not: null },
        order: {
          conference: {
            organizationId,
          },
        },
      },
      select: {
        id: true,
        orderId: true,
        reference: true,
        proofFileId: true,
        order: {
          select: {
            registration: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!payment?.proofFileId) {
      throw new NotFoundException('Payment proof not found.');
    }

    return {
      id: payment.id,
      orderId: payment.orderId,
      reference: payment.reference,
      fileId: payment.proofFileId,
      uploadedBy: payment.order.registration.userId,
    };
  }

  /**
   * Staff-only trusted confirmation for conferences with no payment
   * gateway configured (ConferenceSetting.paymentMode === MANUAL) — the
   * audited equivalent of a verified webhook. Works whether or not the
   * registrant submitted a proof claim first.
   */
  async approveManualPayment(
    organizationId: string,
    orderId: string,
    decidedBy: string,
  ): Promise<void> {
    const order = await this.assertOrderInOrganization(organizationId, orderId);

    const paidOrder = await this.prisma.$transaction(async (tx) => {
      const status = await this.lockOrder(tx, orderId);
      if (status !== 'PENDING') {
        throw new ConflictException(
          status === 'PAID'
            ? 'This order has already been paid.'
            : `This order is ${status} and cannot be marked as paid.`,
        );
      }

      const pendingClaim = await tx.payment.findFirst({
        where: { orderId, provider: 'MANUAL', status: 'PENDING' },
      });
      if (pendingClaim) {
        await tx.payment.update({
          where: { id: pendingClaim.id },
          data: { status: 'SUCCESS', paidAt: new Date(), decidedBy },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId,
            provider: 'MANUAL',
            amount: order.total,
            currency: order.currency,
            status: 'SUCCESS',
            paidAt: new Date(),
            decidedBy,
          },
        });
      }
      return this.markOrderPaid(tx, orderId);
    });

    await this.afterPayment(paidOrder);
  }

  async rejectManualPayment(
    organizationId: string,
    orderId: string,
    decidedBy: string,
    reason?: string,
  ) {
    const order = await this.assertOrderInOrganization(organizationId, orderId);

    const rejected = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, orderId);
      const pendingClaim = await tx.payment.findFirst({
        where: { orderId, provider: 'MANUAL', status: 'PENDING' },
      });
      if (!pendingClaim) {
        throw new NotFoundException(
          'No pending manual payment claim found for this order.',
        );
      }
      return tx.payment.update({
        where: { id: pendingClaim.id },
        data: { status: 'FAILED', decidedBy, rejectionReason: reason },
      });
    });
    this.eventEmitter.emit(NOTIFICATION_EVENTS.PAYMENT_REJECTED, {
      organizationId,
      conferenceId: order.conferenceId,
      userId: order.registration.userId,
      templateData: { orderNumber: order.orderNumber, reason: reason ?? '' },
      // Leads to the payment step, where the details can be sent again.
      entityType: 'registrationPayment',
      entityId: order.registrationId,
    });
    return rejected;
  }

  /** REG-006/PAY-006. */
  async refund(
    organizationId: string,
    orderId: string,
    decidedBy: string,
  ): Promise<void> {
    const order = await this.assertOrderInOrganization(organizationId, orderId);

    await this.prisma.$transaction(async (tx) => {
      if ((await this.lockOrder(tx, orderId)) !== 'PAID') {
        throw new BadRequestException('Only a paid order can be refunded.');
      }
      const { count } = await tx.payment.updateMany({
        where: { orderId, status: 'SUCCESS' },
        data: { status: 'REFUNDED', decidedBy },
      });
      if (count === 0) {
        throw new NotFoundException('No successful payment found to refund.');
      }
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'REFUNDED' },
      });
      await tx.registration.update({
        where: { id: order.registrationId },
        data: { status: 'REFUNDED' },
      });
    });
    this.eventEmitter.emit(NOTIFICATION_EVENTS.PAYMENT_REFUNDED, {
      organizationId,
      conferenceId: order.conferenceId,
      userId: order.registration.userId,
      templateData: { orderNumber: order.orderNumber },
      entityType: 'order',
      entityId: orderId,
    });
  }

  /** Holds the order until the transaction ends, so that only one decision about it is made at a time. */
  private async lockOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<OrderStatus> {
    const [order] = await tx.$queryRaw<Array<{ status: OrderStatus }>>`
      SELECT "status" FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    return order.status;
  }

  private async isWebhookEventKnown(
    provider: string,
    eventId: string,
  ): Promise<boolean> {
    return (
      (await this.prisma.webhookEvent.count({
        where: { provider, eventId },
      })) > 0
    );
  }

  /**
   * Shared by the webhook path and the manual-approval path: the order, the
   * registration with its check-in code (SRS §17) and the invoice number
   * change together or not at all.
   */
  private async markOrderPaid(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<PaidOrder> {
    const order = await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID',
        registration: {
          update: { status: 'CONFIRMED', qrCode: generateQrCode() },
        },
      },
      include: {
        registration: { select: { userId: true } },
        conference: { select: { organizationId: true } },
      },
    });
    await this.invoicesService.createForOrder(
      tx,
      order.conference.organizationId,
      order,
    );
    return order;
  }

  /** The payment stands whatever happens here: a missing document is made when somebody opens the invoice. */
  private async afterPayment(order: PaidOrder): Promise<void> {
    try {
      await this.invoicesService.generateForOrder(order.id);
    } catch (error) {
      this.logger.error(
        `Could not make the invoice document of order ${order.id}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
    this.eventEmitter.emit(NOTIFICATION_EVENTS.PAYMENT_SUCCEEDED, {
      organizationId: order.conference.organizationId,
      conferenceId: order.conferenceId,
      userId: order.registration.userId,
      templateData: { orderNumber: order.orderNumber },
      entityType: 'order',
      entityId: order.id,
    });
  }

  private async assertOrderInOrganization(
    organizationId: string,
    orderId: string,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, conference: { organizationId } },
      include: { registration: { select: { userId: true } } },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    return order;
  }
}
