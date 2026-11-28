import { z } from 'zod';

/**
 * Public identity in Crow-Link: unique, 3-20 chars, alphanumeric + underscore.
 */
export const walletNameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, 'Wallet name must be 3-20 characters using letters, numbers, or _');

export const emailSchema = z.string().trim().email('Enter a valid email address');

export const assetSymbolSchema = z.enum(['USDT', 'USDC']);

export const networkCodeSchema = z.enum(['TRON', 'BSC', 'POLYGON']);

export const positiveAmountSchema = z
  .number()
  .finite()
  .positive('Amount must be greater than zero');

export const upiIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, 'Enter a valid UPI ID');

export const ifscCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC code');
