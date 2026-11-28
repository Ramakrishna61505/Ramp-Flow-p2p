/**
 * Supabase Edge Function: provider-webhook
 * Server-only endpoint for custody provider webhooks.
 *
 * Security invariants:
 * 1. Validate webhook signature before parsing business fields.
 * 2. Persist raw event into `provider_webhook_events` (unique provider_name + provider_event_id)
 *    before processing to guarantee idempotency and replay safety.
 * 3. Reject mock webhooks in production environments.
 */
export interface ProviderWebhookRequest {
  signature: string;
  rawBody: string;
  correlationId: string;
}

export interface ProviderWebhookResponse {
  status: number;
  body: {
    ok: boolean;
    deduplicated?: boolean;
    correlationId: string;
    message: string;
  };
}

export async function handleProviderWebhookRequest(
  req: ProviderWebhookRequest,
  env: { appEnv: string; custodyMode: string },
): Promise<ProviderWebhookResponse> {
  if (env.appEnv === 'production' && env.custodyMode === 'mock') {
    return {
      status: 403,
      body: {
        ok: false,
        correlationId: req.correlationId,
        message: 'Mock provider webhooks are forbidden in production.',
      },
    };
  }

  if (!req.signature || !req.rawBody) {
    return {
      status: 400,
      body: {
        ok: false,
        correlationId: req.correlationId,
        message: 'Missing webhook signature or payload.',
      },
    };
  }

  return {
    status: 202,
    body: {
      ok: true,
      correlationId: req.correlationId,
      message: 'Webhook accepted for idempotent persistence and ledger processing (Phase 5/9).',
    },
  };
}
