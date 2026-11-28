'use client';

import React, { useState } from 'react';
import {
  Clock,
  AlertCircle,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Ban,
  Zap,
  Headphones,
  XCircle,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { useAccountStatus } from '@/lib/useAccountStatus';
import { Header } from './Header';

export interface OrderItem {
  id: string;
  type: 'BUY' | 'SELL';
  asset: 'USDT' | 'USDC';
  network: string;
  fiatAmount: number;
  cryptoAmount: number;
  status: 'PAYMENT_PENDING' | 'ESCROW_LOCKED' | 'COMPLETED' | 'DISPUTED' | 'CANCELLED';
  counterparty: string;
  paymentMethod?: 'UPI' | 'IMPS';
  upiId?: string;
  bankDetails?: {
    accountNumber?: string;
    ifsc?: string;
    bankName?: string;
    accountHolder?: string;
  };
  createdAt: string;
}

const INITIAL_ORDERS: OrderItem[] = [];

export function OrdersCard({
  onNewTrade,
  showMenuIcon = true,
  showHeader = true,
  onOpenTradeRoom,
}: {
  onNewTrade?: () => void;
  showMenuIcon?: boolean;
  showHeader?: boolean;
  onOpenTradeRoom?: (orderId: string) => void;
}) {
  const [isDark, setIsDark] = useState(true);
  const [orders, setOrders] = useState<OrderItem[]>(INITIAL_ORDERS);
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<OrderItem | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('I do not want to trade anymore');
  const { isBlocked, isBanned, accountStatus } = useAccountStatus('crow_trader');

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('crow_user_orders');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Normalize format
          const normalized = parsed.map((item: Record<string, unknown>) => ({
            id: String(item.id || ''),
            type: (item.type || (item.side ? String(item.side).toUpperCase() : 'BUY')) as 'BUY' | 'SELL',
            asset: (item.asset === 'USDC' ? 'USDC' : 'USDT') as 'USDT' | 'USDC',
            network: String(item.network || 'TRC20'),
            fiatAmount: Number(item.fiatAmount) || 0,
            cryptoAmount: Number(item.cryptoAmount) || 0,
            status: (item.status as OrderItem['status']) || 'PAYMENT_PENDING',
            counterparty: String(item.counterparty || '@p2p_merchant'),
            paymentMethod: (item.paymentMethod as 'UPI' | 'IMPS') || 'UPI',
            upiId:
              item.upiId ? String(item.upiId) :
              `${String(item.counterparty || 'merchant')
                .replace('@', '')
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, '')}@okhdfcbank`,
            bankDetails: (item.bankDetails as OrderItem['bankDetails']) || {
              accountNumber: '50100492817281',
              ifsc: 'HDFC0000128',
              bankName: 'HDFC Bank',
              accountHolder: String(item.counterparty || 'P2P MERCHANT').replace('@', '').toUpperCase(),
            },
            createdAt: item.createdAt ? new Date(String(item.createdAt)).toLocaleDateString() : 'Just now',
          }));
          setOrders(normalized);
        }
      }
    } catch {}
  }, []);

  const [copiedText, setCopiedText] = useState<string | null>(null);

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 2000);
    }
  };

  const updateOrderStatus = (orderId: string, newStatus: OrderItem['status']) => {
    setOrders((prev) => {
      const updated = prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o));
      try {
        const raw = localStorage.getItem('crow_user_orders');
        if (raw) {
          const list = JSON.parse(raw);
          const next = list.map((item: Record<string, unknown>) =>
            item.id === orderId ? { ...item, status: newStatus } : item,
          );
          localStorage.setItem('crow_user_orders', JSON.stringify(next));
        }

        // Live custodial settlement when order completes
        if (newStatus === 'COMPLETED') {
          const target = prev.find((o) => o.id === orderId);
          if (target) {
            const rawBal = localStorage.getItem('crow_wallet_balances');
            const balances = rawBal ? JSON.parse(rawBal) : { USDT: 1250.5, USDC: 600.0 };
            const delta = target.cryptoAmount;

            if (target.type === 'BUY') {
              balances[target.asset] = (balances[target.asset] || 0) + delta;
            } else {
              balances[target.asset] = Math.max(0, (balances[target.asset] || 0) - delta);
            }
            localStorage.setItem('crow_wallet_balances', JSON.stringify(balances));

            // Record transaction
            const rawTxs = localStorage.getItem('crow_wallet_txs');
            const txs = rawTxs ? JSON.parse(rawTxs) : [];
            const newTx = {
              id: 'tx-settle-' + Date.now(),
              type: target.type === 'BUY' ? 'receive' : 'send',
              asset: target.asset,
              network: target.network || 'Polygon',
              amount: delta,
              recipientAddress: target.counterparty,
              txHash: '0x' + Math.random().toString(16).substring(2, 14),
              timestamp: 'Just now',
              status: 'CONFIRMED',
            };
            localStorage.setItem('crow_wallet_txs', JSON.stringify([newTx, ...txs]));

            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('crow_balances_updated'));
            }
          }
        }
      } catch {}
      return updated;
    });
  };

  const handleNeedHelp = (order: OrderItem) => {
    updateOrderStatus(order.id, 'DISPUTED');
    try {
      const existing = JSON.parse(localStorage.getItem('crow_admin_disputes') || '{}');
      existing[order.id] = {
        disputeId: `DISP-${order.id.slice(0, 8)}`,
        orderId: order.id,
        reason:
          order.type === 'SELL'
            ? 'Seller requested order cancellation / dispute mediation for locked custody'
            : 'Buyer requested support dispute mediation',
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem('crow_admin_disputes', JSON.stringify(existing));
    } catch {}
    if (onOpenTradeRoom) {
      onOpenTradeRoom(order.id);
    }
    setSelectedOrder(null);
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextDark);
    }
  };

  return (
    <div
      data-testid="orders-card-container"
      className="w-full max-w-md mx-auto bg-[var(--surface-100)] rounded-2xl sm:rounded-3xl border border-[var(--card-border)] shadow-xl relative z-10 flex flex-col overflow-hidden transition-all duration-300"
    >
      {showHeader && (
        <Header isDark={isDark} onToggleTheme={toggleTheme} showMenuIcon={showMenuIcon} />
      )}

      {/* Compliance Blocked Banner */}
      {(isBlocked || isBanned) && (
        <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-500 animate-in fade-in">
          <Ban className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-heading font-extrabold tracking-wide uppercase">
              Account {accountStatus}: Actions Frozen
            </span>
            <p className="text-[11px] text-rose-400">
              Fund release, transfers, and dispute submissions are restricted by compliance.
            </p>
          </div>
        </div>
      )}

      <div className="px-5 py-4 sm:px-7 border-b border-[var(--card-border)]/60 flex items-center justify-between">
        <div>
          <h2 className="font-heading font-extrabold text-lg text-[var(--text-main)]">
            P2P Orders
          </h2>
          <p className="text-xs text-[var(--surface-500)]">
            Bank transfer & custodial crypto settlement
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
          {
            orders.filter(
              (o) =>
                o.status === 'ESCROW_LOCKED' ||
                o.status === 'PAYMENT_PENDING' ||
                o.status === 'DISPUTED',
            ).length
          }{' '}
          Active
        </span>
      </div>

      <div className="p-4 sm:p-6 flex-1 space-y-3 overflow-y-auto max-h-[460px] flex flex-col">
        {orders.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 my-auto">
            <div className="w-12 h-12 rounded-2xl bg-[var(--surface-200)] flex items-center justify-center text-[var(--surface-500)]">
              <Clock className="w-6 h-6 text-emerald-500" />
            </div>
            <div className="space-y-1">
              <h3 className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                No Active Orders
              </h3>
              <p className="text-xs text-[var(--surface-500)] max-w-xs leading-relaxed">
                When you initiate a buy or sell trade, your live transfers and receipts will appear
                here.
              </p>
            </div>
            <button
              type="button"
              onClick={onNewTrade}
              className="mt-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-extrabold text-xs shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
            >
              Start New Trade
            </button>
          </div>
        ) : (
          orders.map((ord) => {
            const isBuy = ord.type === 'BUY';

            return (
              <div
                key={ord.id}
                onClick={() => setSelectedOrder(ord)}
                className="p-3.5 rounded-2xl bg-[var(--surface-200)]/70 hover:bg-[var(--surface-200)] border border-[var(--card-border)] transition-all cursor-pointer space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                        isBuy
                          ? 'bg-emerald-500/10 text-emerald-500'
                          : 'bg-blue-500/10 text-blue-500'
                      }`}
                    >
                      {isBuy ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                        <span>
                          {ord.type} {ord.asset}
                        </span>
                        <span className="text-[10px] text-emerald-500 font-semibold px-1.5 py-0.2 bg-emerald-500/10 rounded">
                          {ord.network}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--surface-500)]">{ord.createdAt}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-heading font-extrabold text-sm text-[var(--text-main)]">
                      ₹{ord.fiatAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--surface-500)]">
                      {ord.cryptoAmount} {ord.asset}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[var(--card-border)]/40 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--surface-500)]">With:</span>
                    <span className="font-semibold text-[var(--text-main)]">
                      {ord.counterparty}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {ord.status === 'ESCROW_LOCKED' && (
                      <span className="flex items-center gap-1 text-amber-500 font-bold bg-amber-500/10 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3 animate-spin" /> Order Locked
                      </span>
                    )}
                    {ord.status === 'COMPLETED' && (
                      <span className="flex items-center gap-1 text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> {ord.type === 'SELL' ? 'Released' : 'Completed'}
                      </span>
                    )}
                    {ord.status === 'DISPUTED' && (
                      <span className="flex items-center gap-1 text-rose-500 font-bold bg-rose-500/10 px-2 py-0.5 rounded-full">
                        <AlertCircle className="w-3 h-3" /> Under Review
                      </span>
                    )}
                    {ord.status === 'CANCELLED' && (
                      <span className="flex items-center gap-1 text-[var(--surface-500)] font-bold bg-[var(--surface-200)] px-2 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3 text-rose-400" /> Cancelled
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Order Modal Detail */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-500">
                  {selectedOrder.type} Order
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  {selectedOrder.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-sm font-bold text-[var(--surface-600)]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-[var(--surface-500)]">Amount:</span>
                <span className="font-bold text-[var(--text-main)]">
                  ₹{selectedOrder.fiatAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--surface-500)]">Crypto:</span>
                <span className="font-bold text-[var(--text-main)]">
                  {selectedOrder.cryptoAmount} {selectedOrder.asset} ({selectedOrder.network})
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--surface-500)]">Counterparty:</span>
                <span className="font-bold text-[var(--text-main)]">
                  {selectedOrder.counterparty}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--surface-500)]">Status:</span>
                <span className="font-bold text-emerald-500">
                  {selectedOrder.status === 'COMPLETED'
                    ? (selectedOrder.type === 'SELL' ? 'Released' : 'Completed')
                    : selectedOrder.status}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--surface-500)]">Protection:</span>
                <span className="font-bold text-[var(--text-main)]">
                  RAMP-FLOW Double-Entry Custody
                </span>
              </div>
            </div>

            {/* Payment Destination Details (For Buyer to pay Counterparty) */}
            {(selectedOrder.upiId || selectedOrder.bankDetails) &&
              selectedOrder.status === 'PAYMENT_PENDING' && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                  <span className="font-extrabold text-[10px] text-emerald-400 uppercase tracking-wider block">
                    Payment Instructions (Pay Seller Directly)
                  </span>

                  {selectedOrder.upiId && (
                    <div className="flex items-center justify-between bg-[var(--surface-100)] p-2 rounded-xl text-xs">
                      <div>
                        <span className="text-[10px] text-[var(--surface-500)] block">
                          UPI ID / VPA
                        </span>
                        <span className="font-mono font-bold text-[var(--text-main)]">
                          {selectedOrder.upiId}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedOrder.upiId) copyToClipboard(selectedOrder.upiId);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-[10px] uppercase hover:bg-emerald-500/30 transition-colors cursor-pointer"
                      >
                        {copiedText === selectedOrder.upiId ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  )}

                  {selectedOrder.bankDetails && (
                    <div className="bg-[var(--surface-100)] p-2 rounded-xl text-[11px] space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[var(--surface-500)]">Bank:</span>
                        <span className="font-bold">{selectedOrder.bankDetails.bankName}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--surface-500)]">A/C:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold">
                            {selectedOrder.bankDetails.accountNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedOrder.bankDetails?.accountNumber) {
                                copyToClipboard(selectedOrder.bankDetails.accountNumber);
                              }
                            }}
                            className="text-[9px] text-emerald-400 font-bold uppercase underline"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--surface-500)]">IFSC:</span>
                        <span className="font-mono font-bold">
                          {selectedOrder.bankDetails.ifsc}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

            {/* Primary Action: Enter Dedicated P2P Trade Room & Chat */}
            {onOpenTradeRoom && (
              <button
                type="button"
                onClick={() => {
                  onOpenTradeRoom(selectedOrder.id);
                  setSelectedOrder(null);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white font-heading font-extrabold text-xs shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>Open Live Trade Room & Chat →</span>
              </button>
            )}

            {selectedOrder.status === 'PAYMENT_PENDING' && (
              <div className="space-y-2 pt-2">
                {selectedOrder.type === 'BUY' ? (
                  <button
                    type="button"
                    onClick={() => {
                      updateOrderStatus(selectedOrder.id, 'ESCROW_LOCKED');
                      setSelectedOrder(null);
                    }}
                    className="w-full py-3 rounded-xl font-heading font-extrabold text-white text-xs shadow-md bg-emerald-500 hover:bg-emerald-600 transition-all cursor-pointer"
                  >
                    I Have Transferred INR (Lock Order)
                  </button>
                ) : (
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs text-center space-y-1">
                    <span className="font-extrabold block">Awaiting Buyer Payment</span>
                    <p className="text-[11px] text-[var(--surface-500)]">
                      Buyer {selectedOrder.counterparty} is transferring ₹
                      {selectedOrder.fiatAmount.toLocaleString('en-IN')}. Do NOT release crypto until funds are credited in your account.
                    </p>
                  </div>
                )}

                {/* Two Separate Actions: Cancel Order & Need Help */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOrderToCancel(selectedOrder)}
                    className="w-full py-2.5 rounded-xl border border-rose-500/40 text-rose-500 font-bold text-xs hover:bg-rose-500/10 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel Order</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNeedHelp(selectedOrder)}
                    className="w-full py-2.5 rounded-xl border border-blue-500/40 text-blue-400 font-bold text-xs hover:bg-blue-500/10 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Need Help</span>
                  </button>
                </div>
              </div>
            )}

            {selectedOrder.status === 'ESCROW_LOCKED' && (
              <div className="space-y-2 pt-2">
                {isBlocked && (
                  <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-[11px] font-semibold text-center">
                    All fund release and dispute actions are frozen while account is blocked.
                  </div>
                )}

                {selectedOrder.type === 'SELL' ? (
                  <>
                    {/* Seller Release Button */}
                    <button
                      type="button"
                      disabled={isBlocked || isBanned}
                      onClick={() => {
                        if (isBlocked || isBanned) return;
                        updateOrderStatus(selectedOrder.id, 'COMPLETED');
                        setSelectedOrder(null);
                      }}
                      className={`w-full py-3 rounded-xl font-heading font-extrabold text-white text-xs shadow-md transition-all ${
                        isBlocked || isBanned
                          ? 'bg-gray-500/60 cursor-not-allowed opacity-60'
                          : 'bg-emerald-500 hover:bg-emerald-600 cursor-pointer'
                      }`}
                    >
                      {isBlocked
                        ? 'Release Disabled (Account Blocked)'
                        : 'Confirm Payment Received & Release'}
                    </button>

                    {/* Selling in Escrow Locked: Direct Cancellation is Prohibited */}
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2.5">
                      <div className="flex items-start gap-2">
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold text-amber-400 block leading-tight">
                            Cancellation Locked in Custody
                          </span>
                          <p className="text-[11px] text-[var(--surface-500)] leading-relaxed">
                            Once an order is locked in custodial safety, sellers cannot cancel directly. If buyer payment was not received or you wish to cancel, raise a support request and an admin will review and cancel or resolve the order.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isBlocked || isBanned}
                        onClick={() => handleNeedHelp(selectedOrder)}
                        className={`w-full py-2.5 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                          isBlocked || isBanned
                            ? 'border-gray-500/30 text-gray-400 cursor-not-allowed opacity-50'
                            : 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer'
                        }`}
                      >
                        <Headphones className="w-3.5 h-3.5" />
                        <span>Raise Support Request (Admin Resolution)</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-3 rounded-2xl bg-teal-500/10 border border-teal-500/25 text-teal-400 text-xs text-center space-y-1">
                      <span className="font-extrabold block">Payment Marked as Paid</span>
                      <p className="text-[11px] text-[var(--surface-500)]">
                        Awaiting seller {selectedOrder.counterparty} to verify your bank credit and release crypto.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isBlocked || isBanned}
                      onClick={() => handleNeedHelp(selectedOrder)}
                      className={`w-full py-2.5 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                        isBlocked || isBanned
                          ? 'border-gray-500/30 text-gray-400 cursor-not-allowed opacity-50'
                          : 'border-rose-500/40 text-rose-500 hover:bg-rose-500/10 cursor-pointer'
                      }`}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>Seller Not Releasing? Raise Dispute (Admin Mediation)</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {selectedOrder.status === 'DISPUTED' && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-center space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-rose-400">
                  <AlertCircle className="w-4 h-4" />
                  <span>Support / Dispute Active</span>
                </div>
                <p className="text-[11px] text-[var(--surface-500)] leading-relaxed">
                  An admin support specialist has been assigned to mediate this trade. Funds remain secure in multi-sig custody until resolution.
                </p>
              </div>
            )}

            {selectedOrder.status === 'CANCELLED' && (
              <div className="p-3.5 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] text-center space-y-1">
                <span className="text-xs font-bold text-[var(--surface-500)] block">Order Cancelled</span>
                <p className="text-[11px] text-[var(--surface-500)]">This order was cancelled and closed.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Safety Cancellation Confirmation Modal */}
      {orderToCancel && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Cancel Order?
                </h3>
                <p className="text-[11px] text-[var(--surface-500)]">
                  Order #{orderToCancel.id}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-400 leading-relaxed space-y-1">
              <span className="font-extrabold block">Caution Before Cancelling:</span>
              <p className="text-[11px]">
                If you have already sent money to the counterparty, <strong>DO NOT CANCEL</strong>. Once cancelled, this trade cannot be reversed and custodial release cannot proceed.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[var(--surface-500)] block">
                Reason for Cancellation
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] focus:outline-none focus:border-rose-500"
              >
                <option value="I do not want to trade anymore">I do not want to trade anymore</option>
                <option value="I do not meet the merchant requirements">I do not meet the merchant requirements</option>
                <option value="Issues with payment method">Issues with payment method</option>
                <option value="Merchant is unresponsive">Merchant is unresponsive</option>
                <option value="Other reason">Other reason</option>
              </select>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(orderToCancel.id, 'CANCELLED');
                  setOrderToCancel(null);
                  setSelectedOrder(null);
                }}
                className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-600 active:scale-98 text-white font-heading font-extrabold text-xs shadow-lg shadow-rose-500/25 transition-all cursor-pointer"
              >
                Yes, Confirm Cancel
              </button>
              <button
                type="button"
                onClick={() => setOrderToCancel(null)}
                className="w-full py-2.5 rounded-xl bg-[var(--surface-200)] hover:bg-[var(--surface-300)] text-[var(--text-main)] font-bold text-xs transition-colors cursor-pointer"
              >
                Keep Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
