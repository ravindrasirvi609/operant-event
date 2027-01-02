import { fireEvent, render, screen } from '@testing-library/react-native';
import { useQuery } from '@tanstack/react-query';
import {
  useRefreshRegistration,
  useRegistrationOrder,
  useReportPayment,
  useStartPayment,
  useTicket,
} from '@/api/registrations';
import { CheckoutScreen } from './checkout';

jest.mock('@/components/use-refresh-on-focus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => undefined) }));
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQuery: jest.fn(),
}));
jest.mock('@/api/registrations', () => ({
  useRefreshRegistration: jest.fn(),
  useRegistrationOrder: jest.fn(),
  useReportPayment: jest.fn(),
  useStartPayment: jest.fn(),
  useTicket: jest.fn(),
}));

const startPayment = jest.fn(async () => ({ checkoutUrl: undefined }));

beforeEach(() => startPayment.mockClear());

async function open(savedPage: string | null) {
  jest.mocked(useQuery).mockReturnValue({ data: savedPage, refetch: jest.fn() } as never);
  jest.mocked(useTicket).mockReturnValue({ detail: { data: { status: 'PENDING' } } } as never);
  jest.mocked(useRefreshRegistration).mockReturnValue(jest.fn() as never);
  jest.mocked(useReportPayment).mockReturnValue({} as never);
  jest.mocked(useStartPayment).mockReturnValue({ mutateAsync: startPayment } as never);
  jest.mocked(useRegistrationOrder).mockReturnValue({
    data: { order: { status: 'PENDING', payments: [] }, paymentMode: 'GATEWAY' },
    error: null,
  } as never);
  await render(<CheckoutScreen registrationId="registration-1" />);
}

it.each([
  ['started on another phone', null, 'Pay now'],
  ['whose page no longer works', 'https://pay.example', 'Start the payment again'],
])('pays an order %s', async (_, savedPage, button) => {
  await open(savedPage);
  await fireEvent.press(screen.getByText(button));
  expect(startPayment).toHaveBeenCalledTimes(1);
});
