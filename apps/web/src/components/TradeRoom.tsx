/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Send,
  Paperclip,
  Smartphone,
  Building2,
  Lock,
  Headphones,
  AlertTriangle,
  Zap,
  QrCode,
  Ban,
  UploadCloud,
  FileText,
  X,
  Crown,
  Bot,
} from 'lucide-react';
import { useAuth } from '@/lib/useAuth';

export type MessageSenderRole =
  | 'buyer'
  | 'seller'
  | 'system'
  | 'support'
  | 'support_admin'
  | 'super_admin';

export interface EvidenceFile {
  id: string;
  name: string;
  size: number;
  type: string;
  dataUrl: string;
  storagePath: string;
}

export interface ChatMessage {
  id: string;
  sender: MessageSenderRole;
  senderName: string;
  text: string;
  timestamp: string;
  channel?: 'counterparty' | 'support';
  roleBadge?: string;
  isProofAttachment?: boolean;
  attachmentName?: string;
  evidenceList?: Array<{ name: string; dataUrl: string; path?: string }>;
}

export interface TradeRoomProps {
  orderId: string | null;
  onBack: () => void;
  onNavigateToWallet?: () => void;
}

export function TradeRoom({ orderId, onBack, onNavigateToWallet }: TradeRoomProps) {
  const { user } = useAuth();

  // Order Details State
  const [order, setOrder] = useState<any>(null);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(900); // 15 mins default
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'chat'>('details'); // For mobile responsive split
  const [paymentRail, setPaymentRail] = useState<'UPI' | 'IMPS'>('UPI');
  const [showQrModal, setShowQrModal] = useState(false);

  // Release confirmation modal
  const [confirmReleaseOpen, setConfirmReleaseOpen] = useState(false);
  const [hasVerifiedBank, setHasVerifiedBank] = useState(false);

  // Cancel order confirmation modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('I do not want to trade anymore');

  // Dispute modal & state
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState(
    'Payment transferred but counterparty has not released',
  );
  const [disputeUtr, setDisputeUtr] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<EvidenceFile[]>([]);
  const evidenceInputRef = useRef<HTMLInputElement>(null);

  const handleEvidenceSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    processNewEvidenceFiles(Array.from(files));
    e.target.value = '';
  };

  const handleEvidenceDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processNewEvidenceFiles(Array.from(e.dataTransfer.files));
    }
  };

  const processNewEvidenceFiles = (incoming: File[]) => {
    const remainingSlots = 3 - evidenceFiles.length;
    if (remainingSlots <= 0) return;

    const toProcess = incoming.slice(0, remainingSlots);
    toProcess.forEach((file) => {
      if (file.size > 10 * 1024 * 1024) {
        alert(`File ${file.name} exceeds 10MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const newEvidence: EvidenceFile = {
          id: `ev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'image/png',
          dataUrl,
          storagePath: `dispute-evidence/${order?.id || 'ORD'}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        };
        setEvidenceFiles((prev) => (prev.length < 3 ? [...prev, newEvidence] : prev));
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveEvidence = (id: string) => {
    setEvidenceFiles((prev) => prev.filter((item) => item.id !== id));
  };

  // Live Chat State & Dual-Tab Channel
  const [chatTab, setChatTab] = useState<'counterparty' | 'support'>('counterparty');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (order?.status === 'DISPUTED') {
      setChatTab('support');
    }
  }, [order?.status]);

  // Load Order from localStorage
  useEffect(() => {
    if (!orderId) return;

    try {
      const stored = localStorage.getItem('crow_user_orders');
      if (stored) {
        const orders = JSON.parse(stored);
        const found = orders.find((o: Record<string, unknown>) => o.id === orderId);
        if (found) {
          setOrder(found);

          // Seed default chat if none exists for this order
          const chatKey = `crow_chat_${orderId}`;
          const storedChat = localStorage.getItem(chatKey);
          if (storedChat) {
            setMessages(JSON.parse(storedChat));
          } else {
            const initialChat: ChatMessage[] = [
              {
                id: 'sys-1',
                sender: 'system',
                senderName: 'RAMP-FLOW Protocol',
                text: `Order ${orderId} created. ${found.cryptoAmount} ${found.asset} is locked in custodial safe.`,
                timestamp: 'Just now',
              },
              {
                id: 'msg-1',
                sender: 'seller',
                senderName: found.counterparty || 'Counterparty',
                text: `Hello! Please send exact ₹${found.fiatAmount.toLocaleString()} via ${found.paymentMethod || 'UPI'}. Do NOT write crypto or USDT in remarks.`,
                timestamp: 'Just now',
              },
            ];
            setMessages(initialChat);
            localStorage.setItem(chatKey, JSON.stringify(initialChat));
          }
        }
      }
    } catch {}
  }, [orderId]);

  // Countdown timer
  useEffect(() => {
    if (order?.paymentMethod === 'IMPS') {
      setPaymentRail('IMPS');
    } else {
      setPaymentRail('UPI');
    }
  }, [order?.paymentMethod]);

  useEffect(() => {
    if (
      !order ||
      order.status === 'COMPLETED' ||
      order.status === 'CANCELLED' ||
      order.status === 'REFUNDED' ||
      order.status === 'DISPUTED'
    ) {
      return;
    }
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [order]);

  // Real-time synchronization of Admin Dispute Decisions with TradeRoom
  useEffect(() => {
    if (!order) return;

    const checkDisputeResolution = async () => {
      try {
        let disputeData: any = null;

        const findDisputeForOrder = (map: any) => {
          if (!map || typeof map !== 'object') return null;
          // 1. Keyed directly by order ID or dispute ID
          if (map[order.id]) return map[order.id];
          if (map[`DISP-${order.id}`]) return map[`DISP-${order.id}`];
          if (order.dispute?.id && map[order.dispute.id]) return map[order.dispute.id];

          // 2. Matching orderId property inside dispute
          for (const d of Object.values(map)) {
            if (d && typeof d === 'object') {
              const item = d as any;
              if (item.orderId === order.id || (order.dispute?.id && item.id === order.dispute.id)) {
                return item;
              }
            }
          }

          // 3. Special seed order ORD-3600 matches DISP-2024-001
          if (order.id === 'ORD-3600' && map['DISP-2024-001']) {
            return map['DISP-2024-001'];
          }

          return null;
        };

        // 1. Check local storage first (same-origin / dev events)
        const localRaw = localStorage.getItem('crow_dev_disputes');
        if (localRaw) {
          const parsed = JSON.parse(localRaw);
          disputeData = findDisputeForOrder(parsed);
        }

        // 2. Fetch from Next.js API route /api/disputes
        if (!disputeData || disputeData.status === 'AWAITING_ADMIN_DECISION') {
          const res = await fetch('/api/disputes');
          if (res.ok) {
            const apiDisputes = await res.json();
            const matched = findDisputeForOrder(apiDisputes);
            if (matched) disputeData = matched;
          }
        }

        if (!disputeData) return;

        // Synchronize real-time chat updates from Admin Dispute Workbench
        if (
          disputeData.chatHistory &&
          Array.isArray(disputeData.chatHistory) &&
          disputeData.chatHistory.length > messages.length
        ) {
          setMessages(disputeData.chatHistory);
          if (orderId) {
            try {
              localStorage.setItem(`crow_chat_${orderId}`, JSON.stringify(disputeData.chatHistory));
            } catch {}
          }
        }

        // If the order is in DISPUTED state and Admin has arbitrated a decision
        if (
          order.status === 'DISPUTED' &&
          (disputeData.status === 'RESOLVED_RELEASED' || disputeData.status === 'RESOLVED_REFUNDED')
        ) {
          if (disputeData.status === 'RESOLVED_RELEASED') {
            const updated = {
              ...order,
              status: 'COMPLETED',
              disputeResolution: {
                code: 'RELEASE_TO_BUYER',
                reason:
                  disputeData.resolutionReason ||
                  'Arbitration Decision: Crypto released to Buyer (Bank UTR 428901847192 confirmed).',
                resolvedAt:
                  disputeData.resolvedAt ||
                  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                verifiedUtr: disputeData.buyerUtr || '428901847192',
              },
            };
            saveUpdatedOrder(updated);

            // Execute live ledger balance credit for buyer
            try {
              const rawBal = localStorage.getItem('crow_wallet_balances');
              const balances = rawBal ? JSON.parse(rawBal) : { USDT: 1250.5, USDC: 600.0 };
              balances[order.asset] = (balances[order.asset] || 0) + order.cryptoAmount;
              localStorage.setItem('crow_wallet_balances', JSON.stringify(balances));

              const rawTxs = localStorage.getItem('crow_wallet_txs');
              const txs = rawTxs ? JSON.parse(rawTxs) : [];
              const newTx = {
                id: 'tx-arb-' + Date.now(),
                type: 'receive',
                asset: order.asset,
                network: order.network || 'Polygon',
                amount: order.cryptoAmount,
                recipientAddress: 'Admin Arbitration Court',
                txHash: '0x' + Math.random().toString(16).substring(2, 14),
                timestamp: 'Just now',
                status: 'CONFIRMED',
              };
              localStorage.setItem('crow_wallet_txs', JSON.stringify([newTx, ...txs]));

              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('crow_balances_updated'));
              }
            } catch {}

            addChatMessage({
              sender: 'system',
              senderName: 'RAMP-FLOW Arbitration Court',
              text: `ARBITRATION RESOLVED: Super Admin verified bank UTR (${disputeData.buyerUtr || '428901847192'}). Ruling: Crypto released to Buyer. ${order.cryptoAmount} ${order.asset} has been credited to your custodial wallet. Trade marked as COMPLETED.`,
            });
          } else if (disputeData.status === 'RESOLVED_REFUNDED') {
            const updated = {
              ...order,
              status: 'REFUNDED',
              disputeResolution: {
                code: 'REFUND_TO_SELLER',
                reason:
                  disputeData.resolutionReason ||
                  'Arbitration Decision: Crypto refunded to Seller (UTR invalid/unsettled).',
                resolvedAt:
                  disputeData.resolvedAt ||
                  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            };
            saveUpdatedOrder(updated);

            addChatMessage({
              sender: 'system',
              senderName: 'RAMP-FLOW Arbitration Court',
              text: `ARBITRATION RESOLVED: Super Admin audited seller records. Payment could not be validated. Ruling: Crypto refunded to seller. Contested order closed.`,
            });
          }
        }
      } catch {}
    };

    checkDisputeResolution();
    const timer = setInterval(checkDisputeResolution, 2000);
    return () => clearInterval(timer);
  }, [order]);

  // Scroll to bottom of chat
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const copyText = (text: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const saveUpdatedOrder = (updatedOrder: any) => {
    setOrder(updatedOrder);
    try {
      const stored = localStorage.getItem('crow_user_orders');
      if (stored) {
        const orders = JSON.parse(stored);
        const next = orders.map((o: any) => (o.id === updatedOrder.id ? updatedOrder : o));
        localStorage.setItem('crow_user_orders', JSON.stringify(next));
      }
    } catch {}
  };

  const addChatMessage = (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMsg: ChatMessage = {
      ...msg,
      id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const nextList = [...messages, newMsg];
    setMessages(nextList);
    if (orderId) {
      try {
        localStorage.setItem(`crow_chat_${orderId}`, JSON.stringify(nextList));
      } catch {}
    }

    // Real-time synchronization of chat history with Admin Dispute Workbench
    const activeDisputeId =
      order?.dispute?.id || (order?.id === 'ORD-3600' ? 'DISP-2024-001' : order?.id ? `DISP-${order.id}` : null);
    if (activeDisputeId) {
      try {
        const stored = localStorage.getItem('crow_dev_disputes');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed[activeDisputeId]) {
            parsed[activeDisputeId].chatHistory = nextList;
            localStorage.setItem('crow_dev_disputes', JSON.stringify(parsed));
            window.dispatchEvent(new Event('storage'));
          }
        }
      } catch {}
    }
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim()) return;

    const isSupportDesk = chatTab === 'support';
    addChatMessage({
      sender: 'buyer',
      senderName: `@${user?.walletName || 'me'}`,
      text: inputMessage.trim(),
      channel: isSupportDesk ? 'support' : 'counterparty',
      roleBadge: 'BUYER',
    });
    setInputMessage('');

    if (isSupportDesk) {
      // Automatic support desk intake confirmation if in mediation
      setTimeout(() => {
        addChatMessage({
          sender: 'support_admin',
          senderName: 'Support Officer Alex',
          text: 'Message received at the official mediation queue. Super Admin & Support Admins are reviewing your order details.',
          channel: 'support',
          roleBadge: 'SUPPORT ADMIN',
        });
      }, 1600);
    } else if (order?.status === 'PAYMENT_PENDING' || order?.status === 'ESCROW_LOCKED') {
      setTimeout(() => {
        addChatMessage({
          sender: 'seller',
          senderName: order.counterparty || 'Counterparty',
          text: 'Got it! I am checking the bank notification right now.',
          channel: 'counterparty',
          roleBadge: 'SELLER',
        });
      }, 2500);
    }
  };

  // Buyer marks payment made
  const handleMarkPaymentTransferred = () => {
    if (!order) return;
    const updated = { ...order, status: 'ESCROW_LOCKED' };
    saveUpdatedOrder(updated);

    addChatMessage({
      sender: 'system',
      senderName: 'Crow-Link Protocol',
      text: `Buyer has marked INR payment transferred. Funds are securely locked until seller verifies and releases.`,
    });

    addChatMessage({
      sender: 'buyer',
      senderName: `@${user?.walletName || 'me'}`,
      text: `I have transferred ₹${order.fiatAmount.toLocaleString()} via ${order.paymentMethod || 'UPI'}. Please confirm and release the crypto.`,
    });
  };

  // Seller releases crypto (Completes trade)
  const handleConfirmReleaseCrypto = () => {
    if (!order) return;
    const updated = { ...order, status: 'COMPLETED' };
    saveUpdatedOrder(updated);
    setConfirmReleaseOpen(false);

    // Live settlement: Credit / Debit wallet
    try {
      const rawBal = localStorage.getItem('crow_wallet_balances');
      const balances = rawBal ? JSON.parse(rawBal) : { USDT: 1250.5, USDC: 600.0 };
      const delta = order.cryptoAmount;

      if (order.side === 'buy') {
        balances[order.asset] = (balances[order.asset] || 0) + delta;
      } else {
        balances[order.asset] = Math.max(0, (balances[order.asset] || 0) - delta);
      }
      localStorage.setItem('crow_wallet_balances', JSON.stringify(balances));

      // Append transaction
      const rawTxs = localStorage.getItem('crow_wallet_txs');
      const txs = rawTxs ? JSON.parse(rawTxs) : [];
      const newTx = {
        id: 'tx-settle-' + Date.now(),
        type: order.side === 'buy' ? 'receive' : 'send',
        asset: order.asset,
        network: order.network || 'Polygon',
        amount: delta,
        recipientAddress: order.counterparty,
        txHash: '0x' + Math.random().toString(16).substring(2, 14),
        timestamp: 'Just now',
        status: 'CONFIRMED',
      };
      localStorage.setItem('crow_wallet_txs', JSON.stringify([newTx, ...txs]));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('crow_balances_updated'));
      }
    } catch {}

    addChatMessage({
      sender: 'system',
      senderName: 'RAMP-FLOW Custody',
      text: `TRADE COMPLETED: ${order.cryptoAmount} ${order.asset} has been released into the buyer's custodial wallet.`,
    });
  };

  // Raise Dispute & inject Support Specialist into chat
  const handleOpenDispute = () => {
    if (!order) return;
    const disputeId = order.dispute?.id || (order.id === 'ORD-3600' ? 'DISP-2024-001' : `DISP-${order.id}`);
    const submittedUtr = disputeUtr.trim() || '428901847192';

    const evidenceSummary =
      evidenceFiles.length > 0
        ? `${evidenceFiles.length} file(s) attached (${evidenceFiles.map((f) => f.name).join(', ')})`
        : 'No proof attached';

    const updated = {
      ...order,
      status: 'DISPUTED',
      dispute: {
        id: disputeId,
        reason: disputeReason,
        utr: submittedUtr,
        status: 'AWAITING_ADMIN_DECISION',
        createdAt: new Date().toISOString(),
        evidenceFiles: evidenceFiles.map((f) => ({
          name: f.name,
          dataUrl: f.dataUrl,
          storagePath: f.storagePath,
        })),
        evidenceObjectPath: evidenceFiles.map((f) => f.storagePath).join('; '),
      },
    };
    saveUpdatedOrder(updated);
    setDisputeModalOpen(false);

    const initialDisputeChat = [
      ...messages,
      {
        id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        sender: 'system' as const,
        senderName: 'Compliance Officer',
        text: `DISPUTE RAISED #${disputeId}: Trade under dispute. Reason: ${disputeReason}. Transaction UTR: ${submittedUtr}.${
          evidenceFiles.length > 0
            ? ` ${evidenceFiles.length} payment proof file(s) uploaded to dispute-evidence bucket.`
            : ''
        } Connecting senior mediation officer.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isProofAttachment: evidenceFiles.length > 0,
        attachmentName: evidenceFiles.map((f) => f.name).join(', '),
        evidenceList: evidenceFiles.map((f) => ({
          name: f.name,
          dataUrl: f.dataUrl,
          path: f.storagePath,
        })),
      },
    ];

    // Sync to /api/disputes so Admin Workbench receives the exact order details
    const disputePayload = {
      id: disputeId,
      orderId: order.id,
      status: 'AWAITING_ADMIN_DECISION',
      cryptoAmount: order.cryptoAmount,
      asset: order.asset,
      fiatAmount: order.fiatAmount,
      buyerClaim: `Sent ₹${order.fiatAmount.toLocaleString()} via ${order.paymentMethod || 'UPI'}. Reason: ${disputeReason}`,
      buyerUtr: `${submittedUtr} (Verified)`,
      buyerEvidence: evidenceSummary,
      evidenceObjectPath: evidenceFiles.map((f) => f.storagePath).join('; '),
      evidenceFiles: evidenceFiles.map((f) => ({
        name: f.name,
        type: f.type,
        dataUrl: f.dataUrl,
        storagePath: f.storagePath,
      })),
      chatHistory: initialDisputeChat,
      sellerClaim: 'Payment not credited in ICICI',
      sellerEvidence: 'Bank statement uploaded',
      resolutionCode: null,
      resolutionReason: null,
      resolvedAt: null,
    };

    fetch('/api/disputes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(disputePayload),
    }).catch(() => undefined);

    try {
      localStorage.setItem('crow_dev_disputes', JSON.stringify({ [disputeId]: disputePayload }));
      window.dispatchEvent(new Event('storage'));
    } catch {}

    addChatMessage({
      sender: 'system',
      senderName: 'Compliance Officer',
      text: `DISPUTE RAISED #${disputeId}: Trade under dispute. Reason: ${disputeReason}. Transaction UTR: ${submittedUtr}.${
        evidenceFiles.length > 0
          ? ` ${evidenceFiles.length} payment proof file(s) uploaded to dispute-evidence bucket.`
          : ''
      } Connecting senior mediation officer.`,
      isProofAttachment: evidenceFiles.length > 0,
      attachmentName: evidenceFiles.map((f) => f.name).join(', '),
      evidenceList: evidenceFiles.map((f) => ({
        name: f.name,
        dataUrl: f.dataUrl,
        path: f.storagePath,
      })),
    });

    // Injected Support Specialist
    setTimeout(() => {
      addChatMessage({
        sender: 'support',
        senderName: 'Support Officer #402',
        text: `Hello, this is Support Officer Alex. I have frozen this trade for compliance mediation. Both parties are requested to remain in this chat. Buyer, please upload a clear screenshot of your bank payment debit displaying the UTR and beneficiary name.`,
      });
    }, 1500);
  };

  // Simulate attaching a payment screenshot / proof
  const handleAttachProof = () => {
    addChatMessage({
      sender: 'buyer',
      senderName: `@${user?.walletName || 'me'}`,
      text: `Uploaded official bank payment receipt. UTR: 419281920192`,
      isProofAttachment: true,
      attachmentName: 'UPI_Payment_Slip_₹' + order?.fiatAmount + '.png',
    });
  };

  if (!order) {
    return (
      <div className="w-full max-w-4xl mx-auto p-8 rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[var(--surface-500)] mx-auto" />
        <h3 className="font-heading font-extrabold text-lg text-[var(--text-main)]">
          Order Not Found
        </h3>
        <p className="text-xs text-[var(--surface-500)]">
          The requested trade order does not exist or has been archived.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-emerald-500 text-white font-bold text-xs cursor-pointer"
        >
          ← Return to Orders
        </button>
      </div>
    );
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const isBuyer =
    (order.side && String(order.side).toLowerCase() === 'buy') ||
    (order.type && String(order.type).toUpperCase() === 'BUY') ||
    (!order.side && !order.type);

  // Resilient Counterparty & Payment Info Fallbacks
  const effectiveCounterparty = order.counterparty || '@crow_trader';
  const cleanCounterparty =
    effectiveCounterparty
      .replace('@', '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '') || 'crow_merchant';
  const displayUpiId = order.upiId || `${cleanCounterparty}@okhdfcbank`;
  const displayBankDetails = order.bankDetails || {
    bankName: 'HDFC Bank',
    accountHolder: effectiveCounterparty.replace('@', '').toUpperCase() + ' ENTERPRISES',
    accountNumber: '50100492817281',
    ifsc: 'HDFC0000128',
  };

  return (
    <div
      data-testid="trade-room-container"
      className="w-full max-w-5xl mx-auto bg-[var(--surface-100)] rounded-2xl sm:rounded-3xl border border-[var(--card-border)] shadow-xl relative z-10 flex flex-col overflow-hidden min-h-0 sm:min-h-[700px] transition-all duration-300"
    >
      {/* Order Room Header */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-[var(--card-border)] bg-[var(--surface-100)] flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-[var(--surface-200)] text-[var(--surface-600)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            title="Back to Orders"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-heading font-extrabold text-base text-[var(--text-main)] tracking-tight">
                Order #{order.id}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold uppercase ${
                  isBuyer
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                }`}
              >
                {isBuyer ? `Buy ${order.asset}` : `Sell ${order.asset}`}
              </span>
            </div>
            <span className="text-[11px] text-[var(--surface-500)]">
              Trading with{' '}
              <span className="font-bold text-[var(--text-main)]">{order.counterparty}</span>
            </span>
          </div>
        </div>

        {/* Status Badge & Countdown */}
        <div className="flex items-center gap-3">
          {order.status === 'PAYMENT_PENDING' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs font-bold font-mono">
              <Clock className="w-3.5 h-3.5 animate-spin" />
              <span>
                {isBuyer
                  ? `Pay within: ${formatTimer(timeLeftSeconds)}`
                  : `Awaiting payment: ${formatTimer(timeLeftSeconds)}`}
              </span>
            </div>
          )}

          {order.status === 'ESCROW_LOCKED' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-400 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {isBuyer ? 'Paid • Awaiting Seller Release' : 'Buyer Paid • Confirm & Release'}
              </span>
            </div>
          )}

          {order.status === 'COMPLETED' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {order.disputeResolution
                  ? (isBuyer ? 'Arbitration Resolved • Completed' : 'Arbitration Resolved • Released')
                  : (isBuyer ? 'Completed' : 'Released')}
              </span>
            </div>
          )}

          {order.status === 'REFUNDED' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-bold">
              <Ban className="w-3.5 h-3.5" />
              <span>Arbitration Resolved • Refunded</span>
            </div>
          )}

          {order.status === 'DISPUTED' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Disputed • Awaiting Admin Decision</span>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Switcher Tabs */}
      <div className="flex md:hidden border-b border-[var(--card-border)] bg-[var(--surface-200)]/80 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('details')}
          className={`flex-1 py-3 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === 'details'
              ? 'bg-[var(--surface-100)] text-emerald-500 border-b-2 border-emerald-500 font-extrabold'
              : 'text-[var(--surface-500)]'
          }`}
        >
          <span>Payment & Action</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-3 text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 relative ${
            activeTab === 'chat'
              ? 'bg-[var(--surface-100)] text-emerald-500 border-b-2 border-emerald-500 font-extrabold'
              : 'text-[var(--surface-500)]'
          }`}
        >
          <span>Live Chat & Support</span>
          <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-mono">
            {messages.length}
          </span>
        </button>
      </div>

      {/* Split Body: Details & Chat */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-visible md:overflow-hidden">
        {/* LEFT COLUMN: ORDER PAYMENT DETAILS & ACTIONS */}
        <div
          className={`md:col-span-7 p-3.5 sm:p-6 overflow-visible md:overflow-y-auto space-y-4 border-r border-[var(--card-border)] pb-36 sm:pb-6 ${
            activeTab === 'details' ? 'block' : 'hidden md:block'
          }`}
        >
          {/* Amount Card */}
          <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--surface-500)]">
                {isBuyer ? 'Total Fiat to Pay' : 'Total Fiat to Receive'}
              </span>
              <span className="font-heading font-extrabold text-lg sm:text-2xl text-[var(--text-main)] flex items-baseline gap-0.5">
                <span className="text-sm sm:text-lg text-emerald-400 font-bold">₹</span>
                <span>{order.fiatAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--card-border)]/60 text-xs">
              <div>
                <span className="text-[10px] text-[var(--surface-500)] block">Crypto Quantity</span>
                <span className="font-bold text-emerald-400 text-sm">
                  {order.cryptoAmount} {order.asset}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[var(--surface-500)] block">Unit Price</span>
                <span className="font-bold text-[var(--text-main)] text-sm">
                  ₹{order.priceInr.toFixed(2)} / {order.asset}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Details Box */}
          <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-4">
            <div className="text-xs">
              <span className="font-heading font-extrabold text-[var(--text-main)] text-sm block">
                {isBuyer ? 'Seller Payment Details' : 'Your Receiving Payment Details'}
              </span>
              <span className="text-[11px] text-[var(--surface-500)]">
                {isBuyer
                  ? 'Transfer fiat to the seller using UPI or Bank IMPS below'
                  : 'The buyer is transferring fiat into your designated account'}
              </span>
            </div>

            {/* Payment Rail Switcher: UPI vs IMPS */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)] text-xs font-bold">
              <button
                type="button"
                onClick={() => setPaymentRail('UPI')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  paymentRail === 'UPI'
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20 font-extrabold'
                    : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentRail('IMPS')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  paymentRail === 'IMPS'
                    ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20 font-extrabold'
                    : 'text-[var(--surface-500)] hover:text-[var(--text-main)]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Bank/IMPS</span>
              </button>
            </div>

            {/* UPI RAIL PANEL */}
            {paymentRail === 'UPI' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[var(--surface-100)] border border-emerald-500/30 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 py-0.5">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] text-[var(--surface-500)] block font-bold uppercase tracking-wider">
                        UPI ID / VPA
                      </span>
                      <span className="font-mono font-extrabold text-xs sm:text-sm text-emerald-400 break-all select-all">
                        {displayUpiId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(displayUpiId, 'upi')}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer active:scale-95"
                      title="Copy UPI ID"
                    >
                      {copiedKey === 'upi' ? (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[var(--card-border)]/60 flex items-center justify-between text-xs">
                    <span className="text-[var(--surface-500)]">Beneficiary Name:</span>
                    <span className="font-bold text-[var(--text-main)]">
                      {displayBankDetails.accountHolder}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--surface-500)]">Accepted:</span>
                    <span className="font-semibold text-[var(--text-main)]">
                      All UPI apps
                    </span>
                  </div>

                  {/* Compact QR Code Trigger Card */}
                  <div className="pt-2 border-t border-[var(--card-border)]/60 flex items-center justify-between">
                    <span className="text-[11px] text-[var(--surface-500)] font-medium">
                      Instant QR Pay:
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 shadow-xs"
                      title="Open UPI QR Code"
                    >
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                      <span>QR Code</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* IMPS / BANK TRANSFER PANEL */}
            {paymentRail === 'IMPS' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[var(--surface-100)] border border-blue-500/30 shadow-xs space-y-2.5 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[var(--card-border)]/50">
                    <span className="text-[var(--surface-500)]">Bank Name:</span>
                    <span className="font-bold text-[var(--text-main)]">
                      {displayBankDetails.bankName || 'HDFC Bank'}
                    </span>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap justify-between items-center gap-1.5 py-1.5 border-b border-[var(--card-border)]/50">
                    <span className="text-[var(--surface-500)] text-xs">Account Holder:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--text-main)] text-xs break-all">
                        {displayBankDetails.accountHolder}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(displayBankDetails.accountHolder, 'holder')}
                        className="text-blue-400 hover:underline text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        {copiedKey === 'holder' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap justify-between items-center gap-1.5 py-1.5 border-b border-[var(--card-border)]/50">
                    <span className="text-[var(--surface-500)] text-xs">Account Number:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-extrabold text-sm text-blue-400 break-all">
                        {displayBankDetails.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(displayBankDetails.accountNumber, 'acc')}
                        className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 text-[11px] font-bold cursor-pointer transition-colors shrink-0"
                      >
                        {copiedKey === 'acc' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap justify-between items-center gap-1.5 py-1.5">
                    <span className="text-[var(--surface-500)] text-xs">IFSC Code:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-extrabold text-sm text-[var(--text-main)] break-all">
                        {displayBankDetails.ifsc}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(displayBankDetails.ifsc, 'ifsc')}
                        className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 text-[11px] font-bold cursor-pointer transition-colors shrink-0"
                      >
                        {copiedKey === 'ifsc' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Safety instructions */}
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-[11px] space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Critical Payment Instructions</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--surface-500)]">
                <li>
                  Transfer exactly{' '}
                  <strong className="text-[var(--text-main)]">
                    ₹{order.fiatAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>{' '}
                  from your own KYC bank account.
                </li>
                <li>
                  <strong className="text-amber-400">STRICT RULE:</strong> Do{' '}
                  <strong className="underline">NOT</strong> mention &quot;crypto&quot;,
                  &quot;USDT&quot;, &quot;P2P&quot;, or &quot;RAMP-FLOW&quot; in UPI remarks or bank
                  narrative. Leave remarks blank or write only order #{order.id}.
                </li>
              </ul>
            </div>
          </div>

          {/* Action Bar based on State (Sticky on mobile with safe clearance & backdrop) */}
          <div className="pt-3 space-y-2 sticky bottom-0 z-20 -mx-3.5 sm:mx-0 p-3.5 pb-4 sm:p-0 bg-[var(--surface-100)]/98 backdrop-blur-xl sm:bg-transparent border-t border-[var(--card-border)] sm:border-0 shadow-2xl sm:shadow-none">
            {order.status === 'PAYMENT_PENDING' && (
              <>
                {isBuyer ? (
                  <>
                    <button
                      type="button"
                      onClick={handleMarkPaymentTransferred}
                      className="w-full min-h-[48px] py-3 px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-98 text-white font-heading font-extrabold text-xs sm:text-sm shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all text-center leading-snug"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Transferred, Notify Seller (I Have Paid)</span>
                    </button>
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setCancelModalOpen(true)}
                        className="text-xs text-[var(--surface-500)] hover:text-rose-400 font-bold transition-colors cursor-pointer"
                      >
                        Cancel Order
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisputeModalOpen(true)}
                        className="text-xs text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                        <span>Need Help / Dispute</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs text-center space-y-1">
                      <span className="font-extrabold block">Awaiting Buyer Payment</span>
                      <p className="text-[11px] text-[var(--surface-500)]">
                        Buyer {order.counterparty} is transferring ₹{order.fiatAmount.toLocaleString()} via{' '}
                        {order.paymentMethod || 'UPI'}. Do NOT release crypto until funds are credited in your bank account.
                      </p>
                    </div>
                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setDisputeModalOpen(true)}
                        className="text-xs text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Headphones className="w-3.5 h-3.5 shrink-0" />
                        <span>Need Help / Dispute</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {order.status === 'ESCROW_LOCKED' && (
              <div className="space-y-3">
                {isBuyer ? (
                  <>
                    <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/25 text-teal-400 text-xs text-center space-y-1.5">
                      <div className="flex items-center justify-center gap-1.5 font-extrabold text-sm">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Payment Marked as Paid</span>
                      </div>
                      <p className="text-[11px] text-[var(--surface-500)] leading-relaxed">
                        You have notified seller {order.counterparty}. The seller is verifying the bank credit and will release your{' '}
                        {order.cryptoAmount} {order.asset} shortly.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDisputeModalOpen(true)}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/10 text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="hidden sm:inline">Seller Not Releasing? </span>
                      <span>Raise Dispute / Appeal</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs text-center space-y-1">
                      <span className="font-extrabold block">
                        Buyer Marked ₹{order.fiatAmount.toLocaleString()} as Paid
                      </span>
                      <p className="text-[11px] text-[var(--surface-500)]">
                        Please check your bank app / UPI statement. Confirm that ₹{order.fiatAmount.toLocaleString()}{' '}
                        is credited before releasing crypto.
                      </p>
                    </div>

                    {/* Seller release action button */}
                    <button
                      type="button"
                      onClick={() => setConfirmReleaseOpen(true)}
                      className="w-full min-h-[48px] py-3 px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-98 text-white font-heading font-extrabold text-xs sm:text-sm shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all text-center leading-snug"
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Payment Received, Release Crypto</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDisputeModalOpen(true)}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/10 text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="hidden sm:inline">Payment Not Received? </span>
                      <span>Raise Dispute</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {order.status === 'COMPLETED' && (
              <div className="p-5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                    {order.disputeResolution
                      ? (isBuyer ? 'Dispute Resolved: Trade Completed!' : 'Dispute Resolved: Crypto Released!')
                      : (isBuyer ? 'Trade Completed Successfully!' : 'Crypto Released Successfully!')}
                  </h4>
                  <p className="text-xs text-[var(--surface-500)] mt-0.5">
                    {isBuyer
                      ? `${order.cryptoAmount} ${order.asset} is now confirmed in your custodial portfolio.`
                      : `${order.cryptoAmount} ${order.asset} has been released to ${order.counterparty}.`}
                  </p>
                </div>

                {order.disputeResolution && (
                  <div className="text-left p-3 rounded-xl bg-[var(--surface-100)] border border-emerald-500/25 space-y-1.5 text-xs">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[var(--surface-500)]">Ruling Decision:</span>
                      <span className="font-bold text-emerald-400">Release to Buyer</span>
                    </div>
                    {order.disputeResolution.verifiedUtr && (
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-[var(--surface-500)]">Audited UTR:</span>
                        <span className="font-mono text-emerald-400 font-bold select-all">
                          {order.disputeResolution.verifiedUtr}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-[var(--surface-500)] pt-1 border-t border-[var(--card-border)]/50">
                      {order.disputeResolution.reason}
                    </div>
                  </div>
                )}

                {onNavigateToWallet && (
                  <button
                    type="button"
                    onClick={onNavigateToWallet}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer shadow-md shadow-emerald-500/25 transition-all"
                  >
                    View in Wallet →
                  </button>
                )}
              </div>
            )}

            {order.status === 'REFUNDED' && (
              <div className="p-5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center">
                  <Ban className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                    Dispute Closed: Trade Refunded
                  </h4>
                  <p className="text-xs text-[var(--surface-500)] mt-0.5">
                    Contested funds have been returned to the seller.
                  </p>
                </div>
                {order.disputeResolution && (
                  <div className="text-left p-3 rounded-xl bg-[var(--surface-100)] border border-rose-500/25 space-y-1 text-xs">
                    <span className="text-[11px] text-[var(--surface-500)] block">Ruling:</span>
                    <p className="text-[11px] text-rose-400 font-medium">
                      {order.disputeResolution.reason}
                    </p>
                  </div>
                )}
              </div>
            )}

            {order.status === 'DISPUTED' && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-xs text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>Dispute #{order.dispute?.id || (order.id === 'ORD-3600' ? 'DISP-2024-001' : `DISP-${order.id}`)} Under Review</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                    AWAITING ADMIN DECISION
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)] space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[var(--surface-500)]">Contested Amount:</span>
                    <span className="font-bold text-[var(--text-main)]">
                      {order.cryptoAmount} {order.asset} (₹{order.fiatAmount.toLocaleString()})
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[var(--surface-500)]">Bank UTR on File:</span>
                    <span className="font-mono text-emerald-400 font-bold select-all">
                      428901847192
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--surface-500)] leading-relaxed">
                  Super Admin is verifying bank UTR and account statements in the arbitration court. Once a ruling is made, this Trade Room will update instantly and execute the custodial transfer.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: IN-APP LIVE CHAT & SUPPORT WINDOW */}
        <div
          className={`md:col-span-5 flex flex-col bg-[var(--surface-200)]/30 ${
            activeTab === 'chat' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Dual-Tab Chat Selector Header */}
          <div className="border-b border-[var(--card-border)] bg-[var(--surface-100)] flex items-center justify-between p-2 gap-1.5">
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => setChatTab('counterparty')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  chatTab === 'counterparty'
                    ? 'bg-[var(--surface-200)] text-[var(--text-main)] shadow-xs border border-[var(--card-border)]'
                    : 'text-[var(--surface-500)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)]/40'
                }`}
              >
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="truncate">{order.counterparty || 'Counterparty'}</span>
              </button>

              <button
                type="button"
                onClick={() => setChatTab('support')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer relative ${
                  chatTab === 'support'
                    ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30 shadow-xs'
                    : 'text-[var(--surface-500)] hover:text-sky-400 hover:bg-sky-500/10'
                }`}
              >
                <Headphones className="w-3.5 h-3.5 text-sky-400" />
                <span>Admin & Support</span>
                {order.status === 'DISPUTED' && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping absolute top-1.5 right-1.5" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDisputeModalOpen(true)}
              className="shrink-0 px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Raise dispute appeal"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Appeal</span>
            </button>
          </div>

          {/* Official Support Desk Notice Sub-header when in Support Tab */}
          {chatTab === 'support' && (
            <div className="px-4 py-2 bg-gradient-to-r from-sky-500/10 via-blue-500/10 to-indigo-500/10 border-b border-sky-500/20 flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                <span className="font-extrabold text-sky-400">Official Compliance & Mediation Desk</span>
              </div>
              <div className="flex items-center gap-1.5 text-[9.5px]">
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-bold flex items-center gap-1">
                  <Crown className="w-2.5 h-2.5" /> SUPER ADMIN
                </span>
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-bold flex items-center gap-1">
                  <Headphones className="w-2.5 h-2.5" /> SUPPORT
                </span>
              </div>
            </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[350px] max-h-[460px]">
            {messages
              .filter((m) => {
                if (chatTab === 'counterparty') {
                  return m.channel !== 'support';
                }
                return (
                  m.channel === 'support' ||
                  m.sender === 'support' ||
                  m.sender === 'support_admin' ||
                  m.sender === 'super_admin' ||
                  m.sender === 'system'
                );
              })
              .map((m) => {
                if (m.sender === 'system') {
                  return (
                    <div key={m.id} className="text-center my-2 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-200)] border border-[var(--card-border)] text-[10px] text-[var(--surface-500)] font-semibold max-w-sm">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-slate-500/20 text-slate-300 border border-slate-500/40">
                          <Bot className="w-2.5 h-2.5" /> PROTOCOL BOT
                        </span>
                        <span>{m.text}</span>
                      </div>
                      {m.evidenceList && m.evidenceList.length > 0 && (
                        <div className="flex justify-center gap-2 pt-1 flex-wrap">
                          {m.evidenceList.map((ev, i) => (
                            <a
                              key={i}
                              href={ev.dataUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-200)] border border-[var(--card-border)] hover:border-emerald-500/50 text-[10px] text-emerald-400 font-mono transition-colors shadow-xs"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span className="truncate max-w-[120px]">{ev.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                if (m.sender === 'super_admin') {
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1.5 my-2 shadow-xs"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            <Crown className="w-2.5 h-2.5 text-rose-400" /> SUPER ADMIN
                          </span>
                          <span className="font-extrabold text-rose-400">{m.senderName}</span>
                        </div>
                        <span className="text-[var(--surface-500)] font-mono">{m.timestamp}</span>
                      </div>
                      <p className="text-xs text-[var(--text-main)] leading-relaxed">{m.text}</p>
                    </div>
                  );
                }

                if (m.sender === 'support' || m.sender === 'support_admin') {
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-1.5 my-2 shadow-xs"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-sky-500/20 text-sky-300 border border-sky-500/40">
                            <Headphones className="w-2.5 h-2.5 text-sky-400" /> SUPPORT ADMIN
                          </span>
                          <span className="font-extrabold text-sky-400">{m.senderName}</span>
                        </div>
                        <span className="text-[var(--surface-500)] font-mono">{m.timestamp}</span>
                      </div>
                      <p className="text-xs text-[var(--text-main)] leading-relaxed">{m.text}</p>
                    </div>
                  );
                }

                const isMe = m.sender === 'buyer';

                return (
                  <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] p-3 rounded-2xl text-xs space-y-1 ${
                        isMe
                          ? 'bg-emerald-500 text-white rounded-br-none shadow-md'
                          : 'bg-[var(--surface-100)] border border-[var(--card-border)] text-[var(--text-main)] rounded-bl-none shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] opacity-90">
                        <div className="flex items-center gap-1.5">
                          {m.sender === 'seller' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              <Zap className="w-2.5 h-2.5" /> SELLER
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-emerald-600/40 text-emerald-100 border border-emerald-400/30">
                              <ShieldCheck className="w-2.5 h-2.5" /> BUYER
                            </span>
                          )}
                          <span className="font-bold">{m.senderName}</span>
                        </div>
                        <span className="font-mono text-[9px] opacity-75">{m.timestamp}</span>
                      </div>
                      <p className="leading-relaxed">{m.text}</p>

                      {m.isProofAttachment && (
                        <div className="mt-1.5 space-y-1">
                          <div className="p-2 rounded-xl bg-black/20 flex items-center gap-2 text-[11px] font-mono">
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>{m.attachmentName}</span>
                          </div>
                          {m.evidenceList && m.evidenceList.length > 0 && (
                            <div className="flex gap-2 pt-1 flex-wrap">
                              {m.evidenceList.map((ev, i) => (
                                <a
                                  key={i}
                                  href={ev.dataUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block w-14 h-14 rounded-lg overflow-hidden border border-white/20 bg-black/40 hover:opacity-90 transition-opacity"
                                >
                                  {ev.dataUrl.startsWith('data:image/') ? (
                                    <img
                                      src={ev.dataUrl}
                                      alt={ev.name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center p-1 text-[8px] font-mono text-center">
                                      <FileText className="w-4 h-4 mb-0.5" />
                                      <span className="truncate w-full">{ev.name}</span>
                                    </div>
                                  )}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick Reply Chips (Context-Aware based on Chat Tab) */}
          <div className="px-3 py-1.5 border-t border-[var(--card-border)] bg-[var(--surface-100)] flex items-center gap-1.5 overflow-x-auto text-[10px]">
            {(chatTab === 'support'
              ? [
                  'Payment transferred, seller unreleased',
                  'Uploading verified bank UTR receipt',
                  'Please investigate with ICICI node',
                  'Awaiting compliance mediation',
                ]
              : [
                  "I've made the payment via UPI",
                  'Please check and release',
                  'Checking bank app now',
                  'Please share UTR reference',
                ]
            ).map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => {
                  setInputMessage(quick);
                }}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-200)] hover:bg-[var(--surface-300)] text-[var(--surface-600)] hover:text-[var(--text-main)] font-semibold shrink-0 transition-colors cursor-pointer"
              >
                {quick}
              </button>
            ))}
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-[var(--card-border)] bg-[var(--surface-100)] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleAttachProof}
              title="Upload payment slip / UTR proof"
              className="p-2 rounded-xl text-[var(--surface-500)] hover:text-emerald-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              placeholder={
                chatTab === 'support'
                  ? 'Message Super Admin & Support Admin...'
                  : `Message ${order.counterparty}...`
              }
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] placeholder:text-[var(--surface-500)] focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim()}
              className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white shadow-md transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Seller Confirm Release Modal */}
      {confirmReleaseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                Confirm Release of {order.cryptoAmount} {order.asset}
              </h4>
              <p className="text-xs text-[var(--surface-500)]">
                Cryptocurrency release is irreversible. Ensure you have personally logged into your
                bank account and confirmed credit of ₹{order.fiatAmount.toLocaleString()}.
              </p>
            </div>

            <label className="p-3 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={hasVerifiedBank}
                onChange={(e) => setHasVerifiedBank(e.target.checked)}
                className="rounded accent-emerald-500 mt-0.5 cursor-pointer"
              />
              <span className="font-semibold text-[var(--text-main)] text-[11px]">
                I have logged into my bank app and verified receipt of ₹
                {order.fiatAmount.toLocaleString()} from this buyer.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmReleaseOpen(false)}
                className="py-2.5 rounded-xl bg-[var(--surface-200)] text-[var(--text-main)] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!hasVerifiedBank}
                onClick={handleConfirmReleaseCrypto}
                className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs shadow-md cursor-pointer transition-all"
              >
                Release Crypto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute / Appeal Modal */}
      {disputeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Raise P2P Dispute / Appeal
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setDisputeModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[var(--surface-500)]">
              Submitting an appeal immediately flags the trade under dispute and brings RAMP-FLOW
              24/7 customer support into the live chat.
            </p>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--surface-500)]">
                Reason for Dispute
              </label>
              <select
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-medium focus:outline-none focus:border-rose-500"
              >
                <option value="Payment transferred but counterparty has not released">
                  Payment transferred but seller hasn't released
                </option>
                <option value="Paid amount differs from order amount">
                  Paid amount differs from order amount
                </option>
                <option value="Third-party payment detected">Third-party payment detected</option>
                <option value="Seller uncooperative / unresponsive">
                  Seller uncooperative / unresponsive
                </option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--surface-500)]">
                Bank UTR / Transaction Reference (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. 419283921029"
                value={disputeUtr}
                onChange={(e) => setDisputeUtr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-rose-500"
              />
            </div>

            {/* Multi-File Evidence Gallery (Max 3 attachments) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-[var(--surface-500)] flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-rose-400" />
                  Payment Proof / Evidence (Optional, max 3)
                </label>
                <span className="text-[10px] font-mono text-[var(--surface-500)]">
                  {evidenceFiles.length}/3 attached
                </span>
              </div>

              {/* Grid of attached files + Add slot */}
              <div className="grid grid-cols-3 gap-2">
                {evidenceFiles.map((file) => (
                  <div
                    key={file.id}
                    className="group relative rounded-xl border border-[var(--card-border)] bg-[var(--surface-200)] p-1 flex flex-col items-center justify-center text-center overflow-hidden aspect-[4/3]"
                  >
                    {file.type.startsWith('image/') ? (
                      <img
                        src={file.dataUrl}
                        alt={file.name}
                        className="w-full h-full object-cover rounded-lg"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-1 text-[var(--surface-500)]">
                        <FileText className="w-5 h-5 text-rose-400 mb-0.5" />
                        <span className="text-[8px] font-mono font-bold uppercase truncate max-w-[70px]">
                          PDF
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-black/80 px-1 py-0.5 text-[8px] text-white truncate font-mono">
                      {file.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveEvidence(file.id)}
                      className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-xs opacity-90 hover:opacity-100 shadow transition-opacity cursor-pointer z-10"
                      title="Remove attachment"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}

                {evidenceFiles.length < 3 && (
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleEvidenceDrop}
                    className="rounded-xl border border-dashed border-[var(--surface-300)] hover:border-rose-500/60 bg-[var(--surface-200)] hover:bg-rose-500/5 p-2 flex flex-col items-center justify-center text-center cursor-pointer transition-all aspect-[4/3] group"
                  >
                    <input
                      ref={evidenceInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      multiple
                      onChange={handleEvidenceSelect}
                      className="hidden"
                    />
                    <UploadCloud className="w-5 h-5 text-[var(--surface-500)] group-hover:text-rose-400 transition-colors mb-0.5" />
                    <span className="text-[10px] font-semibold text-[var(--surface-600)] group-hover:text-rose-400">
                      Add Proof
                    </span>
                    <span className="text-[7.5px] text-[var(--surface-400)]">JPG, PNG, PDF</span>
                  </label>
                )}
              </div>
              <p className="text-[9.5px] text-[var(--surface-400)] leading-tight">
                Uploaded to secure <span className="font-mono text-emerald-400">dispute-evidence</span> bucket. Admin mediators will cross-verify with bank UTR.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDisputeModalOpen(false)}
                className="py-2.5 rounded-xl bg-[var(--surface-200)] text-[var(--text-main)] font-bold text-xs cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleOpenDispute}
                className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-500/25 cursor-pointer transition-all"
              >
                Confirm Appeal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safety Cancellation Confirmation Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Cancel Order?
                </h4>
                <p className="text-[11px] text-[var(--surface-500)]">
                  Order #{order.id}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-400 leading-relaxed space-y-1">
              <span className="font-extrabold block">Caution Before Cancelling:</span>
              <p className="text-[11px]">
                If you have already paid or transferred INR to the seller, <strong>DO NOT CANCEL</strong>. Once cancelled, this trade cannot be resumed and custodial release is cancelled.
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
                  const updated = { ...order, status: 'CANCELLED' };
                  saveUpdatedOrder(updated);
                  addChatMessage({
                    sender: 'system',
                    senderName: 'RAMP-FLOW Protocol',
                    text: `Order cancelled by buyer. Reason: ${cancelReason}`,
                  });
                  setCancelModalOpen(false);
                }}
                className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-600 active:scale-98 text-white font-heading font-extrabold text-xs shadow-lg shadow-rose-500/25 transition-all cursor-pointer"
              >
                Yes, Confirm Cancel
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[var(--surface-200)] hover:bg-[var(--surface-300)] text-[var(--text-main)] font-bold text-xs transition-colors cursor-pointer"
              >
                Keep Order
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Centered QR Code Dialog Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xs rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-5 shadow-2xl space-y-3.5 text-center">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-2.5">
              <span className="font-heading font-extrabold text-xs text-[var(--text-main)] flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-400" />
                <span>Scan to Pay via UPI</span>
              </span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-6 h-6 rounded-full bg-[var(--surface-200)] hover:bg-[var(--surface-300)] text-[var(--surface-600)] hover:text-[var(--text-main)] flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-3 rounded-2xl bg-white shadow-inner flex items-center justify-center">
              <svg className="w-40 h-40" viewBox="0 0 100 100" fill="none">
                <rect width="100" height="100" fill="white" />
                <path
                  fill="#0f172a"
                  d="M10 10h30v30h-30zM15 15h20v20h-20zM60 10h30v30h-30zM65 15h20v20h-20zM10 60h30v30h-30zM15 65h20v20h-20zM22 22h6v6h-6zM72 22h6v6h-6zM22 72h6v6h-6zM48 10h4v10h-4zM48 25h4v15h-4zM48 45h4v10h-4zM48 60h4v15h-4zM48 80h4v10h-4zM10 48h10v4h-10zM25 48h15v4h-15zM45 48h10v4h-10zM60 48h15v4h-15zM80 48h10v4h-10zM60 60h10v10h-10zM75 60h15v10h-15zM60 75h15v15h-15zM80 80h10v10h-10z"
                />
              </svg>
            </div>
            <div>
              <p className="text-xs font-mono font-bold text-emerald-400 select-all">{displayUpiId}</p>
              <p className="text-[11px] text-[var(--surface-500)] mt-0.5">
                Scan with any UPI app to pay ₹{order.fiatAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(displayUpiId, 'upi-modal')}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedKey === 'upi-modal' ? 'Copied UPI ID' : 'Copy UPI ID'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
