import type { Metadata } from 'next';
import { OrderStatusView } from '@/components/registrations/order-status-view';

export const metadata: Metadata = { title: 'Order' };

export default async function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderStatusView orderId={orderId} />;
}
