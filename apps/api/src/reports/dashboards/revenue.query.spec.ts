import { RevenueQuery } from './revenue.query';
import type { PrismaService } from '../../common/prisma/prisma.service';

const run = (orders: object[], payments: object[]) =>
  new RevenueQuery({
    order: { groupBy: () => Promise.resolve(orders) },
    payment: { groupBy: () => Promise.resolve(payments) },
  } as unknown as PrismaService).run('conf-1');

describe('RevenueQuery.run', () => {
  it('keeps currencies apart', async () => {
    const order = (currency: string, status: string, total: number) => ({
      currency,
      status,
      _sum: { total },
    });
    const payment = (currency: string, provider: string, amount: number) => ({
      currency,
      provider,
      _sum: { amount },
    });

    await expect(
      run(
        [
          order('INR', 'PAID', 20000),
          order('INR', 'REFUNDED', 500),
          order('USD', 'PAID', 90),
        ],
        [
          payment('INR', 'razorpay', 12000),
          payment('INR', 'MANUAL', 8000),
          payment('USD', 'stripe', 90),
        ],
      ),
    ).resolves.toEqual([
      {
        currency: 'INR',
        collected: 20000,
        refunded: 500,
        byProvider: { razorpay: 12000, MANUAL: 8000 },
      },
      {
        currency: 'USD',
        collected: 90,
        refunded: 0,
        byProvider: { stripe: 90 },
      },
    ]);
  });

  it('is empty before the first payment', async () => {
    await expect(run([], [])).resolves.toEqual([]);
  });
});
