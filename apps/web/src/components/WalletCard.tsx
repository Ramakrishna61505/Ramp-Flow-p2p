'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  Copy,
  Check,
  QrCode,
  Zap,
  CheckCircle2,
  AlertCircle,
  Send,
  Store,
  Trash2,
  Smartphone,
  Building2,
} from 'lucide-react';
import { CRYPTO_TOKENS, FIAT_CURRENCIES } from '@/lib/data';
import { useAuth } from '@/lib/useAuth';
import { Header } from './Header';
import { P2PAdItem } from './MarketplaceCard';
import { PostAdModal } from './PostAdModal';

export interface WalletTransaction {
  id: string;
  type: 'send' | 'receive' | 'p2p_settle' | 'escrow_settle';
  asset: 'USDT' | 'USDC';
  network: string;
  amount: number;
  recipientAddress?: string;
  txHash: string;
  timestamp: string;
  status: 'CONFIRMED' | 'PROCESSING';
}

const DEFAULT_BALANCES: Record<string, number> = {
  USDT: 1850.0,
  USDC: 600.0,
};

const DEFAULT_TXS: WalletTransaction[] = [
  {
    id: 'tx-1',
    type: 'receive',
    asset: 'USDT',
    network: 'Polygon',
    amount: 500,
    txHash: '0x892a7e4b2d1c5a9e3b7c8f1d2e3a4b5c6d7e8f90',
    timestamp: '10 mins ago',
    status: 'CONFIRMED',
  },
  {
    id: 'tx-2',
    type: 'send',
    asset: 'USDC',
    network: 'Polygon',
    amount: 150,
    recipientAddress: '0x71C...a49B (MetaMask)',
    txHash: '0x3a4b5c6d7e8f90892a7e4b2d1c5a9e3b7c8f1d2e',
    timestamp: '2 hours ago',
    status: 'CONFIRMED',
  },
  {
    id: 'tx-3',
    type: 'p2p_settle',
    asset: 'USDT',
    network: 'TRC20',
    amount: 1200,
    txHash: 'TX9876543210abcdef0123456789abcdef01234567',
    timestamp: 'Yesterday',
    status: 'CONFIRMED',
  },
];

interface WalletCardProps {
  showMenuIcon?: boolean;
  showHeader?: boolean;
  onTradeClick?: () => void;
  onNavigateToMarketplace?: () => void;
}

