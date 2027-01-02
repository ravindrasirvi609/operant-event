import { retryAfterFailure } from './retry';

describe('retryAfterFailure', () => {
  it('tries an email again, waiting longer each time', () => {
    expect([1, 2, 5].map((count) => retryAfterFailure('email', count))).toEqual([
      { afterSeconds: 30 },
      { afterSeconds: 60 },
      { afterSeconds: 480 },
    ]);
  });

  it('gives up on an email after six attempts', () => {
    expect(retryAfterFailure('email', 6)).toEqual({ acknowledge: true });
  });

  it('never repeats an export or import', () => {
    expect(retryAfterFailure('csv-export', 1)).toEqual({ acknowledge: true });
    expect(retryAfterFailure('csv-import', 1)).toEqual({ acknowledge: true });
  });
});
