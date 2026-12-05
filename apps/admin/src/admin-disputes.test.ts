import { describe, expect, it } from 'vitest';
import { parseAdminDisputeMessages, parseAdminDisputes } from './components/AdminDisputes';

describe('admin dispute RPC parsing', () => {
  it('accepts numeric amounts returned as Postgres numeric strings', () => {
    expect(
      parseAdminDisputes([
        {
          id: 'dispute-1',
          order_id: 'order-1',
          status: 'OPEN',
          category: 'Payment issue',
          description: 'Payment proof needs review',
          buyer_name: 'buyer',
          seller_name: 'seller',
          asset_symbol: 'USDT',
          quantity: '125.50000000',
          fiat_amount: '11250.00',
          created_at: '2026-01-01T10:00:00Z',
        },
      ]),
    ).toMatchObject([{ quantity: 125.5, fiatAmount: 11250 }]);
  });

  it('rejects malformed or incomplete dispute data', () => {
    expect(
      parseAdminDisputes([
        {
          id: 'dispute-1',
          order_id: 'order-1',
          status: 'OPEN',
          category: 'Payment issue',
          description: 'Payment proof needs review',
          buyer_name: 'buyer',
          seller_name: 'seller',
          asset_symbol: 'USDT',
          quantity: null,
          fiat_amount: '11250.00',
          created_at: '2026-01-01T10:00:00Z',
        },
      ]),
    ).toBeNull();
  });

  it('accepts dispute messages while preserving internal-note visibility flags', () => {
    expect(
      parseAdminDisputeMessages([
        {
          id: 'message-1',
          sender_name: 'support',
          is_internal_note: true,
          body: 'Check the transfer receipt.',
          evidence_object_path: null,
          created_at: '2026-01-01T10:00:00Z',
        },
      ]),
    ).toMatchObject([{ isInternalNote: true, body: 'Check the transfer receipt.' }]);
  });
});
