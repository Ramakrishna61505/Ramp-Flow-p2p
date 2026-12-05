import { describe, expect, it } from 'vitest';
import { summarizeAdminDisputes } from './admin-dispute-dashboard';

describe('admin dispute dashboard summary', () => {
  it('shows no cases for an empty database queue', () => {
    expect(summarizeAdminDisputes([])).toEqual({ count: 0, preview: [] });
  });

  it('uses the database queue for the count and preview rows', () => {
    const disputes = Array.from({ length: 4 }, (_, index) => ({
      id: `dispute-${index + 1}`,
      orderId: `order-${index + 1}`,
      category: 'Payment issue',
      status: 'OPEN',
    }));

    expect(summarizeAdminDisputes(disputes)).toEqual({
      count: 4,
      preview: disputes.slice(0, 3),
    });
  });

  it('keeps the count unknown when the queue has not loaded', () => {
    expect(summarizeAdminDisputes(null)).toEqual({ count: null, preview: [] });
  });
});
