import type { AccountStatus, KycStatus, NetworkCode } from '@ramp-flow/types';

export const DAILY_KYC_THRESHOLD_USD = 1500;

export interface KycVerificationRequest {
  userId: string;
  countryCode: 'IN';
}

export interface KycVerificationSession {
  providerName: string;
  providerSessionId: string;
  status: KycStatus;
  isMock: boolean;
}

export interface KycProvider {
  readonly providerName: string;
  createVerificationSession(input: KycVerificationRequest): Promise<KycVerificationSession>;
  getVerificationStatus(providerSessionId: string): Promise<KycStatus>;
}

export class MockKycProvider implements KycProvider {
  readonly providerName = 'mock-kyc';
  private readonly statuses = new Map<string, KycStatus>();

  async createVerificationSession(input: KycVerificationRequest): Promise<KycVerificationSession> {
    const id = `MOCK_KYC_${input.userId}`;
    this.statuses.set(id, 'PENDING');
    return {
      providerName: this.providerName,
      providerSessionId: id,
      status: 'PENDING',
      isMock: true,
    };
  }

  setMockStatus(providerSessionId: string, status: KycStatus): void {
    this.statuses.set(providerSessionId, status);
  }

  async getVerificationStatus(providerSessionId: string): Promise<KycStatus> {
    return this.statuses.get(providerSessionId) ?? 'NOT_STARTED';
  }
}

export interface UsdVolumeCalculation {
  amountInr: number;
  inrPerUsdRate: number;
  usdEquivalent: number;
  rateSource: string;
  calculatedAt: string;
}

/**
 * Deterministically converts INR trade value to USD equivalent, storing rate source & timestamp.
 */
export function calculateUsdEquivalent(params: {
  amountInr: number;
  inrPerUsdRate: number;
  rateSource: string;
  now?: Date;
}): UsdVolumeCalculation {
  if (!Number.isFinite(params.amountInr) || params.amountInr <= 0) {
    throw new Error('amountInr must be positive');
  }
  if (!Number.isFinite(params.inrPerUsdRate) || params.inrPerUsdRate <= 0) {
    throw new Error('inrPerUsdRate must be positive');
  }
  if (!params.rateSource.trim()) {
    throw new Error('rateSource is required');
  }

  const usdEquivalent = Math.round((params.amountInr / params.inrPerUsdRate) * 100) / 100;
  return {
    amountInr: params.amountInr,
    inrPerUsdRate: params.inrPerUsdRate,
    usdEquivalent,
    rateSource: params.rateSource.trim(),
    calculatedAt: (params.now ?? new Date()).toISOString(),
  };
}

export interface RiskEventRecord {
  id: string;
  userId: string;
  riskCode: string;
  riskStatus: 'CLEAR' | 'REVIEW' | 'BLOCKED';
  score: number | null;
  reason: string;
  reviewedBy: string | null;
}

export interface UserRiskProfile {
  id: string;
  accountStatus: AccountStatus;
  kycStatus: KycStatus;
  dailyVolumeUsd: number;
  dailyVolumeDateUtc: string | null;
}

export class RiskEngine {
  private readonly events: RiskEventRecord[] = [];
  private readonly restrictedAddresses = new Set<string>();
  private eventSeq = 0;

  getRiskEvents(): readonly RiskEventRecord[] {
    return this.events;
  }

  getManualReviewQueue(): readonly RiskEventRecord[] {
    return this.events.filter((e) => e.riskStatus === 'REVIEW' && e.reviewedBy === null);
  }

  restrictDestination(network: NetworkCode, address: string): void {
    this.restrictedAddresses.add(`${network}:${address.trim().toLowerCase()}`);
  }

  isDestinationRestricted(network: NetworkCode, address: string): boolean {
    return this.restrictedAddresses.has(`${network}:${address.trim().toLowerCase()}`);
  }

  evaluateTradeOrWithdrawal(params: {
    user: UserRiskProfile;
    usdCalculation: UsdVolumeCalculation;
    destination?: { network: NetworkCode; address: string };
    now?: Date;
  }): { allowed: true; projectedDailyUsd: number } {
    const todayUtc = (params.now ?? new Date()).toISOString().slice(0, 10);

    if (params.user.accountStatus !== 'ACTIVE') {
      throw new Error(`Trading restricted: account status is ${params.user.accountStatus}`);
    }

    if (
      params.destination &&
      this.isDestinationRestricted(params.destination.network, params.destination.address)
    ) {
      this.recordEvent({
        userId: params.user.id,
        riskCode: 'RESTRICTED_DESTINATION',
        riskStatus: 'BLOCKED',
        score: null,
        reason: `Blocked destination ${params.destination.address} on ${params.destination.network}`,
      });
      throw new Error('Destination address is restricted');
    }

    const currentDaily =
      params.user.dailyVolumeDateUtc === todayUtc ? params.user.dailyVolumeUsd : 0;
    const projectedDailyUsd =
      Math.round((currentDaily + params.usdCalculation.usdEquivalent) * 100) / 100;

    if (projectedDailyUsd > DAILY_KYC_THRESHOLD_USD && params.user.kycStatus !== 'VERIFIED') {
      this.recordEvent({
        userId: params.user.id,
        riskCode: 'KYC_DAILY_THRESHOLD_EXCEEDED',
        riskStatus: 'BLOCKED',
        score: projectedDailyUsd,
        reason: `Projected daily volume $${projectedDailyUsd} exceeds $${DAILY_KYC_THRESHOLD_USD} (source=${params.usdCalculation.rateSource})`,
      });
      throw new Error(
        `KYC verification required for daily volume above $${DAILY_KYC_THRESHOLD_USD} equivalent`,
      );
    }

    params.user.dailyVolumeUsd = projectedDailyUsd;
    params.user.dailyVolumeDateUtc = todayUtc;
    return { allowed: true, projectedDailyUsd };
  }

  recordEvent(input: Omit<RiskEventRecord, 'id' | 'reviewedBy'>): RiskEventRecord {
    this.eventSeq += 1;
    const event: RiskEventRecord = {
      id: `rsk_${this.eventSeq}`,
      reviewedBy: null,
      ...input,
    };
    this.events.push(event);
    return event;
  }

  reviewEvent(eventId: string, adminUserId: string, decision: 'CLEAR' | 'BLOCKED'): RiskEventRecord {
    const event = this.events.find((e) => e.id === eventId);
    if (!event) {
      throw new Error(`Risk event not found: ${eventId}`);
    }
    event.riskStatus = decision;
    event.reviewedBy = adminUserId;
    return event;
  }
}
