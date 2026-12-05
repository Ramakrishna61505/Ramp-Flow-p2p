import { describe, expect, it } from 'vitest';
import type { UserProfile } from '@ramp-flow/types';
import { mapProfileToAuthUser } from './useAuth';

describe('mapProfileToAuthUser', () => {
  it('maps database identity fields without inventing payment or phone details', () => {
    const profile: UserProfile = {
      id: 'user-1',
      walletName: 'ramp_trader',
      displayName: null,
      walletNameInitialized: false,
      accountStatus: 'ACTIVE',
      statusReason: null,
      kycStatus: 'NOT_STARTED',
    };

    expect(mapProfileToAuthUser(profile, 'trader@example.test')).toEqual({
      id: 'user-1',
      walletName: 'ramp_trader',
      walletNameInitialized: false,
      displayName: 'ramp_trader',
      phone: null,
      email: 'trader@example.test',
      upiId: null,
      kycStatus: 'NOT_STARTED',
    });
  });
});
