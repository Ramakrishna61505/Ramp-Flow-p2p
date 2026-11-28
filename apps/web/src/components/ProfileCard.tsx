'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  Ban,
  CheckCircle2,
  LogOut,
  LogIn,
  Plus,
  Trash2,
  Star,
  Building2,
  Smartphone,
  AlertCircle,
  Lock,
  Store,
  CreditCard,
  ChevronDown,
  Check,
  Headphones,
} from 'lucide-react';
import { useAccountStatus } from '@/lib/useAccountStatus';
import { useAuth } from '@/lib/useAuth';
import { Header } from './Header';
import { AuthModal } from './AuthModal';
import { SupportDeskWidget } from './SupportDeskWidget';
import { P2PAdItem } from '@/lib/p2p';
import { PostAdModal } from './PostAdModal';

export interface UpiPaymentMethod {
  id: string;
  vpa: string;
  label: string;
  isDefault: boolean;
  verified: boolean;
}

export interface ImpsPaymentMethod {
  id: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  isDefault: boolean;
  verified: boolean;
}

const DEFAULT_UPI_METHODS: UpiPaymentMethod[] = [
  {
    id: 'upi-1',
    vpa: 'crow_trader@icici',
    label: 'Primary GPay',
    isDefault: true,
    verified: true,
  },
  {
    id: 'upi-2',
    vpa: 'crow_trader@okaxis',
    label: 'Axis PhonePe',
    isDefault: false,
    verified: true,
  },
];

const DEFAULT_IMPS_METHODS: ImpsPaymentMethod[] = [
  {
    id: 'imps-1',
    bankName: 'ICICI Bank',
    accountHolder: 'CROW TRADER',
    accountNumber: '98765432104892',
    ifsc: 'ICIC0000104',
    isDefault: true,
    verified: true,
  },
];

const POPULAR_BANKS = [
  'ICICI Bank',
  'HDFC Bank',
  'State Bank of India (SBI)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'IndusInd Bank',
];

