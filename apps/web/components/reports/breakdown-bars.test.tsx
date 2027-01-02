import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BreakdownBars } from './breakdown-bars';

it('puts statuses in words and leaves names people chose alone', () => {
  render(<BreakdownBars data={{ UNDER_REVIEW: 2, 'VIP pass': 1 }} labels={{ UNDER_REVIEW: 'Under review' }} />);
  expect(screen.getByText('Under review')).toBeInTheDocument();
  expect(screen.getByText('VIP pass')).toBeInTheDocument();
});