export function WalletCard({
  showMenuIcon = true,
  showHeader = true,
  onTradeClick,
  onNavigateToMarketplace,
}: WalletCardProps) {
  const [isDark, setIsDark] = useState(true);
  const { user } = useAuth();

  // Balances in LocalStorage
  const [balances, setBalances] = useState<Record<string, number>>(DEFAULT_BALANCES);
  const [transactions, setTransactions] = useState<WalletTransaction[]>(DEFAULT_TXS);
  const [myAds, setMyAds] = useState<P2PAdItem[]>([]);

  // Modals
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [postAdModalOpen, setPostAdModalOpen] = useState(false);

  // Send state
  const [sendAsset, setSendAsset] = useState<'USDT' | 'USDC'>('USDT');
  const [sendNetwork, setSendNetwork] = useState<string>('Polygon');
  const [sendAddress, setSendAddress] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [sendStep, setSendStep] = useState<'input' | 'confirm' | 'broadcasting' | 'success'>(
    'input',
  );
  const [txHashResult, setTxHashResult] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);

  // Receive state
  const [receiveAsset, setReceiveAsset] = useState<'USDT' | 'USDC'>('USDT');
  const [receiveNetwork, setReceiveNetwork] = useState<string>('Polygon');
  const [copied, setCopied] = useState(false);

  // Post Ad State
  const [adSide, setAdSide] = useState<'sell' | 'buy'>('sell');

  // Load balances and ads from storage and listen to live updates
  useEffect(() => {
    const loadState = () => {
      try {
        const storedBal = localStorage.getItem('crow_wallet_balances');
        if (storedBal) setBalances(JSON.parse(storedBal));
        const storedTxs = localStorage.getItem('crow_wallet_txs');
        if (storedTxs) setTransactions(JSON.parse(storedTxs));
        const storedAds = localStorage.getItem('crow_p2p_ads');
        if (storedAds) {
          const parsed = JSON.parse(storedAds);
          if (Array.isArray(parsed)) setMyAds(parsed);
        }
      } catch {}
    };

    loadState();
    window.addEventListener('crow_ads_updated', loadState);
    window.addEventListener('crow_balances_updated', loadState);
    return () => {
      window.removeEventListener('crow_ads_updated', loadState);
      window.removeEventListener('crow_balances_updated', loadState);
    };
  }, []);

  const saveBalances = (newBal: Record<string, number>) => {
    setBalances(newBal);
    try {
      localStorage.setItem('crow_wallet_balances', JSON.stringify(newBal));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('crow_balances_updated'));
      }
    } catch {}
  };

  const saveTxs = (newTxs: WalletTransaction[]) => {
    setTransactions(newTxs);
    try {
      localStorage.setItem('crow_wallet_txs', JSON.stringify(newTxs));
    } catch {}
  };

  const saveAds = (newAds: P2PAdItem[]) => {
    setMyAds(newAds);
    try {
      localStorage.setItem('crow_p2p_ads', JSON.stringify(newAds));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('crow_ads_updated', { detail: newAds }));
      }
    } catch {}
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextDark);
    }
  };

  // Portfolio calculation
  const inrRate = FIAT_CURRENCIES[0].usdRate; // 86.8
  const totalUsd = useMemo(() => {
    return (balances.USDT || 0) + (balances.USDC || 0);
  }, [balances]);
  const totalInr = totalUsd * inrRate;

  // Selected crypto token configs
  const usdtConfig = CRYPTO_TOKENS.find((c) => c.code === 'USDT');
  const usdcConfig = CRYPTO_TOKENS.find((c) => c.code === 'USDC');

  // Send network choices
  const availableSendNetworks = useMemo(() => {
    if (sendAsset === 'USDC') {
      return [{ id: 'Polygon', name: 'Polygon PoS', fee: 0.15 }];
    }
    return [
      { id: 'Polygon', name: 'Polygon PoS', fee: 0.15 },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: 0.35 },
      { id: 'TRC20', name: 'TRON (TRC20)', fee: 1.2 },
    ];
  }, [sendAsset]);

  useEffect(() => {
    if (sendAsset === 'USDC' && sendNetwork !== 'Polygon') {
      setSendNetwork('Polygon');
    }
  }, [sendAsset, sendNetwork]);

  // Receive network choices
  const availableReceiveNetworks = useMemo(() => {
    if (receiveAsset === 'USDC') {
      return [
        {
          id: 'Polygon',
          name: 'Polygon PoS',
          address: '0x71C9D5276D38933215D397C11a3B7Ef9A6bAa49B',
        },
      ];
    }
    return [
      { id: 'Polygon', name: 'Polygon PoS', address: '0x71C9D5276D38933215D397C11a3B7Ef9A6bAa49B' },
      {
        id: 'BEP20',
        name: 'BNB Chain (BEP20)',
        address: '0x71C9D5276D38933215D397C11a3B7Ef9A6bAa49B',
      },
      { id: 'TRC20', name: 'TRON (TRC20)', address: 'TYsN5qRk9M1d7A3vF8eB2cK4hL6mP0wXz1' },
    ];
  }, [receiveAsset]);

  useEffect(() => {
    if (receiveAsset === 'USDC' && receiveNetwork !== 'Polygon') {
      setReceiveNetwork('Polygon');
    }
  }, [receiveAsset, receiveNetwork]);

  const currentReceiveAddress = useMemo(() => {
    const net = availableReceiveNetworks.find((n) => n.id === receiveNetwork);
    return net ? net.address : '0x71C9D5276D38933215D397C11a3B7Ef9A6bAa49B';
  }, [availableReceiveNetworks, receiveNetwork]);

  // Execute Send to Web3 Wallet
  const handleExecuteSend = () => {
    const amountNum = parseFloat(sendAmount);
    const fee =
      sendAsset === 'USDC'
        ? 0.15
        : sendNetwork === 'TRC20'
          ? 1.2
          : sendNetwork === 'BEP20'
            ? 0.35
            : 0.15;
    const currentBal = balances[sendAsset] || 0;

    if (isNaN(amountNum) || amountNum <= 0) {
      setSendError('Please enter a valid amount.');
      return;
    }
    if (amountNum + fee > currentBal) {
      setSendError(
        `Insufficient balance. You need ${(amountNum + fee).toFixed(2)} ${sendAsset} (including network fee).`,
      );
      return;
    }
    if (!sendAddress.trim()) {
      setSendError('Please provide an external Web3 destination wallet address.');
      return;
    }

    setSendError(null);
    setSendStep('broadcasting');

    setTimeout(() => {
      const generatedHash =
        sendNetwork === 'TRC20'
          ? 'TX' +
            Math.random().toString(36).substring(2, 12) +
            Math.random().toString(36).substring(2, 12)
          : '0x' +
            Math.random().toString(16).substring(2, 14) +
            Math.random().toString(16).substring(2, 14);

      setTxHashResult(generatedHash);

      const newBal = {
        ...balances,
        [sendAsset]: Math.max(0, currentBal - (amountNum + fee)),
      };
      saveBalances(newBal);

      const newTx: WalletTransaction = {
        id: 'tx-' + Date.now(),
        type: 'send',
        asset: sendAsset,
        network: sendNetwork,
        amount: amountNum,
        recipientAddress: sendAddress,
        txHash: generatedHash,
        timestamp: 'Just now',
        status: 'CONFIRMED',
      };
      saveTxs([newTx, ...transactions]);

      setSendStep('success');
    }, 1800);
  };

  const handleDeleteAd = (adId: string) => {
    const updated = myAds.filter((a) => a.id !== adId);
    saveAds(updated);
  };

  const handleCopy = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      data-testid="wallet-card-container"
      className="w-full max-w-md mx-auto bg-[var(--surface-100)] rounded-2xl sm:rounded-3xl border border-[var(--card-border)] shadow-xl relative z-10 flex flex-col overflow-hidden transition-all duration-300"
    >
      {showHeader && (
        <Header isDark={isDark} onToggleTheme={toggleTheme} showMenuIcon={showMenuIcon} />
      )}

      <div className="p-3.5 sm:p-7 space-y-5 flex-1 overflow-y-auto">
        {/* Total Portfolio Value Banner */}
        <div className="relative p-5 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-[var(--surface-200)] to-[var(--surface-100)] border border-emerald-500/25 shadow-lg overflow-hidden space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--surface-500)] flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span>Wallet Balance</span>
            </span>
          </div>

          <div>
            <div className="font-heading font-extrabold text-3xl sm:text-4xl text-[var(--text-main)] tracking-tight">
              $
              {totalUsd.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              <span className="text-sm font-semibold text-[var(--surface-500)] ml-2">USD</span>
            </div>
            <div className="text-xs text-emerald-400 font-bold mt-1">
              ≈ ₹
              {totalInr.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              INR
            </div>
          </div>

          {/* Quick Action Buttons: Receive, Send, Post Ad */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setReceiveModalOpen(true);
              }}
              className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-98 text-white font-heading font-extrabold text-[11px] shadow-md shadow-emerald-500/25 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Receive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSendStep('input');
                setSendError(null);
                setSendAmount('');
                setSendAddress('');
                setSendModalOpen(true);
              }}
              className="py-2.5 px-2 rounded-xl bg-[var(--surface-300)] hover:bg-[var(--surface-400)] active:scale-98 border border-[var(--card-border)] text-[var(--text-main)] font-heading font-extrabold text-[11px] shadow-md flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-emerald-400" />
              <span>Send Web3</span>
            </button>

            <button
              type="button"
              onClick={() => setPostAdModalOpen(true)}
              className="py-2.5 px-2 rounded-xl bg-teal-500 hover:bg-teal-600 active:scale-98 text-white font-heading font-extrabold text-[11px] shadow-md shadow-teal-500/25 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>+ Post Ad</span>
            </button>
          </div>
        </div>

        {/* Supported Asset Breakdown */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-heading font-extrabold text-[var(--text-main)] uppercase tracking-wider text-[11px]">
              Available Token Balances
            </span>
            <span className="text-[11px] text-[var(--surface-500)]">Real-Time Custody</span>
          </div>

          {/* USDT Card */}
          <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] hover:border-emerald-500/30 transition-all space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={usdtConfig?.logo}
                  alt="USDT"
                  className="w-9 h-9 rounded-full object-cover shadow-sm"
                />
                <div>
                  <div className="font-heading font-extrabold text-base text-[var(--text-main)]">
                    Tether USD
                  </div>
                  <div className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">
                    TRC20 · BEP20 · Polygon
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="font-heading font-extrabold text-lg text-[var(--text-main)]">
                  {(balances.USDT || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  <span className="text-xs text-emerald-500 ml-1">USDT</span>
                </div>
                <div className="text-[11px] text-[var(--surface-500)]">
                  ≈ ₹
                  {((balances.USDT || 0) * inrRate).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--card-border)]/60 text-xs">
              <span className="text-[11px] text-[var(--surface-500)]">3 Active Chains</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReceiveAsset('USDT');
                    setReceiveModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--surface-100)] hover:bg-[var(--surface-300)] text-[var(--text-main)] font-bold text-[11px] transition-colors cursor-pointer"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendAsset('USDT');
                    setSendStep('input');
                    setSendModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold text-[11px] transition-colors cursor-pointer"
                >
                  Send
                </button>
              </div>
            </div>
          </div>

          {/* USDC Card */}
          <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] hover:border-blue-500/30 transition-all space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={usdcConfig?.logo}
                  alt="USDC"
                  className="w-9 h-9 rounded-full object-cover shadow-sm"
                />
                <div>
                  <div className="font-heading font-extrabold text-base text-[var(--text-main)]">
                    USD Coin
                  </div>
                  <div className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">
                    Polygon (PoS) Only
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="font-heading font-extrabold text-lg text-[var(--text-main)]">
                  {(balances.USDC || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  <span className="text-xs text-blue-400 ml-1">USDC</span>
                </div>
                <div className="text-[11px] text-[var(--surface-500)]">
                  ≈ ₹
                  {((balances.USDC || 0) * inrRate).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--card-border)]/60 text-xs">
              <span className="text-[11px] text-blue-400 font-semibold">
                Strictly Polygon Network
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReceiveAsset('USDC');
                    setReceiveNetwork('Polygon');
                    setReceiveModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--surface-100)] hover:bg-[var(--surface-300)] text-[var(--text-main)] font-bold text-[11px] transition-colors cursor-pointer"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendAsset('USDC');
                    setSendNetwork('Polygon');
                    setSendStep('input');
                    setSendModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 font-bold text-[11px] transition-colors cursor-pointer"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Wallet Activity */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-heading font-extrabold text-[var(--text-main)] uppercase tracking-wider text-[11px]">
              Recent On-Chain Activity
            </span>
            <span className="text-[10px] text-emerald-400 font-semibold">Verified Broadcast</span>
          </div>

          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3.5 rounded-xl bg-[var(--surface-200)]/70 border border-[var(--card-border)] flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                      tx.type === 'receive' ||
                      tx.type === 'p2p_settle' ||
                      tx.type === 'escrow_settle'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {tx.type === 'receive' ||
                    tx.type === 'p2p_settle' ||
                    tx.type === 'escrow_settle' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                      <span>
                        {tx.type === 'send' ? 'Sent to External Web3' : 'Received into Wallet'}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--surface-300)] text-[var(--surface-500)] uppercase font-semibold">
                        {tx.network}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--surface-500)] mt-0.5">
                      {tx.recipientAddress ? `${tx.recipientAddress.slice(0, 10)}... · ` : ''}
                      {tx.timestamp}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={`font-heading font-extrabold text-sm ${
                      tx.type === 'receive' ||
                      tx.type === 'p2p_settle' ||
                      tx.type === 'escrow_settle'
                        ? 'text-emerald-400'
                        : 'text-[var(--text-main)]'
                    }`}
                  >
                    {tx.type === 'receive' ||
                    tx.type === 'p2p_settle' ||
                    tx.type === 'escrow_settle'
                      ? '+'
                      : '-'}
                    {tx.amount} {tx.asset}
                  </div>
                  <span className="text-[9px] font-bold text-emerald-400 flex items-center justify-end gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Confirmed
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Post P2P Ad Modal */}
      <PostAdModal
        isOpen={postAdModalOpen}
        onClose={() => setPostAdModalOpen(false)}
        initialSide={adSide}
        userBalances={balances}
        onNavigateToMarket={onNavigateToMarketplace}
      />

      {/* Send to Web3 Modal */}
      {sendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            {sendStep === 'input' && (
              <>
                <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
                  <div>
                    <span className="text-xs uppercase font-extrabold text-emerald-400">
                      Self-Custody Transfer
                    </span>
                    <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                      Send to External Web3 Wallet
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSendModalOpen(false)}
                    className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)]"
                  >
                    ✕
                  </button>
                </div>

                {sendError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{sendError}</span>
                  </div>
                )}

                {/* Token Selector */}
                <div className="space-y-1.5 text-xs">
                  <label className="font-semibold text-[var(--surface-500)]">Select Token</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSendAsset('USDT')}
                      className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                        sendAsset === 'USDT'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                          : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                      }`}
                    >
                      <img src={usdtConfig?.logo} alt="USDT" className="w-4 h-4 rounded-full" />
                      <span>USDT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSendAsset('USDC');
                        setSendNetwork('Polygon');
                      }}
                      className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                        sendAsset === 'USDC'
                          ? 'bg-blue-500/15 border-blue-500 text-blue-400'
                          : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                      }`}
                    >
                      <img src={usdcConfig?.logo} alt="USDC" className="w-4 h-4 rounded-full" />
                      <span>USDC</span>
                    </button>
                  </div>
                </div>

                {/* Network Selector */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[var(--surface-500)]">
                      Transfer Network
                    </label>
                    {sendAsset === 'USDC' && (
                      <span className="text-[10px] text-blue-400 font-bold">Polygon Only</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {availableSendNetworks.map((net) => (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => setSendNetwork(net.id)}
                        className={`py-2 px-1 rounded-xl border text-[11px] font-bold transition-all ${
                          sendNetwork === net.id
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                            : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                        }`}
                      >
                        {net.id}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Destination Web3 Wallet Address */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[var(--surface-500)]">
                      Recipient External Web3 Wallet Address
                    </label>
                    <span className="text-[10px] text-emerald-400 font-semibold">
                      MetaMask / Trust / Ledger
                    </span>
                  </div>
                  <input
                    type="text"
                    placeholder={sendNetwork === 'TRC20' ? 'TYsN5qRk9M1d...' : '0x71C9D5276D38...'}
                    value={sendAddress}
                    onChange={(e) => setSendAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono placeholder:text-[var(--surface-500)] focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Amount with MAX */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[var(--surface-500)]">
                      Transfer Amount
                    </label>
                    <span className="text-[11px] text-[var(--surface-500)]">
                      Available: {(balances[sendAsset] || 0).toFixed(2)} {sendAsset}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0.00"
                      value={sendAmount}
                      onChange={(e) => setSendAmount(e.target.value)}
                      className="w-full pl-3.5 pr-14 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-sm font-bold text-[var(--text-main)] focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setSendAmount(String(balances[sendAsset] || 0))}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px] uppercase tracking-wider"
                    >
                      MAX
                    </button>
                  </div>
                </div>

                {/* Network Gas Fee Notice */}
                <div className="p-3 rounded-xl bg-[var(--surface-200)] text-[11px] space-y-1">
                  <div className="flex justify-between text-[var(--surface-500)]">
                    <span>Estimated Network Fee:</span>
                    <span className="font-semibold text-[var(--text-main)]">
                      {sendAsset === 'USDC'
                        ? '0.15 USDC'
                        : sendNetwork === 'TRC20'
                          ? '1.20 USDT'
                          : sendNetwork === 'BEP20'
                            ? '0.35 USDT'
                            : '0.15 USDT'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--surface-500)]">
                    <span>Settlement Speed:</span>
                    <span className="font-semibold text-emerald-400">~15-30 Seconds</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExecuteSend}
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-extrabold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
                >
                  <Send className="w-4 h-4" />
                  <span>Broadcast Transfer to Web3</span>
                </button>
              </>
            )}

            {sendStep === 'broadcasting' && (
              <div className="py-8 text-center space-y-4">
                <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20 animate-ping" />
                  <div className="w-14 h-14 rounded-full border-3 border-emerald-500 border-t-transparent animate-spin flex items-center justify-center">
                    <Zap className="w-6 h-6 text-emerald-400 fill-emerald-400" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h4 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                    Broadcasting to {sendNetwork}
                  </h4>
                  <p className="text-xs text-[var(--surface-500)]">
                    Generating cryptographic signature and submitting to blockchain mempool...
                  </p>
                </div>
                <div className="w-full bg-[var(--surface-200)] h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-2/3 animate-pulse rounded-full" />
                </div>
              </div>
            )}

            {sendStep === 'success' && (
              <div className="py-4 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-heading font-extrabold text-lg text-[var(--text-main)]">
                    Transfer Successfully Broadcast!
                  </h4>
                  <p className="text-xs text-[var(--surface-500)]">
                    {sendAmount} {sendAsset} sent to your external Web3 wallet on {sendNetwork}.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--surface-200)] text-left text-xs space-y-1.5 font-mono">
                  <div className="text-[10px] text-[var(--surface-500)] uppercase font-sans font-semibold">
                    Transaction Hash:
                  </div>
                  <div className="text-emerald-400 break-all select-all text-[11px]">
                    {txHashResult}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSendModalOpen(false)}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Receive Modal */}
      {receiveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-400">
                  Custodial Deposit
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Receive {receiveAsset}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiveModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)]"
              >
                ✕
              </button>
            </div>

            {/* Asset toggle */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setReceiveAsset('USDT')}
                className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                  receiveAsset === 'USDT'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                    : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                }`}
              >
                <img src={usdtConfig?.logo} alt="USDT" className="w-4 h-4 rounded-full" />
                <span>USDT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReceiveAsset('USDC');
                  setReceiveNetwork('Polygon');
                }}
                className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all ${
                  receiveAsset === 'USDC'
                    ? 'bg-blue-500/15 border-blue-500 text-blue-400'
                    : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                }`}
              >
                <img src={usdcConfig?.logo} alt="USDC" className="w-4 h-4 rounded-full" />
                <span>USDC</span>
              </button>
            </div>

            {/* Network selector */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-[var(--surface-500)]">Deposit Network</label>
                {receiveAsset === 'USDC' && (
                  <span className="text-[10px] text-blue-400 font-bold">Polygon Only</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {availableReceiveNetworks.map((net) => (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => setReceiveNetwork(net.id)}
                    className={`py-2 px-1 rounded-xl border text-[11px] font-bold transition-all ${
                      receiveNetwork === net.id
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                        : 'bg-[var(--surface-200)] border-[var(--card-border)] text-[var(--surface-500)]'
                    }`}
                  >
                    {net.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual QR Code Display */}
            <div className="p-4 rounded-2xl bg-white flex flex-col items-center justify-center shadow-inner">
              <div className="w-40 h-40 bg-slate-900 rounded-xl p-2.5 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-3 border-2 border-dashed border-emerald-400/40 rounded-lg flex items-center justify-center">
                  <QrCode className="w-24 h-24 text-emerald-400" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/10 to-transparent pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-700 font-bold mt-2">
                Scan to Deposit {receiveAsset} ({receiveNetwork})
              </span>
            </div>

            {/* Deposit Address Box */}
            <div className="space-y-1 text-xs">
              <label className="font-semibold text-[var(--surface-500)]">
                Your Custodial Deposit Address
              </label>
              <div className="p-3 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-emerald-400 break-all select-all">
                  {currentReceiveAddress}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(currentReceiveAddress)}
                  className="shrink-0 p-2 rounded-lg bg-[var(--surface-300)] hover:bg-[var(--surface-400)] text-[var(--text-main)] transition-colors"
                  title="Copy Address"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Warning */}
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[11px] space-y-0.5">
              <span className="font-bold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Important Protocol Warning:
              </span>
              <p className="text-[10px] text-amber-300/80">
                Deposit only <strong>{receiveAsset}</strong> via the{' '}
                <strong>{receiveNetwork}</strong> network. Sending other assets or across
                unconfirmed chains will cause permanent loss.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
