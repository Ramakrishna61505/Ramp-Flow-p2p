import { describe, expect, it } from 'vitest';
import { ifscCodeSchema, upiIdSchema, walletNameSchema } from './index';

describe('validation schemas', () => {
  it('validates wallet names (3-20 chars, alphanumeric + underscore)', () => {
    expect(walletNameSchema.safeParse('crow_trader1').success).toBe(true);
    expect(walletNameSchema.safeParse('ab').success).toBe(false);
    expect(walletNameSchema.safeParse('bad-name!').success).toBe(false);
  });

  it('validates UPI IDs', () => {
    expect(upiIdSchema.safeParse('shyam.pay@okicici').success).toBe(true);
    expect(upiIdSchema.safeParse('invalid-upi').success).toBe(false);
  });

  it('validates IFSC codes', () => {
    expect(ifscCodeSchema.safeParse('hdfc0001234').success).toBe(true);
    expect(ifscCodeSchema.safeParse('1234').success).toBe(false);
  });
});
