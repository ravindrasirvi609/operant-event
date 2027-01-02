import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useOrders } from '@/api/organizer';
import type { OrderStatus, OrganizerOrder } from '@/api/types';
import { Badge } from '@/components/badge';
import { Chips } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { QueryList } from '@/components/query-list';
import { SearchField } from '@/components/search-field';
import { Row } from '@/components/section';
import { formatMoney } from '@/lib/format';
import { ORDER_STATUS } from '@/lib/labels';

/** The registrant says they have paid, and somebody has to look whether the money is there. */
export const paymentToCheck = (order: OrganizerOrder) =>
  order.status === 'PENDING'
    ? order.payments.find(({ provider, status }) => provider === 'MANUAL' && status === 'PENDING')
    : undefined;
export const hasPaymentToCheck = (order: OrganizerOrder) => paymentToCheck(order) !== undefined;

type Filter = 'check' | 'all' | Extract<OrderStatus, 'PENDING' | 'PAID'>;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'check', label: 'To check' },
  { value: 'PENDING', label: 'Not paid' },
  { value: 'PAID', label: 'Paid' },
  { value: 'all', label: 'All' },
];

const matches = (order: OrganizerOrder, filter: Filter) => {
  switch (filter) {
    case 'all':
      return true;
    case 'check':
      return hasPaymentToCheck(order);
    case 'PENDING':
      return order.status === 'PENDING' && !hasPaymentToCheck(order);
    case 'PAID':
      return order.status === 'PAID';
  }
};

const nameOf = ({ registration: { user } }: OrganizerOrder) => `${user.firstName} ${user.lastName}`;

export function PaymentsScreen({ conferenceId }: { conferenceId: string }) {
  const router = useRouter();
  const query = useOrders(conferenceId);
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Filter>();
  const filter = chosen ?? (query.data?.some(hasPaymentToCheck) ? 'check' : 'all');
  const wanted = search.trim().toLowerCase();

  return (
    <QueryList
      query={query}
      items={query.data?.filter(
        (order) =>
          matches(order, filter) &&
          `${nameOf(order)} ${order.orderNumber} ${order.registration.registrationNumber}`
            .toLowerCase()
            .includes(wanted),
      )}
      header={
        <>
          <SearchField label="Search name or number" value={search} onChange={setSearch} />
          <Chips label="Payments" options={FILTERS} selected={filter} onSelect={setChosen} />
        </>
      }
      empty={
        filter !== 'check' && query.data?.length ? (
          <EmptyState icon="payment" title="No payments here">
            Try another name or filter.
          </EmptyState>
        ) : (
          <EmptyState icon="payment" title={filter === 'check' ? 'Nothing to check' : 'No payments yet'}>
            When somebody says they have paid, you confirm it here.
          </EmptyState>
        )
      }
      renderItem={(order) => (
        <Row
          title={nameOf(order)}
          detail={`${order.orderNumber}\n${formatMoney(order.total, order.currency)}`}
          below={
            <Badge
              {...(hasPaymentToCheck(order)
                ? { label: 'To check', tone: 'warning' }
                : ORDER_STATUS[order.status])}
            />
          }
          onPress={() =>
            router.push({
              pathname: '/manage/[conferenceId]/payments/[orderId]',
              params: { conferenceId, orderId: order.id },
            })
          }
        />
      )}
    />
  );
}
