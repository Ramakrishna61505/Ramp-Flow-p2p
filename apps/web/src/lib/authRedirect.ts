const REDIRECT_ORIGIN = 'https://rampflow.local';

export function getSafeRedirectPath(candidate: string | null): string {
  if (!candidate?.startsWith('/')) {
    return '/app';
  }

  try {
    const target = new URL(candidate, REDIRECT_ORIGIN);
    if (target.origin !== REDIRECT_ORIGIN) {
      return '/app';
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/app';
  }
}

export function buildAuthRedirectTarget(
  candidate: string | null,
  intent: { amount: string | null; asset: string | null; mode: string | null },
): string {
  const target = new URL(getSafeRedirectPath(candidate), REDIRECT_ORIGIN);
  const amount = Number(intent.amount);
  const validAmount =
    intent.amount !== null && Number.isFinite(amount) && amount > 0 ? intent.amount : null;
  const mode = intent.mode === 'buy' || intent.mode === 'sell' ? intent.mode : null;
  const asset = intent.asset === 'USDT' || intent.asset === 'USDC' ? intent.asset : null;

  if (validAmount && mode && asset) {
    target.searchParams.set('mode', mode);
    target.searchParams.set('amount', validAmount);
    target.searchParams.set('asset', asset);
    target.searchParams.set('checkout', 'true');
  }

  return `${target.pathname}${target.search}${target.hash}`;
}
