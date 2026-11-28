import { describe, expect, it } from 'vitest';
import {
  MockKycProvider,
  RiskEngine,
  type UserRiskProfile,
  calculateUsdEquivalent,
} from './index';

describe('RiskEngine & KYC threshold', () => {
  it('deterministically calculates USD equivalent with rate source and timestamp', () => {
    const calc = calculateUsdEquivalent({
      amountInr: 85000,
      inrPerUsdRate: 85,
      rateSource: 'rbi-ref-rate',
      now: new Date('2026-11-25T10:00:00.000Z'),
    });

    expect(calc).toEqual({
      amountInr: 85000,
      inrPerUsdRate: 85,
      usdEquivalent: 1000,
      rateSource: 'rbi-ref-rate',
      calculatedAt: '2026-11-25T10:00:00.000Z',
    });
  });

  it('enforces $1,500 daily volume KYC gate server-side and resets on new UTC day', () => {
    const risk = new RiskEngine();
    const user: UserRiskProfile = {
      id: 'usr-1',
      accountStatus: 'ACTIVE',
      kycStatus: 'NOT_STARTED',
      dailyVolumeUsd: 0,
      dailyVolumeDateUtc: null,
    };
    const day1 = new Date('2026-11-25T10:00:00.000Z');
    const day2 = new Date('2026-11-26T01:00:00.000Z');

    // $1,000 allowed
    const r1 = risk.evaluateTradeOrWithdrawal({
      user,
      usdCalculation: calculateUsdEquivalent({
        amountInr: 85000,
        inrPerUsdRate: 85,
        rateSource: 'fx-feed',
        now: day1,
      }),
      now: day1,
    });
    expect(r1.projectedDailyUsd).toBe(1000);

    // Another $600 -> $1,600 > $1,500 -> blocked without VERIFIED KYC
    expect(() =>
      risk.evaluateTradeOrWithdrawal({
        user,
        usdCalculation: calculateUsdEquivalent({
          amountInr: 51000,
          inrPerUsdRate: 85,
          rateSource: 'fx-feed',
          now: day1,
        }),
        now: day1,
      }),
    ).toThrow('KYC verification required');

    // New UTC day resets daily volume
    const r2 = risk.evaluateTradeOrWithdrawal({
      user,
      usdCalculation: calculateUsdEquivalent({
        amountInr: 51000,
        inrPerUsdRate: 85,
        rateSource: 'fx-feed',
        now: day2,
      }),
      now: day2,
    });
    expect(r2.projectedDailyUsd).toBe(600);
  });

  it('blocks restricted destinations and supports KYC provider + manual review queue', async () => {
    const risk = new RiskEngine();
    const kyc = new MockKycProvider();
    const session = await kyc.createVerificationSession({ userId: 'usr-2', countryCode: 'IN' });
    expect(session.status).toBe('PENDING');
    kyc.setMockStatus(session.providerSessionId, 'VERIFIED');
    expect(await kyc.getVerificationStatus(session.providerSessionId)).toBe('VERIFIED');

    risk.restrictDestination('TRON', 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb');
    const user: UserRiskProfile = {
      id: 'usr-2',
      accountStatus: 'ACTIVE',
      kycStatus: 'VERIFIED',
      dailyVolumeUsd: 0,
      dailyVolumeDateUtc: null,
    };

    expect(() =>
      risk.evaluateTradeOrWithdrawal({
        user,
        usdCalculation: calculateUsdEquivalent({
          amountInr: 8500,
          inrPerUsdRate: 85,
          rateSource: 'fx-feed',
        }),
        destination: { network: 'TRON', address: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb' },
      }),
    ).toThrow('Destination address is restricted');

    const ev = risk.recordEvent({
      userId: 'usr-2',
      riskCode: 'VELOCITY_SPIKE',
      riskStatus: 'REVIEW',
      score: 82,
      reason: 'High withdrawal velocity',
    });
    expect(risk.getManualReviewQueue()).toHaveLength(1);
    risk.reviewEvent(ev.id, 'support-1', 'CLEAR');
    expect(risk.getManualReviewQueue()).toHaveLength(0);
  });
});
