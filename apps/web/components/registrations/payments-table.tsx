'use client';

import { FileText, ReceiptText } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { OrderStatusBadge } from '@/components/registrations/order-status-badge';
import { PaymentDialog, type PaymentAction } from '@/components/registrations/payment-dialog';
import { Button } from '@/components/ui/button';
import { EmptyState, NoMatches } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pager } from '@/components/ui/pager';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useConferenceCan } from '@/hooks/use-conference-can';
import { useConferenceOrders } from '@/hooks/use-orders';
import { useApproveManualPayment } from '@/hooks/use-payments';
import { errorMessage } from '@/lib/api/error-message';
import { paginate } from '@/lib/api/page';
import { PERMISSIONS } from '@/lib/api/permissions';
import { formatMoney } from '@/lib/format/money';
import { isManual, ORDER_STATUS_LABELS, paymentLabel, pendingClaim, registrantName } from '@/lib/registrations/payments';
import { ORDER_STATUSES, type Order, type OrderStatus } from '@/lib/registrations/types';

type StatusFilter = OrderStatus | 'ALL';

export function PaymentsTable({ conferenceId }: { conferenceId: string }) {
  const [status, setStatus] = useState<StatusFilter>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogAction, setDialogAction] = useState<PaymentAction | null>(null);
  const [dialogOrder, setDialogOrder] = useState<Order | null>(null);
  const ordersQuery = useConferenceOrders(conferenceId, status === 'ALL' ? undefined : status);
  const approve = useApproveManualPayment();
  const canRefund = useConferenceCan(conferenceId)(PERMISSIONS.PAYMENT_REFUND);
  const matches = useMemo(() => findOrders(ordersQuery.data ?? [], search), [ordersQuery.data, search]);

  function showEverything() {
    setSearch('');
    setStatus('ALL');
    setPage(1);
  }

  function confirmPayment(order: Order) {
    approve.mutate(order.id, {
      onSuccess: () => toast.success(`Payment confirmed for ${order.orderNumber}`),
      onError: (error) => toast.error(errorMessage(error, 'The payment was not confirmed. Try again.')),
    });
  }

  function actions(order: Order): ReactNode {
    const open = (action: PaymentAction) => {
      setDialogOrder(order);
      setDialogAction(action);
    };
    if (order.status === 'PENDING' && pendingClaim(order)) {
      return (
        <>
          <Button variant="outline" size="sm" onClick={() => open('reject')}>
            Reject
          </Button>
          <Button size="sm" disabled={approve.isPending} onClick={() => confirmPayment(order)}>
            Confirm payment
          </Button>
        </>
      );
    }
    if (order.status === 'PENDING') {
      return (
        <Button variant="outline" size="sm" onClick={() => open('mark-paid')}>
          Mark as paid
        </Button>
      );
    }
    return order.status === 'PAID' && canRefund ? (
      <Button variant="outline" size="sm" onClick={() => open('refund')}>
        Refund
      </Button>
    ) : null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          type="search"
          aria-label="Search orders"
          placeholder="Name, order number or reference"
          className="sm:max-w-sm"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as StatusFilter);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Status" className="w-full sm:w-48">
            <SelectValue>{status === 'ALL' ? 'All orders' : ORDER_STATUS_LABELS[status]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All orders</SelectItem>
            {ORDER_STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {ORDER_STATUS_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AsyncBoundary
        query={ordersQuery}
        isEmpty={() => matches.length === 0}
        empty={
          <NoOrders
            status={status}
            isSearching={Boolean(search.trim())}
            onShowAll={showEverything}
            onClearSearch={() => setSearch('')}
          />
        }
      >
        {() => {
          const shown = paginate(matches, page);
          return (
            <div className="space-y-4">
              <OrderRows orders={shown.items} actions={actions} />
              <OrderCards orders={shown.items} actions={actions} />
              <Pager page={shown} onPageChange={setPage} />
            </div>
          );
        }}
      </AsyncBoundary>

      <PaymentDialog action={dialogAction} order={dialogOrder} onClose={() => setDialogAction(null)} />
    </div>
  );
}

/** Orders matching the search, those with a payment to confirm first. */
function findOrders(orders: Order[], search: string): Order[] {
  const needle = search.trim().toLowerCase();
  return orders
    .filter((order) =>
      [registrantName(order), order.registration?.registrationNumber, order.orderNumber, ...(order.payments ?? []).map((payment) => payment.reference)].some((text) =>
        text?.toLowerCase().includes(needle),
      ),
    )
    .sort((a, b) => Number(Boolean(pendingClaim(b))) - Number(Boolean(pendingClaim(a))));
}

function NoOrders({
  status,
  isSearching,
  onShowAll,
  onClearSearch,
}: {
  status: StatusFilter;
  isSearching: boolean;
  onShowAll: () => void;
  onClearSearch: () => void;
}) {
  if (isSearching) {
    return (
      <NoMatches
        title="No orders match"
        description={
          status === 'ALL'
            ? 'Try another name, order number or reference.'
            : `Only ${ORDER_STATUS_LABELS[status].toLowerCase()} orders were searched.`
        }
        onClear={status === 'ALL' ? onClearSearch : onShowAll}
      />
    );
  }
  if (status === 'ALL') {
    return (
      <EmptyState
        icon={ReceiptText}
        title="No orders yet"
        description="An order appears here when someone registers and goes on to pay."
      />
    );
  }
  return (
    <EmptyState
      icon={ReceiptText}
      title={status === 'PENDING' ? 'No payments are waiting' : `No ${ORDER_STATUS_LABELS[status].toLowerCase()} orders`}
      description="Orders with another status are still listed under all orders."
      action={
        <Button variant="outline" onClick={onShowAll}>
          Show all orders
        </Button>
      }
    />
  );
}

interface OrderListProps {
  orders: Order[];
  actions: (order: Order) => ReactNode;
}

function OrderRows({ orders, actions }: OrderListProps) {
  return (
    <div className="overflow-hidden rounded-xl border max-md:hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Registrant</TableHead>
            <TableHead>Order</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="pl-8">Payment</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell className="min-w-40 py-3 pl-4 whitespace-normal">
                <div className="font-medium break-words">{registrantName(order)}</div>
                <div className="text-muted-foreground tabular-nums">{order.registration?.registrationNumber}</div>
              </TableCell>
              <TableCell className="tabular-nums">{order.orderNumber}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(order.total, order.currency)}</TableCell>
              <TableCell className="pl-8 whitespace-normal">
                <Payments order={order} />
              </TableCell>
              <TableCell>
                <OrderStatusBadge status={order.status} />
              </TableCell>
              <TableCell className="pr-4">
                <div className="flex justify-end gap-2">{actions(order)}</div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function OrderCards({ orders, actions }: OrderListProps) {
  return (
    <ul className="divide-y rounded-xl border md:hidden">
      {orders.map((order) => (
        <li key={order.id} className="space-y-3 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{registrantName(order)}</p>
              <p className="text-muted-foreground tabular-nums">{order.orderNumber}</p>
              <p className="tabular-nums">{formatMoney(order.total, order.currency)}</p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
          <Payments order={order} />
          <div className="flex justify-end gap-2 empty:hidden">{actions(order)}</div>
        </li>
      ))}
    </ul>
  );
}

function Payments({ order }: { order: Order }) {
  const payments = order.payments ?? [];
  if (payments.length === 0) {
    return <span className="text-muted-foreground">Nothing received yet</span>;
  }
  return (
    <ul className="space-y-2">
      {payments.map((payment) => (
        <li key={payment.id}>
          <p>{paymentLabel(payment)}</p>
          {isManual(payment) ? (
            <div className="flex flex-wrap gap-x-3 text-muted-foreground">
              <span className="break-all">
                {payment.reference ? `Reference ${payment.reference}` : 'No reference given'}
              </span>
              {payment.proofFileId ? (
                <a
                  href={`/api/proxy/orders/${order.id}/payments/${payment.id}/proof`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
                >
                  <FileText className="size-3.5" aria-hidden="true" /> View proof
                </a>
              ) : (
                <span>No proof attached</span>
              )}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
