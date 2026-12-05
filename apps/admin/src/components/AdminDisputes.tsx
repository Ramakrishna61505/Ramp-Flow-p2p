import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createSupabaseEphemeralClient } from '@ramp-flow/api';
import type { AdminRole } from '@ramp-flow/types';
import { canResolveDispute } from '../admin-access';

type AdminClient = ReturnType<typeof createSupabaseEphemeralClient>;
type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'ESCALATED';
type ResolutionCode = 'RELEASE_TO_BUYER' | 'REFUND_TO_SELLER';

interface Dispute {
  id: string;
  orderId: string;
  status: DisputeStatus;
  category: string;
  description: string;
  buyerName: string;
  sellerName: string;
  assetSymbol: string;
  quantity: number;
  fiatAmount: number;
  createdAt: string;
}

interface DisputeMessage {
  id: string;
  senderName: string;
  isInternalNote: boolean;
  body: string;
  evidenceObjectPath: string | null;
  createdAt: string;
}

interface AdminDisputesProps {
  client: AdminClient;
  role: AdminRole;
  initialSelectedId: string | null;
  onQueueChanged: () => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseAmount(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
}

export function parseAdminDisputes(value: unknown): Dispute[] | null {
  if (!Array.isArray(value)) return null;
  const disputes: Dispute[] = [];

  for (const row of value) {
    const quantity = isRecord(row) ? parseAmount(row.quantity) : null;
    const fiatAmount = isRecord(row) ? parseAmount(row.fiat_amount) : null;
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      typeof row.order_id !== 'string' ||
      (row.status !== 'OPEN' && row.status !== 'UNDER_REVIEW' && row.status !== 'ESCALATED') ||
      typeof row.category !== 'string' ||
      typeof row.description !== 'string' ||
      typeof row.buyer_name !== 'string' ||
      typeof row.seller_name !== 'string' ||
      typeof row.asset_symbol !== 'string' ||
      quantity === null ||
      fiatAmount === null ||
      typeof row.created_at !== 'string'
    ) {
      return null;
    }

    disputes.push({
      id: row.id,
      orderId: row.order_id,
      status: row.status,
      category: row.category,
      description: row.description,
      buyerName: row.buyer_name,
      sellerName: row.seller_name,
      assetSymbol: row.asset_symbol,
      quantity,
      fiatAmount,
      createdAt: row.created_at,
    });
  }
  return disputes;
}

export function parseAdminDisputeMessages(value: unknown): DisputeMessage[] | null {
  if (!Array.isArray(value)) return null;
  const messages: DisputeMessage[] = [];

  for (const row of value) {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      typeof row.sender_name !== 'string' ||
      typeof row.is_internal_note !== 'boolean' ||
      typeof row.body !== 'string' ||
      (typeof row.evidence_object_path !== 'string' && row.evidence_object_path !== null) ||
      typeof row.created_at !== 'string'
    ) {
      return null;
    }
    messages.push({
      id: row.id,
      senderName: row.sender_name,
      isInternalNote: row.is_internal_note,
      body: row.body,
      evidenceObjectPath: row.evidence_object_path,
      createdAt: row.created_at,
    });
  }
  return messages;
}

