import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  nextBusinessNumber,
  type Invoice,
  type Order,
  type Prisma,
} from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { isUniqueConstraintViolation } from '../common/utils/prisma-errors.util';
import { renderInvoicePdf } from '../common/pdf/pdf-renderer.util';

type OrderForInvoice = Prisma.OrderGetPayload<{
  include: {
    conference: true;
    registration: { include: { user: true } };
    items: true;
  };
}>;

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /** PAY-005. The numbered invoice, made in the transaction that marks the order paid. */
  async createForOrder(
    tx: Prisma.TransactionClient,
    organizationId: string,
    order: Pick<Order, 'id' | 'subtotal' | 'discount' | 'tax' | 'total'>,
  ): Promise<Invoice> {
    return tx.invoice.create({
      data: {
        organizationId,
        invoiceNumber: await nextBusinessNumber(tx, 'INV', organizationId),
        orderId: order.id,
        subtotal: order.subtotal,
        discount: order.discount,
        tax: order.tax,
        total: order.total,
      },
    });
  }

  /**
   * Makes whatever is still missing of a paid order's invoice: the invoice
   * itself, its document, or nothing. Safe to call again.
   */
  async generateForOrder(orderId: string): Promise<Invoice> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        conference: true,
        registration: { include: { user: true } },
        items: true,
        invoice: true,
      },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    if (order.invoice?.documentFileId) {
      return order.invoice;
    }
    if (!order.invoice && order.status !== 'PAID') {
      throw new BadRequestException('Only a paid order can be invoiced.');
    }

    const invoice = order.invoice ?? (await this.createMissing(order));
    return this.attachDocument(order, invoice);
  }

  private async attachDocument(order: OrderForInvoice, invoice: Invoice) {
    const buffer = await renderInvoicePdf({
      invoiceNumber: invoice.invoiceNumber,
      orderNumber: order.orderNumber,
      issuedAt: invoice.issuedAt,
      conferenceName: order.conference.name,
      billedToName: `${order.registration.user.firstName} ${order.registration.user.lastName}`,
      billedToEmail: order.registration.user.email,
      items: order.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        totalPrice: item.totalPrice.toString(),
      })),
      subtotal: invoice.subtotal.toString(),
      discount: invoice.discount.toString(),
      tax: invoice.tax.toString(),
      total: invoice.total.toString(),
      currency: order.currency,
    });

    const file = await this.filesService.upload(
      order.conference.organizationId,
      order.registration.userId,
      {
        fileName: `${invoice.invoiceNumber}.pdf`,
        mimeType: 'application/pdf',
        size: buffer.length,
        buffer,
      },
    );

    return this.prisma.invoice.update({
      where: { id: invoice.id },
      data: { documentFileId: file.id },
    });
  }

  async findOwned(userId: string, orderId: string) {
    return this.findComplete({ id: orderId, registration: { userId } });
  }

  async downloadOwned(userId: string, orderId: string) {
    const invoice = await this.findOwned(userId, orderId);
    if (!invoice?.documentFileId) {
      throw new NotFoundException('Invoice not available.');
    }
    return this.filesService.downloadForOrganization(
      invoice.organizationId,
      invoice.documentFileId,
    );
  }

  async findForOrganizer(organizationId: string, orderId: string) {
    return this.findComplete({ id: orderId, conference: { organizationId } });
  }

  /** The invoice, with its document made now if that failed when the order was paid. */
  private async findComplete(
    where: Prisma.OrderWhereInput,
  ): Promise<Invoice | null> {
    const order = await this.prisma.order.findFirst({
      where,
      include: { invoice: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    const incomplete = order.invoice
      ? !order.invoice.documentFileId
      : order.status === 'PAID';
    return incomplete ? this.generateForOrder(order.id) : order.invoice;
  }

  private async createMissing(order: OrderForInvoice): Promise<Invoice> {
    try {
      return await this.prisma.$transaction((tx) =>
        this.createForOrder(tx, order.conference.organizationId, order),
      );
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException('This order already has an invoice.');
      }
      throw error;
    }
  }
}
