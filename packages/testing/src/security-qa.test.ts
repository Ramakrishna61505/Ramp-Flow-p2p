import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AdminConsoleService } from '@ramp-flow/admin-core';
import { DisputeEngine } from '@ramp-flow/disputes';
import { LedgerEngine } from '@ramp-flow/ledger';
import type { MarketplaceAd } from '@ramp-flow/marketplace';
import { OrderEngine } from '@ramp-flow/orders';

const repoRoot = resolve(__dirname, '../../..');

function collectSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.expo' || entry === '.next')
      continue;
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|mjs|sql)$/.test(entry)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Phase 12 Security, Isolation, Secret Scan & Load QA', () => {
  it('enforces bundle isolation: customer apps never import admin-core or server custody', () => {
    const customerFiles = [
      ...collectSourceFiles(join(repoRoot, 'apps/web/src')),
      ...collectSourceFiles(join(repoRoot, 'apps/mobile/src')),
    ];
    for (const file of customerFiles) {
      const content = readFileSync(file, 'utf8');
      expect(content).not.toContain('@ramp-flow/admin-core');
      expect(content).not.toContain('@ramp-flow/custody');
    }
  });

  it('passes static secret scan across apps, packages, and supabase', () => {
    const allFiles = [
      ...collectSourceFiles(join(repoRoot, 'apps')),
      ...collectSourceFiles(join(repoRoot, 'packages')),
      ...collectSourceFiles(join(repoRoot, 'supabase')),
    ].filter((f) => !f.endsWith('security-qa.test.ts'));

    const secretPatterns = [
      /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
      /SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?[A-Za-z0-9._-]{20,}/,
      /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/,
    ];

    for (const file of allFiles) {
      const content = readFileSync(file, 'utf8');
      for (const pattern of secretPatterns) {
        expect(content).not.toMatch(pattern);
      }
    }
  });

  it('blocks privilege escalation from SUPPORT_ADMIN to SUPER_ADMIN workflows', async () => {
    const admin = new AdminConsoleService();
    const ledger = new LedgerEngine();
    const disputes = new DisputeEngine(ledger);

    expect(() =>
      admin.setFeeDestination({
        adminId: 'support-1',
        role: 'SUPPORT_ADMIN',
        asset: 'USDT',
        network: 'POLYGON',
        ownerWalletAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
        reason: 'Attempted hijack',
        reauthVerified: true,
      }),
    ).toThrow('SUPER_ADMIN role');

    await expect(
      disputes.resolveDispute({
        disputeId: 'dsp_1',
        order: {
          id: 'ord_1',
          adId: 'ad_1',
          buyerId: 'b1',
          sellerId: 's1',
          asset: 'USDT',
          quantity: 10,
          priceInr: 90,
          grossFiatInr: 900,
          buyerFee: 0.05,
          sellerFee: 0.05,
          feeSnapshot: { buyerFeeBps: 50, sellerFeeBps: 50, calculatedAt: '' },
          paymentDeadlineMs: Date.now() + 60_000,
          paymentClaimedAtMs: Date.now(),
          status: 'DISPUTED',
        },
        adminUserId: 'support-1',
        adminRole: 'SUPPORT_ADMIN',
        resolutionCode: 'RELEASE_TO_BUYER',
        reason: 'Escalation attempt',
        idempotencyKey: 'k1',
      }),
    ).rejects.toThrow('SUPER_ADMIN permission required');
  });

  it('survives 100 concurrent order attempts without over-allocating inventory or breaking ledger reconciliation', async () => {
    const ledger = new LedgerEngine();
    const { availableCode } = ledger.provisionUserAccounts('seller-load', 'USDT');
    const settlementCode = ledger.provisionPlatformAccount('USDT', 'PROVIDER_SETTLEMENT');

    await ledger.postJournal({
      referenceType: 'DEPOSIT',
      referenceId: 'dep-load',
      idempotencyKey: 'dep-load-seed',
      description: 'Seed 500 USDT for load test',
      entries: [
        {
          accountCode: settlementCode,
          direction: 'DEBIT',
          amountMicros: 500_00000000n,
          asset: 'USDT',
        },
        {
          accountCode: availableCode,
          direction: 'CREDIT',
          amountMicros: 500_00000000n,
          asset: 'USDT',
        },
      ],
    });

    const orders = new OrderEngine(ledger);
    const ad: MarketplaceAd = {
      id: 'ad-load',
      ownerUserId: 'seller-load',
      ownerWalletName: 'load_maker',
      side: 'SELL',
      asset: 'USDT',
      priceInr: 90,
      totalQuantity: 500,
      remainingQuantity: 500,
      minFiatInr: 900,
      maxFiatInr: 9000,
      paymentWindowMin: 15,
      paymentMethodTypes: ['UPI'],
      status: 'ONLINE',
    };

    // 100 concurrent orders of 10 USDT each against 500 USDT -> at most 50 can succeed.
    const attempts = Array.from({ length: 100 }, (_, idx) =>
      orders.createOrder({
        ad,
        takerUserId: `buyer-${idx}`,
        quantity: 10,
        idempotencyKey: `load-ord-${idx}`,
      }),
    );

    const settled = await Promise.allSettled(attempts);
    const succeeded = settled.filter((r) => r.status === 'fulfilled');

    expect(succeeded).toHaveLength(50);
    expect(ad.remainingQuantity).toBe(0);
    expect(ad.status).toBe('OFFLINE');
    expect(ledger.getBalance('seller-load', 'USDT')).toEqual({
      availableMicros: 0n,
      lockedMicros: 500_00000000n,
      pendingMicros: 0n,
    });
    expect(ledger.reconcile()).toEqual([]);
  });
});
