import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { nextBusinessNumber, type OrderStatus } from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintViolation } from '../common/utils/prisma-errors.util';
import {
  PAYMENT_PROVIDERS,
  type PaymentProvider,
} from '../payments/providers/payment-provider.interface';

export interface CreateOrderResult {
  order: { id: string; orderNumber: string; currency: string };
  checkoutUrl?: string;
  manualPaymentInstructions?: string;
}

export interface RegistrationOrderResult {
  order: Awaited<ReturnType<PrismaService['order']['findUnique']>>;
  paymentMode: 'GATEWAY' | 'MANUAL';
  manualPaymentInstructions?: string;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDERS)
    private readonly providers: Map<string, PaymentProvider>,
  ) {}

  /**
   * Price is taken from the server-calculated Registration.totalAmount
   * and frozen into Order and OrderItem.
   */
  async create(
    userId: string,
    registrationId: string,
    providerName?: string,
  ): Promise<CreateOrderResult> {
    const registration = await this.prisma.registration.findFirst({
      where: { id: registrationId, userId },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found.');
    }

    if (registration.status !== 'PENDING') {
      throw new BadRequestException(
        `This registration is ${registration.status} and cannot be ordered.`,
      );
    }

    const existingOrder = await this.prisma.order.findUnique({
      where: { registrationId },
    });

    const settings = await this.prisma.conferenceSetting.findUnique({
      where: { conferenceId: registration.conferenceId },
    });

    const paymentMode = settings?.paymentMode ?? 'MANUAL';

    // An unpaid order for online payment can start the checkout again: the
    // first attempt may have failed, or its page was closed.
    if (
      existingOrder &&
      (paymentMode !== 'GATEWAY' || existingOrder.status !== 'PENDING')
    ) {
      throw new ConflictException(
        'An order already exists for this registration.',
      );
    }

    const provider =
      paymentMode === 'GATEWAY'
        ? this.findProvider(providerName ?? 'razorpay')
        : null;

    const subtotal = Number(registration.totalAmount);
    const discount = 0;
    const tax = 0;
    const total = subtotal + tax - discount;

    const order =
      existingOrder ??
      (await this.createNumberedOrder(
        registration.conferenceId,
        registrationId,
        {
          subtotal,
          discount,
          tax,
          total,
          currency: registration.currency,
          registrationTypeId: registration.registrationTypeId,
        },
      ));

    if (!provider) {
      return {
        order,
        manualPaymentInstructions:
          settings?.manualPaymentInstructions?.trim() || undefined,
      };
    }

    const checkout = await provider
      .createCheckout({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: total,
        currency: order.currency,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Could not start the checkout of order ${order.id}.`,
          error instanceof Error ? error.stack : String(error),
        );
        throw new ServiceUnavailableException(
          'Online payment is not available right now. Please try again in a few minutes.',
        );
      });

    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: provider.name,
        providerOrderId: checkout.providerOrderId,
        amount: total,
        currency: order.currency,
        status: 'INITIATED',
      },
    });

    return {
      order,
      checkoutUrl: checkout.checkoutUrl,
    };
  }

  private findProvider(name: string): PaymentProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new BadRequestException(
        `Unknown or unconfigured payment provider "${name}".`,
      );
    }
    return provider;
  }

  /**
   * Returns the existing order for a registration.
   * This prevents the frontend from trying to create a duplicate order.
   */
  async findForRegistration(
    userId: string,
    registrationId: string,
  ): Promise<RegistrationOrderResult | null> {
    const registration = await this.prisma.registration.findFirst({
      where: {
        id: registrationId,
        userId,
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found.');
    }

    const order = await this.prisma.order.findUnique({
      where: {
        registrationId,
      },
      include: {
        payments: {
          orderBy: {
            paidAt: 'desc',
          },
        },
      },
    });

    if (!order) {
      return null;
    }

    const settings = await this.prisma.conferenceSetting.findUnique({
      where: { conferenceId: registration.conferenceId },
      select: { manualPaymentInstructions: true, paymentMode: true },
    });
    const isOnline =
      settings?.paymentMode === 'GATEWAY' ||
      order.payments.some(({ providerOrderId }) => Boolean(providerOrderId));

    return {
      order,
      paymentMode: isOnline ? 'GATEWAY' : 'MANUAL',
      manualPaymentInstructions: isOnline
        ? undefined
        : settings?.manualPaymentInstructions?.trim() || undefined,
    };
  }

  /**
   * Owner-facing read: ownership is checked through the registration relation.
   */
  async findOwned(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        registration: {
          userId,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }

  async findForOrganizer(organizationId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        conference: {
          organizationId,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return order;
  }

  /**
   * Lists orders for a conference with the name of each registrant,
   * optionally filtered by status.
   */
  async findAllForOrganizer(
    organizationId: string,
    conferenceId: string,
    status?: OrderStatus,
  ) {
    return this.prisma.order.findMany({
      where: {
        conferenceId,
        conference: {
          organizationId,
        },
        ...(status !== undefined && { status }),
      },
      include: {
        payments: true,
        registration: {
          select: {
            registrationNumber: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  private async createNumberedOrder(
    conferenceId: string,
    registrationId: string,
    priced: {
      subtotal: number;
      discount: number;
      tax: number;
      total: number;
      currency: string;
      registrationTypeId: string;
    },
  ) {
    try {
      return await this.prisma.$transaction(async (tx) =>
        tx.order.create({
          data: {
            conferenceId,
            registrationId,
            orderNumber: await nextBusinessNumber(tx, 'ORD', conferenceId),
            subtotal: priced.subtotal,
            discount: priced.discount,
            tax: priced.tax,
            total: priced.total,
            currency: priced.currency,
            status: 'PENDING',
            items: {
              create: [
                {
                  itemType: 'REGISTRATION',
                  referenceId: priced.registrationTypeId,
                  description: 'Conference registration',
                  quantity: 1,
                  unitPrice: priced.subtotal,
                  totalPrice: priced.subtotal,
                },
              ],
            },
          },
        }),
      );
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'An order already exists for this registration.',
        );
      }
      throw error;
    }
  }
}