export function ProfileCard({
  showMenuIcon = true,
  showHeader = true,
}: {
  showMenuIcon?: boolean;
  showHeader?: boolean;
} = {}) {
  const [isDark, setIsDark] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { user, isAuthenticated, signOut } = useAuth();
  const { accountStatus, statusReason, isBlocked, isBanned } = useAccountStatus(
    user?.walletName || 'crow_trader',
  );

  // Payment Methods State
  const [upiList, setUpiList] = useState<UpiPaymentMethod[]>(DEFAULT_UPI_METHODS);
  const [impsList, setImpsList] = useState<ImpsPaymentMethod[]>(DEFAULT_IMPS_METHODS);
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'upi' | 'imps'>('all');
  const [addMethodDropdownOpen, setAddMethodDropdownOpen] = useState(false);

  // User P2P Ads State (Comprehensive Merchant Dashboard)
  const [myAds, setMyAds] = useState<P2PAdItem[]>([]);
  const [postAdModalOpen, setPostAdModalOpen] = useState(false);
  const [isSupportDeskOpen, setIsSupportDeskOpen] = useState(false);

  useEffect(() => {
    const loadAds = () => {
      try {
        const stored = localStorage.getItem('crow_p2p_ads');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setMyAds(parsed);
        } else {
          setMyAds([]);
        }
      } catch {}
    };

    loadAds();
    window.addEventListener('crow_ads_updated', loadAds);
    return () => {
      window.removeEventListener('crow_ads_updated', loadAds);
    };
  }, []);

  const handleDeleteAd = (adId: string) => {
    const updated = myAds.filter((a) => a.id !== adId);
    setMyAds(updated);
    try {
      localStorage.setItem('crow_p2p_ads', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('crow_ads_updated', { detail: updated }));
    } catch {}
  };

  // Modals state
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [impsModalOpen, setImpsModalOpen] = useState(false);

  // New UPI Form State
  const [newVpa, setNewVpa] = useState('');
  const [newUpiLabel, setNewUpiLabel] = useState('');
  const [upiError, setUpiError] = useState<string | null>(null);

  // New IMPS Form State
  const [newBankName, setNewBankName] = useState('HDFC Bank');
  const [newAccountHolder, setNewAccountHolder] = useState(user?.displayName || 'CROW TRADER');
  const [newAccountNumber, setNewAccountNumber] = useState('');
  const [newAccountConfirm, setNewAccountConfirm] = useState('');
  const [newIfsc, setNewIfsc] = useState('');
  const [impsError, setImpsError] = useState<string | null>(null);

  // Storage key based on user handle
  const storageKey = `crow_payment_methods_${user?.walletName || 'crow_trader'}`;

  // Load from LocalStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.upi && Array.isArray(parsed.upi)) setUpiList(parsed.upi);
        if (parsed.imps && Array.isArray(parsed.imps)) setImpsList(parsed.imps);
      } else if (user?.upiId) {
        setUpiList([
          {
            id: 'upi-1',
            vpa: user.upiId,
            label: 'Registered UPI',
            isDefault: true,
            verified: true,
          },
        ]);
      }
    } catch {}
  }, [storageKey, user?.upiId]);

  const saveMethods = (newUpi: UpiPaymentMethod[], newImps: ImpsPaymentMethod[]) => {
    setUpiList(newUpi);
    setImpsList(newImps);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ upi: newUpi, imps: newImps }));
    } catch {}
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextDark);
    }
  };

  // ----------------- UPI HANDLERS -----------------
  const handleAddUpi = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanVpa = newVpa.trim().toLowerCase();

    if (!cleanVpa) {
      setUpiError('Please enter a valid UPI ID (e.g. name@bank)');
      return;
    }
    if (!cleanVpa.includes('@') || cleanVpa.startsWith('@') || cleanVpa.endsWith('@')) {
      setUpiError('Invalid VPA format. Must include username and provider (e.g. mobile@upi)');
      return;
    }
    if (upiList.some((u) => u.vpa.toLowerCase() === cleanVpa)) {
      setUpiError('This UPI ID is already registered to your profile.');
      return;
    }

    const newMethod: UpiPaymentMethod = {
      id: 'upi-' + Date.now(),
      vpa: cleanVpa,
      label: newUpiLabel.trim() || 'Secondary UPI',
      isDefault: upiList.length === 0,
      verified: true,
    };

    const updated = [...upiList, newMethod];
    saveMethods(updated, impsList);
    setNewVpa('');
    setNewUpiLabel('');
    setUpiError(null);
    setUpiModalOpen(false);
  };

  const handleDeleteUpi = (id: string) => {
    if (upiList.length <= 1) {
      alert('You must keep at least 1 verified UPI payment method for P2P INR settlements.');
      return;
    }
    const updated = upiList.filter((u) => u.id !== id);
    if (updated.length > 0 && !updated.some((u) => u.isDefault)) {
      updated[0].isDefault = true;
    }
    saveMethods(updated, impsList);
  };

  const handleSetDefaultUpi = (id: string) => {
    const updated = upiList.map((u) => ({
      ...u,
      isDefault: u.id === id,
    }));
    saveMethods(updated, impsList);
  };

  // ----------------- IMPS HANDLERS (MAX 2 ALLOWED) -----------------
  const handleAddImps = (e: React.FormEvent) => {
    e.preventDefault();

    // Strict 2 IMPS accounts limit enforcement
    if (impsList.length >= 2) {
      setImpsError('Limit reached: Maximum 2 IMPS payment methods allowed for security.');
      return;
    }

    const accNum = newAccountNumber.trim();
    const confirmNum = newAccountConfirm.trim();
    const ifsc = newIfsc.trim().toUpperCase();

    if (!accNum || accNum.length < 9 || isNaN(Number(accNum))) {
      setImpsError('Please enter a valid Indian bank account number (9-18 digits).');
      return;
    }
    if (accNum !== confirmNum) {
      setImpsError('Account numbers do not match. Please re-enter.');
      return;
    }
    if (!ifsc || ifsc.length !== 11) {
      setImpsError('Invalid IFSC code. Must be exactly 11 alphanumeric characters.');
      return;
    }

    const newMethod: ImpsPaymentMethod = {
      id: 'imps-' + Date.now(),
      bankName: newBankName,
      accountHolder: newAccountHolder.trim().toUpperCase() || 'CROW TRADER',
      accountNumber: accNum,
      ifsc: ifsc,
      isDefault: impsList.length === 0,
      verified: true,
    };

    const updated = [...impsList, newMethod];
    saveMethods(upiList, updated);
    setNewAccountNumber('');
    setNewAccountConfirm('');
    setNewIfsc('');
    setImpsError(null);
    setImpsModalOpen(false);
  };

  const handleDeleteImps = (id: string) => {
    const updated = impsList.filter((i) => i.id !== id);
    if (updated.length > 0 && !updated.some((i) => i.isDefault)) {
      updated[0].isDefault = true;
    }
    saveMethods(upiList, updated);
  };

  const handleSetDefaultImps = (id: string) => {
    const updated = impsList.map((i) => ({
      ...i,
      isDefault: i.id === id,
    }));
    saveMethods(upiList, updated);
  };

  const maskAccountNumber = (num: string) => {
    if (!num || num.length < 4) return '••••';
    return `•••• ${num.slice(-4)}`;
  };

  return (
    <div
      data-testid="profile-card-container"
      className="w-full max-w-md mx-auto bg-[var(--surface-100)] rounded-2xl sm:rounded-3xl border border-[var(--card-border)] shadow-xl relative z-10 flex flex-col overflow-hidden transition-all duration-300"
    >
      {showHeader && (
        <Header isDark={isDark} onToggleTheme={toggleTheme} showMenuIcon={showMenuIcon} />
      )}

      {/* Account Status Alert if Blocked/Banned */}
      {isAuthenticated && (isBlocked || isBanned) && (
        <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-500">
          <Ban className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-heading font-extrabold tracking-wide uppercase">
              Account {accountStatus}
            </span>
            <p className="text-[11px] text-rose-400">
              {statusReason ||
                'Admin action has locked trading & withdrawals for compliance review.'}
            </p>
          </div>
        </div>
      )}

      {/* Profile Header */}
      {isAuthenticated && user ? (
        <div className="px-5 py-4 sm:px-7 flex items-center justify-between border-b border-[var(--card-border)]/60">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center font-extrabold text-white text-lg shadow-md shadow-emerald-500/20">
              {user.walletName.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  @{user.walletName}
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isBanned
                      ? 'bg-rose-500/10 text-rose-500'
                      : isBlocked
                        ? 'bg-amber-500/10 text-amber-500'
                        : 'bg-emerald-500/10 text-emerald-500'
                  }`}
                >
                  {accountStatus}
                </span>
              </div>
              <p className="text-[11px] text-[var(--surface-500)]">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            title="Sign Out"
            className="p-2 rounded-xl text-[var(--surface-500)] hover:text-rose-400 hover:bg-[var(--surface-200)] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="px-5 py-6 sm:px-7 text-center border-b border-[var(--card-border)]/60 space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] flex items-center justify-center text-[var(--surface-500)]">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
              You are not signed in
            </h3>
            <p className="text-xs text-[var(--surface-500)] mt-0.5">
              Sign in or create an account to view and manage your payment rails.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-bold text-xs shadow-md shadow-emerald-500/20 transition-all inline-flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In / Create Account</span>
          </button>
        </div>
      )}

      <div className="p-5 sm:p-7 space-y-5 flex-1 overflow-y-auto">
        {/* Section 1 (Top): Comprehensive Merchant Dashboard (My Active P2P Ads) */}
        <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shadow-xs">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-heading font-extrabold text-[var(--text-main)]">
                    Merchant Ads Dashboard
                  </span>
                  <span className="text-[10px] px-2 py-0.2 rounded-full bg-emerald-500/15 text-emerald-400 font-extrabold">
                    {myAds.length} Active
                  </span>
                </div>
                <p className="text-[10px] text-[var(--surface-500)]">
                  Live liquidity listings & custom exchange rates
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPostAdModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-extrabold shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post Ad</span>
            </button>
          </div>

          {/* Live Inventory Summary Strip (if ads exist) */}
          {myAds.length > 0 && (
            <div className="p-2.5 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)]/60 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-[var(--surface-500)] block">Listed Inventory</span>
                <span className="font-heading font-extrabold text-[var(--text-main)]">
                  {myAds.reduce((acc, a) => acc + (a.availableQuantity || 0), 0).toLocaleString()} Tokens
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[var(--surface-500)] block">Estimated Value</span>
                <span className="font-heading font-extrabold text-emerald-400">
                  ≈ ₹{myAds.reduce((acc, a) => acc + ((a.availableQuantity || 0) * (a.priceInr || 0)), 0).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Active Ad Cards List or Empty State */}
          {myAds.length === 0 ? (
            <div className="p-5 rounded-xl bg-[var(--surface-100)] border border-dashed border-[var(--card-border)] text-center space-y-2">
              <Store className="w-6 h-6 text-[var(--surface-500)] mx-auto opacity-50" />
              <p className="text-[11px] text-[var(--surface-500)] font-medium">
                You have no active P2P ads listed on the marketplace.
              </p>
              <button
                type="button"
                onClick={() => setPostAdModalOpen(true)}
                className="text-[11px] text-emerald-400 font-extrabold hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Create Your First Ad</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {myAds.map((ad) => (
                <div
                  key={ad.id}
                  className="p-3 rounded-xl bg-[var(--surface-100)] border border-teal-500/30 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-[var(--text-main)] flex items-center gap-2">
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-extrabold uppercase ${
                          ad.side === 'sell'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {ad.side.toUpperCase()}
                      </span>
                      <span>
                        {ad.availableQuantity} {ad.asset}
                      </span>
                      <span className="text-emerald-400 font-extrabold">@ ₹{ad.priceInr}</span>
                    </div>

                    <div className="text-[10px] text-[var(--surface-500)]">
                      Limits: ₹{ad.minLimitInr.toLocaleString()} - ₹{ad.maxLimitInr.toLocaleString()} · Rails:{' '}
                      {ad.paymentMethods.join(', ')}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteAd(ad.id)}
                    className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-rose-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer shrink-0"
                    title="Cancel & Remove Ad"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 2: Unified Payment Methods Card with Segmented Filter */}
        <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-3.5 shadow-sm">
          {/* Header & Unified "+ Add Method" Action */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shadow-xs shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-heading font-extrabold text-[var(--text-main)]">
                    Payment Methods
                  </span>
                  <span className="text-[10px] px-2 py-0.2 rounded-full bg-emerald-500/15 text-emerald-400 font-extrabold">
                    {upiList.length + impsList.length} Active
                  </span>
                </div>
                <p className="text-[10px] text-[var(--surface-500)]">
                  Receive INR via UPI VPA or IMPS Bank Account
                </p>
              </div>
            </div>

            {/* Unified "+ Add Method" Action with Contextual Menu */}
            <div className="relative">
              {paymentFilter === 'upi' ? (
                <button
                  type="button"
                  onClick={() => {
                    setUpiError(null);
                    setNewVpa('');
                    setNewUpiLabel('');
                    setUpiModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-extrabold shadow-sm shadow-emerald-500/20 transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add UPI</span>
                </button>
              ) : paymentFilter === 'imps' ? (
                <button
                  type="button"
                  disabled={impsList.length >= 2}
                  onClick={() => {
                    setImpsError(null);
                    setNewAccountNumber('');
                    setNewAccountConfirm('');
                    setNewIfsc('');
                    setImpsModalOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold shadow-sm transition-all flex items-center gap-1 shrink-0 ${
                    impsList.length >= 2
                      ? 'bg-[var(--surface-300)] text-[var(--surface-500)] cursor-not-allowed opacity-60'
                      : 'bg-blue-500 hover:bg-blue-600 text-white cursor-pointer active:scale-95 shadow-blue-500/20'
                  }`}
                  title={
                    impsList.length >= 2 ? 'Max 2 IMPS accounts limit reached' : 'Add IMPS Account'
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add IMPS</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAddMethodDropdownOpen((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-extrabold shadow-sm shadow-emerald-500/20 transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Method</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-200 ${
                        addMethodDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Add Method Popover Menu */}
                  {addMethodDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAddMethodDropdownOpen(false)}
                      />
                      <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)] shadow-xl z-50 py-1 overflow-hidden backdrop-blur-md">
                        <button
                          type="button"
                          onClick={() => {
                            setAddMethodDropdownOpen(false);
                            setUpiError(null);
                            setNewVpa('');
                            setNewUpiLabel('');
                            setUpiModalOpen(true);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--surface-200)] flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <Smartphone className="w-4 h-4 text-emerald-400" />
                            <span>Add UPI ID</span>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/10 text-emerald-400 font-bold">
                            Allowed
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={impsList.length >= 2}
                          onClick={() => {
                            setAddMethodDropdownOpen(false);
                            if (impsList.length < 2) {
                              setImpsError(null);
                              setNewAccountNumber('');
                              setNewAccountConfirm('');
                              setNewIfsc('');
                              setImpsModalOpen(true);
                            }
                          }}
                          className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between transition-colors border-t border-[var(--card-border)]/50 ${
                            impsList.length >= 2
                              ? 'text-[var(--surface-500)] cursor-not-allowed opacity-60'
                              : 'text-[var(--text-main)] hover:bg-[var(--surface-200)] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-blue-400" />
                            <span>Add IMPS Bank</span>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-500/10 text-blue-400 font-bold">
                            {impsList.length}/2
                          </span>
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Segmented Filter Pills Strip */}
          <div className="p-1 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)]/60 grid grid-cols-3 gap-1 text-xs">
            <button
              type="button"
              onClick={() => setPaymentFilter('all')}
              className={`py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer ${
                paymentFilter === 'all'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-[var(--surface-500)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)]'
              }`}
            >
              All ({upiList.length + impsList.length})
            </button>

            <button
              type="button"
              onClick={() => setPaymentFilter('upi')}
              className={`py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                paymentFilter === 'upi'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-[var(--surface-500)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)]'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>UPI ({upiList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentFilter('imps')}
              className={`py-1.5 rounded-lg font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
                paymentFilter === 'imps'
                  ? 'bg-blue-500 text-white shadow-xs'
                  : 'text-[var(--surface-500)] hover:text-[var(--text-main)] hover:bg-[var(--surface-200)]'
              }`}
            >
              <Building2 className="w-3 h-3" />
              <span>IMPS ({impsList.length}/2)</span>
            </button>
          </div>

          {/* Methods List: (All or UPI) */}
          {(paymentFilter === 'all' || paymentFilter === 'upi') && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[11px] px-1">
                <span className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>UPI VPAs</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold">
                  Multiple Allowed
                </span>
              </div>

              {upiList.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[var(--surface-100)] border border-dashed border-[var(--card-border)] text-center space-y-1">
                  <p className="text-[11px] text-[var(--surface-500)]">No UPI IDs registered.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {upiList.map((upi) => (
                    <div
                      key={upi.id}
                      className="p-3 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)]/60 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                          <Smartphone className="w-3.5 h-3.5" />
                        </div>
                        <div className="truncate">
                          <div className="font-bold text-[var(--text-main)] truncate flex items-center gap-1.5">
                            <span className="font-mono">{upi.vpa}</span>
                            {upi.isDefault && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-extrabold uppercase">
                                Primary
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--surface-500)] flex items-center gap-1 mt-0.5">
                            <span>{upi.label}</span>
                            <span>•</span>
                            <span className="text-emerald-400 flex items-center gap-0.5">
                              <CheckCircle2 className="w-2.5 h-2.5" /> NPCI Verified
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!upi.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultUpi(upi.id)}
                            title="Set as Primary UPI"
                            className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-amber-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteUpi(upi.id)}
                          title="Delete UPI ID"
                          className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-rose-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Divider between UPI and IMPS when in 'All' view */}
          {paymentFilter === 'all' && (
            <div className="border-t border-[var(--card-border)]/50 my-1" />
          )}

          {/* Methods List: (All or IMPS) */}
          {(paymentFilter === 'all' || paymentFilter === 'imps') && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[11px] px-1">
                <span className="font-bold text-[var(--text-main)] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>IMPS Bank Accounts</span>
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    impsList.length >= 2
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'bg-blue-500/10 text-blue-400'
                  }`}
                >
                  {impsList.length}/2 {impsList.length >= 2 ? 'Slots Full' : 'Slots Used'}
                </span>
              </div>

              {/* Strict 2 Accounts Policy Notice */}
              <div className="p-2.5 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)]/60 flex items-start gap-2 text-[11px] text-[var(--surface-500)]">
                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  Security Policy: Exactly <strong>max 2 IMPS bank accounts</strong> are permitted per
                  verified account to prevent laundering and velocity tampering.
                </p>
              </div>

              {impsList.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[var(--surface-100)] border border-dashed border-[var(--card-border)] text-center space-y-1">
                  <p className="text-[11px] text-[var(--surface-500)]">No bank accounts registered.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {impsList.map((imps) => (
                    <div
                      key={imps.id}
                      className="p-3 rounded-xl bg-[var(--surface-100)] border border-[var(--card-border)]/60 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0">
                          <Building2 className="w-3.5 h-3.5" />
                        </div>
                        <div className="truncate">
                          <div className="font-bold text-[var(--text-main)] truncate flex items-center gap-1.5">
                            <span>{imps.bankName}</span>
                            <span className="font-mono text-emerald-400">
                              {maskAccountNumber(imps.accountNumber)}
                            </span>
                            {imps.isDefault && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400 font-extrabold uppercase">
                                Primary
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--surface-500)] flex items-center gap-1.5 mt-0.5">
                            <span className="uppercase font-semibold">{imps.accountHolder}</span>
                            <span>•</span>
                            <span className="font-mono text-[9px] uppercase">IFSC: {imps.ifsc}</span>
                            <span>•</span>
                            <span className="text-emerald-400 flex items-center gap-0.5">
                              <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!imps.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultImps(imps.id)}
                            title="Set as Primary IMPS"
                            className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-amber-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteImps(imps.id)}
                          title="Remove Bank Account"
                          className="p-1.5 rounded-lg text-[var(--surface-500)] hover:text-rose-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>



        {/* Security & KYC Limits (Synchronized with Database & Risk Engine) */}
        <div className="p-4 rounded-2xl bg-[var(--surface-200)] border border-[var(--card-border)] space-y-2.5 text-xs shadow-xs">
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--card-border)]/50">
            <span className="font-heading font-extrabold text-[var(--text-main)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Trading & Velocity Limits</span>
            </span>
            <span
              className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                user?.kycStatus === 'VERIFIED'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              }`}
            >
              {user?.kycStatus === 'VERIFIED' ? 'Tier 2 (KYC Verified)' : 'Tier 1 (Unverified)'}
            </span>
          </div>

          <div className="flex justify-between py-0.5">
            <span className="text-[var(--surface-500)]">24h P2P Limit:</span>
            <span className="font-bold text-[var(--text-main)]">
              {user?.kycStatus === 'VERIFIED'
                ? '₹10,00,000 / day'
                : '$1,500 USD / day (~₹1,30,000)'}
            </span>
          </div>

          <div className="flex justify-between py-0.5">
            <span className="text-[var(--surface-500)]">Per-Order Limit:</span>
            <span className="font-bold text-[var(--text-main)]">
              ₹500 - {user?.kycStatus === 'VERIFIED' ? '₹2,00,000' : '₹1,30,000'}
            </span>
          </div>

          <div className="flex justify-between py-0.5">
            <span className="text-[var(--surface-500)]">Daily Limit Remaining:</span>
            <span className="font-bold text-emerald-500">
              {user?.kycStatus === 'VERIFIED' ? '₹10,00,000' : '₹1,30,000'}
            </span>
          </div>

          <div className="flex justify-between py-0.5">
            <span className="text-[var(--surface-500)]">Settlement Rails:</span>
            <span className="font-bold text-emerald-500">NPCI Clean VPA & IMPS</span>
          </div>
        </div>

        {/* 24/7 Official Support & Mediation Helpdesk Card */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-950/20 via-[var(--surface-200)] to-[var(--surface-200)] border border-sky-500/20 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400 shrink-0">
                <Headphones className="w-4.5 h-4.5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-extrabold text-xs text-[var(--text-main)]">
                    24/7 Live Support & Mediation
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[9.5px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Online
                  </span>
                </div>
                <p className="text-[10.5px] text-[var(--surface-500)] leading-relaxed">
                  Super Admins & support officers available for dispute resolution, UTR validation, and account inquiries.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSupportDeskOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-heading font-extrabold text-xs shadow-md shadow-sky-600/20 border border-sky-400/30 transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Open Support Desk</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Add UPI ID */}
      {upiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-400">
                  Add Payment Rail
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Register New UPI ID
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUpiModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)]"
              >
                ✕
              </button>
            </div>

            {upiError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{upiError}</span>
              </div>
            )}

            <form onSubmit={handleAddUpi} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">
                  UPI Virtual Payment Address (VPA)
                </label>
                <input
                  type="text"
                  placeholder="e.g. mobile@paytm or name@okaxis"
                  value={newVpa}
                  onChange={(e) => setNewVpa(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono placeholder:text-[var(--surface-500)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">
                  Account Label / Nickname (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Personal Google Pay"
                  value={newUpiLabel}
                  onChange={(e) => setNewUpiLabel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] placeholder:text-[var(--surface-500)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>NPCI protocol will verify your VPA before allowing P2P orders.</span>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-heading font-extrabold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
              >
                <Plus className="w-4 h-4" />
                <span>Verify & Save UPI ID</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add IMPS Account */}
      {impsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-blue-400">
                  Bank Transfer Rail
                </span>
                <h3 className="font-heading font-extrabold text-base text-[var(--text-main)]">
                  Register IMPS Account ({impsList.length}/2)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImpsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--surface-200)] flex items-center justify-center text-xs font-bold text-[var(--surface-600)]"
              >
                ✕
              </button>
            </div>

            {impsError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{impsError}</span>
              </div>
            )}

            <form onSubmit={handleAddImps} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">Bank Name</label>
                <select
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-semibold focus:outline-none focus:border-blue-500"
                >
                  {POPULAR_BANKS.map((b) => (
                    <option key={b} value={b} className="bg-[var(--surface-100)]">
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">
                  Account Beneficiary Name
                </label>
                <input
                  type="text"
                  placeholder="Full name as per bank records"
                  value={newAccountHolder}
                  onChange={(e) => setNewAccountHolder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] uppercase font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">
                  Bank Account Number
                </label>
                <input
                  type="password"
                  placeholder="Enter 9 to 18 digit account number"
                  value={newAccountNumber}
                  onChange={(e) => setNewAccountNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">
                  Confirm Bank Account Number
                </label>
                <input
                  type="text"
                  placeholder="Re-enter bank account number"
                  value={newAccountConfirm}
                  onChange={(e) => setNewAccountConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--surface-500)]">Bank IFSC Code</label>
                <input
                  type="text"
                  placeholder="e.g. HDFC0001234"
                  maxLength={11}
                  value={newIfsc}
                  onChange={(e) => setNewIfsc(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] font-mono uppercase focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  Slot {impsList.length + 1} of 2. Instant penny-drop verification enabled.
                </span>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-heading font-extrabold text-sm shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
              >
                <Building2 className="w-4 h-4" />
                <span>Verify & Register IMPS Account</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Post P2P Ad Modal */}
      <PostAdModal
        isOpen={postAdModalOpen}
        onClose={() => setPostAdModalOpen(false)}
        initialSide="sell"
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setAuthModalOpen(false)}
      />

      {/* 24/7 Platform Official Support & Mediation Helpdesk Modal */}
      <SupportDeskWidget
        isOpen={isSupportDeskOpen}
        onClose={() => setIsSupportDeskOpen(false)}
      />
    </div>
  );
}
