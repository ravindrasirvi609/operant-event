import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class RevenueQuery {
  constructor(private readonly prisma: PrismaService) {}

  /** One entry per currency: rupees and dollars do not add up. */
  async run(conferenceId: string) {
    const [orders, payments] = await Promise.all([
      this.prisma.order.groupBy({
        by: ['currency', 'status'],
        where: { conferenceId, status: { in: ['PAID', 'REFUNDED'] } },
        _sum: { total: true },
        orderBy: { currency: 'asc' },
      }),
      this.prisma.payment.groupBy({
        by: ['currency', 'provider'],
        where: { order: { conferenceId }, status: 'SUCCESS' },
        _sum: { amount: true },
      }),
    ]);

    return [...new Set(orders.map(({ currency }) => currency))].map(
      (currency) => {
        const total = (status: string) =>
          Number(
            orders.find(
              (row) => row.currency === currency && row.status === status,
            )?._sum.total ?? 0,
          );
        return {
          currency,
          collected: total('PAID'),
          refunded: total('REFUNDED'),
          byProvider: Object.fromEntries(
            payments
              .filter((row) => row.currency === currency)
              .map(({ provider, _sum }) => [provider, Number(_sum.amount)]),
          ),
        };
      },
    );
  }
}