export function AdminDisputes({
  client,
  role,
  initialSelectedId,
  onQueueChanged,
}: AdminDisputesProps) {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? '');
  const [messages, setMessages] = useState<DisputeMessage[]>([]);
  const [messageBody, setMessageBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [nextStatus, setNextStatus] = useState<DisputeStatus>('UNDER_REVIEW');
  const [statusReason, setStatusReason] = useState('');
  const [resolutionReason, setResolutionReason] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [liveUpdates, setLiveUpdates] = useState(true);
  const resolutionKeys = useRef(new Map<string, string>());
  const selectedDispute = useMemo(
    () => disputes.find((dispute) => dispute.id === selectedId) ?? null,
    [disputes, selectedId],
  );
  const escalatedCount = disputes.filter((dispute) => dispute.status === 'ESCALATED').length;

  const loadDisputes = useCallback(async () => {
    const { data, error } = await client.rpc('admin_list_disputes');
    if (error) {
      setQueueError('Unable to load disputes. Verify your admin session and retry.');
      setIsLoading(false);
      return;
    }
    const parsed = parseAdminDisputes(data);
    if (!parsed) {
      setQueueError('Dispute data could not be read safely.');
      setIsLoading(false);
      return;
    }

    setDisputes(parsed);
    setQueueError(null);
    setErrorMessage(null);
    setSelectedId((current) =>
      parsed.some((dispute) => dispute.id === current) ? current : (parsed[0]?.id ?? ''),
    );
    setIsLoading(false);
  }, [client]);

  const loadMessages = useCallback(
    async (disputeId: string) => {
      const { data, error } = await client.rpc('admin_list_dispute_messages', {
        p_dispute_id: disputeId,
      });
      if (error) {
        setErrorMessage('Unable to load the dispute conversation.');
        return;
      }
      const parsed = parseAdminDisputeMessages(data);
      if (!parsed) {
        setErrorMessage('Dispute messages could not be read safely.');
        return;
      }
      setMessages(parsed);
    },
    [client],
  );

  useEffect(() => {
    void loadDisputes();
    const channel = client
      .channel('admin-disputes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, () => {
        void loadDisputes();
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'dispute_messages' },
        () => {
          if (selectedId) void loadMessages(selectedId);
        },
      )
      .subscribe((status) => {
        setLiveUpdates(status === 'SUBSCRIBED');
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [client, loadDisputes, loadMessages, selectedId]);

  useEffect(() => {
    if (selectedId) void loadMessages(selectedId);
    else setMessages([]);
  }, [loadMessages, selectedId]);

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDispute || !messageBody.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const { error } = await client.rpc('add_dispute_message', {
      p_dispute_id: selectedDispute.id,
      p_body: messageBody.trim(),
      p_is_internal_note: isInternalNote,
      p_evidence_object_path: null,
    });
    if (error) {
      setErrorMessage('Message could not be added. Check your admin access and retry.');
      setIsSubmitting(false);
      return;
    }

    setMessageBody('');
    setSuccessMessage(
      isInternalNote ? 'Internal note added.' : 'Message sent to the dispute record.',
    );
    await loadMessages(selectedDispute.id);
    setIsSubmitting(false);
  }

  async function handleStatusUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDispute || statusReason.trim().length < 3) {
      setErrorMessage('Enter a reason of at least 3 characters.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const { error } = await client.rpc('admin_update_dispute_status', {
      p_dispute_id: selectedDispute.id,
      p_status: nextStatus,
      p_reason: statusReason.trim(),
    });
    if (error) {
      setErrorMessage('Dispute status could not be updated. Verify the case is still open.');
      setIsSubmitting(false);
      return;
    }

    setStatusReason('');
    setSuccessMessage('Dispute status updated and recorded in the audit log.');
    await loadDisputes();
    await onQueueChanged();
    setIsSubmitting(false);
  }

  async function handleResolution(code: ResolutionCode) {
    if (!selectedDispute || !canResolveDispute(role)) return;
    if (resolutionReason.trim().length < 3) {
      setErrorMessage('Enter a resolution reason of at least 3 characters.');
      return;
    }
    const resolutionLabel =
      code === 'RELEASE_TO_BUYER' ? 'release escrow to the buyer' : 'refund escrow to the seller';
    if (
      !window.confirm(
        `Confirm final settlement: ${resolutionLabel} for order ${selectedDispute.orderId}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const key = `${selectedDispute.id}:${code}`;
    let idempotencyKey = resolutionKeys.current.get(key);
    if (!idempotencyKey) {
      idempotencyKey = crypto.randomUUID();
      resolutionKeys.current.set(key, idempotencyKey);
    }

    const { error } = await client.rpc('resolve_dispute', {
      p_dispute_id: selectedDispute.id,
      p_resolution_code: code,
      p_reason: resolutionReason.trim(),
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      setErrorMessage('Settlement was not confirmed. Refresh the case before retrying.');
      setIsSubmitting(false);
      return;
    }

    resolutionKeys.current.delete(key);
    setResolutionReason('');
    setSuccessMessage('Dispute settled. The ledger and escrow changes were recorded.');
    await loadDisputes();
    await onQueueChanged();
    setIsSubmitting(false);
  }

  return (
    <section className="admin-disputes" aria-labelledby="admin-disputes-title">
      <header className="admin-disputes__header">
        <div>
          <h2 id="admin-disputes-title">Disputes</h2>
          <p>Review evidence, communicate with both parties, and record case decisions.</p>
        </div>
        <div className="admin-disputes__header-meta">
          <span
            className={`admin-disputes__live ${liveUpdates ? 'admin-disputes__live--connected' : ''}`}
            role="status"
          >
            <span aria-hidden="true" />
            {liveUpdates ? 'Live updates on' : 'Live updates unavailable'}
          </span>
          {!isLoading && !queueError && (
            <span className="admin-disputes__queue-count" aria-live="polite">
              {disputes.length} open {disputes.length === 1 ? 'case' : 'cases'}
            </span>
          )}
        </div>
      </header>

      {errorMessage && (
        <p className="admin-disputes__feedback admin-disputes__feedback--error" role="alert">
          {errorMessage}
        </p>
      )}
      {queueError && (
        <div className="admin-disputes__queue-error" role="alert">
          <p>
            {queueError}
            {disputes.length > 0 && ' Showing the last loaded queue.'}
          </p>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              setIsLoading(true);
              void loadDisputes();
            }}
          >
            Retry
          </button>
        </div>
      )}
      {successMessage && (
        <p className="admin-disputes__feedback" role="status">
          {successMessage}
        </p>
      )}

      {isLoading ? (
        <p className="admin-disputes__empty">Loading disputes…</p>
      ) : disputes.length === 0 ? (
        !queueError && <p className="admin-disputes__empty">No open disputes require review.</p>
      ) : (
        <div className="admin-disputes__layout">
          <nav className="admin-disputes__queue" aria-label="Open disputes">
            <div className="admin-disputes__queue-heading">
              <div>
                <h3>Open queue</h3>
                <span>{disputes.length} cases</span>
              </div>
              {escalatedCount > 0 && (
                <span className="admin-disputes__escalated-count">{escalatedCount} escalated</span>
              )}
            </div>
            {disputes.map((dispute) => (
              <button
                type="button"
                key={dispute.id}
                aria-current={dispute.id === selectedId ? 'page' : undefined}
                onClick={() => setSelectedId(dispute.id)}
              >
                <span className="admin-disputes__queue-item-heading">
                  <strong>{dispute.category}</strong>
                  <span className="admin-disputes__status" data-status={dispute.status}>
                    {dispute.status.replaceAll('_', ' ')}
                  </span>
                </span>
                <span className="admin-disputes__queue-order">Order {dispute.orderId}</span>
                <span className="admin-disputes__queue-parties">
                  {dispute.buyerName} <span aria-hidden="true">↔</span> {dispute.sellerName}
                </span>
                <span className="admin-disputes__queue-meta">
                  {dispute.quantity} {dispute.assetSymbol} · ₹
                  {dispute.fiatAmount.toLocaleString('en-IN')}
                </span>
                <small>{new Date(dispute.createdAt).toLocaleDateString()}</small>
              </button>
            ))}
          </nav>

          {selectedDispute && (
            <article className="admin-disputes__case">
              <header>
                <div>
                  <p className="admin-disputes__eyebrow">Order {selectedDispute.orderId}</p>
                  <h3>{selectedDispute.category}</h3>
                </div>
                <span className="admin-disputes__status" data-status={selectedDispute.status}>
                  {selectedDispute.status.replaceAll('_', ' ')}
                </span>
              </header>
              <p>{selectedDispute.description}</p>
              <dl className="admin-disputes__details">
                <div>
                  <dt>Buyer</dt>
                  <dd>{selectedDispute.buyerName}</dd>
                </div>
                <div>
                  <dt>Seller</dt>
                  <dd>{selectedDispute.sellerName}</dd>
                </div>
                <div>
                  <dt>Escrow quantity</dt>
                  <dd>
                    {selectedDispute.quantity} {selectedDispute.assetSymbol}
                  </dd>
                </div>
                <div>
                  <dt>Fiat amount</dt>
                  <dd>₹{selectedDispute.fiatAmount.toLocaleString('en-IN')}</dd>
                </div>
              </dl>

              <section
                className="admin-disputes__messages"
                aria-label="Dispute messages"
                aria-live="polite"
              >
                <header className="admin-disputes__section-heading">
                  <h4>Case history</h4>
                  <span>{messages.length} updates</span>
                </header>
                {messages.length === 0 ? (
                  <p>No messages or internal notes yet.</p>
                ) : (
                  messages.map((message) => (
                    <article
                      className={
                        message.isInternalNote
                          ? 'admin-disputes__message admin-disputes__message--internal'
                          : 'admin-disputes__message'
                      }
                      key={message.id}
                    >
                      <header>
                        <strong>{message.senderName}</strong>
                        <time dateTime={message.createdAt}>
                          {new Date(message.createdAt).toLocaleString()}
                        </time>
                        {message.isInternalNote && <span>Internal note</span>}
                      </header>
                      <p>{message.body}</p>
                      {message.evidenceObjectPath && (
                        <code>Evidence: {message.evidenceObjectPath}</code>
                      )}
                    </article>
                  ))
                )}
              </section>

              <form
                className="admin-disputes__form admin-disputes__form--message"
                onSubmit={handleSendMessage}
              >
                <div className="admin-disputes__form-heading">
                  <h4>Reply to case</h4>
                  <span>Add a message or internal note to the audit history.</span>
                </div>
                <label>
                  {isInternalNote ? 'Internal note' : 'Message'}
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={messageBody}
                    onChange={(event) => setMessageBody(event.target.value)}
                    required
                  />
                </label>
                <label className="admin-disputes__checkbox">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(event) => setIsInternalNote(event.target.checked)}
                  />
                  Internal note (visible to admins only)
                </label>
                <button type="submit" disabled={isSubmitting || !messageBody.trim()}>
                  Send message
                </button>
              </form>

              <form
                className="admin-disputes__form admin-disputes__form--status"
                onSubmit={handleStatusUpdate}
              >
                <div className="admin-disputes__form-heading">
                  <h4>Update case status</h4>
                  <span>Every status change requires a reason.</span>
                </div>
                <label>
                  Case status
                  <select
                    value={nextStatus}
                    onChange={(event) => {
                      const status = event.target.value;
                      if (
                        status === 'OPEN' ||
                        status === 'UNDER_REVIEW' ||
                        status === 'ESCALATED'
                      ) {
                        setNextStatus(status);
                      }
                    }}
                  >
                    <option value="OPEN">Open</option>
                    <option value="UNDER_REVIEW">Under review</option>
                    <option value="ESCALATED">Escalated</option>
                  </select>
                </label>
                <label>
                  Status change reason
                  <input
                    type="text"
                    minLength={3}
                    maxLength={500}
                    value={statusReason}
                    onChange={(event) => setStatusReason(event.target.value)}
                    required
                  />
                </label>
                <button type="submit" disabled={isSubmitting}>
                  Update status
                </button>
              </form>

              {canResolveDispute(role) ? (
                <section className="admin-disputes__settlement">
                  <h4>Final settlement · Super Admin only</h4>
                  <label>
                    Resolution reason
                    <textarea
                      rows={2}
                      minLength={3}
                      maxLength={500}
                      value={resolutionReason}
                      onChange={(event) => setResolutionReason(event.target.value)}
                      required
                    />
                  </label>
                  <div>
                    <button
                      type="button"
                      disabled={isSubmitting || resolutionReason.trim().length < 3}
                      onClick={() => void handleResolution('RELEASE_TO_BUYER')}
                    >
                      Release to buyer
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || resolutionReason.trim().length < 3}
                      onClick={() => void handleResolution('REFUND_TO_SELLER')}
                    >
                      Refund to seller
                    </button>
                  </div>
                </section>
              ) : (
                <p className="admin-disputes__boundary">
                  Support can investigate, message parties, add internal notes, and escalate cases.
                  Final escrow release or refund requires a Super Admin.
                </p>
              )}
            </article>
          )}
        </div>
      )}
    </section>
  );
}
