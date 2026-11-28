'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Headphones,
  Crown,
  ShieldCheck,
  Bot,
  Send,
  Paperclip,
  X,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/lib/useAuth';

export interface SupportChatMessage {
  id: string;
  sender: 'buyer' | 'support_admin' | 'super_admin' | 'system';
  senderName: string;
  text: string;
  timestamp: string;
  roleBadge: string;
  isProofAttachment?: boolean;
  attachmentName?: string;
  attachmentUrl?: string;
}

export interface SupportDeskWidgetProps {
  isOpen?: boolean;
  onClose?: () => void;
  showFloatingTrigger?: boolean;
}

export function SupportDeskWidget({
  isOpen: externalIsOpen,
  onClose,
  showFloatingTrigger = false,
}: SupportDeskWidgetProps = {}) {
  const { user } = useAuth();
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen;

  const handleClose = () => {
    setInternalIsOpen(false);
    onClose?.();
  };

  const handleOpen = () => {
    setInternalIsOpen(true);
  };

  const [unreadCount, setUnreadCount] = useState(0);
  const [inputMessage, setInputMessage] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [messages, setMessages] = useState<SupportChatMessage[]>([
    {
      id: 'sup-init-1',
      sender: 'system',
      senderName: 'RAMP-FLOW Protocol',
      text: 'Welcome to RAMP-FLOW 24/7 Official Support & Mediation Desk. Super Admin & Support Admins are online.',
      timestamp: 'Just now',
      roleBadge: 'PROTOCOL BOT',
    },
    {
      id: 'sup-init-2',
      sender: 'support_admin',
      senderName: 'Support Officer Alex',
      text: 'Hello! How can our compliance and mediation team assist you today? If you have an active dispute or bank transfer inquiry, share your Order ID or UTR number.',
      timestamp: 'Just now',
      roleBadge: 'SUPPORT ADMIN',
    },
  ]);

  // Load from local storage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('crow_global_support_chat');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      }
    } catch {}
  }, []);

  // Save to local storage
  const saveMessages = (next: SupportChatMessage[]) => {
    setMessages(next);
    try {
      localStorage.setItem('crow_global_support_chat', JSON.stringify(next));
    } catch {}
  };

  // Listen for real-time manual admin replies from Admin Panel
  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const stored = localStorage.getItem('crow_global_support_chat');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages((prev) => {
              if (parsed.length > prev.length && !isOpen) {
                setUnreadCount((c) => c + (parsed.length - prev.length));
              }
              return parsed;
            });
          }
        }
      } catch {}
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [isOpen, messages]);

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim()) return;

    const userMsg: SupportChatMessage = {
      id: 'sup-usr-' + Date.now(),
      sender: 'buyer',
      senderName: `@${user?.walletName || 'crow_trader'}`,
      text: inputMessage.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      roleBadge: 'BUYER',
    };

    const next = [...messages, userMsg];
    saveMessages(next);
    setInputMessage('');

    // Broadcast update for Admin Live Support Desk
    try {
      window.dispatchEvent(new Event('storage'));
    } catch {}
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const fileMsg: SupportChatMessage = {
        id: 'sup-att-' + Date.now(),
        sender: 'buyer',
        senderName: `@${user?.walletName || 'me'}`,
        text: `Uploaded attachment: ${file.name}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roleBadge: 'BUYER',
        isProofAttachment: true,
        attachmentName: file.name,
        attachmentUrl: dataUrl,
      };
      const updated = [...messages, fileMsg];
      saveMessages(updated);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderBadge = (role: SupportChatMessage['sender']) => {
    switch (role) {
      case 'super_admin':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <Crown className="w-2.5 h-2.5 text-rose-400" /> SUPER ADMIN
          </span>
        );
      case 'support_admin':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-sky-500/20 text-sky-300 border border-sky-500/40">
            <Headphones className="w-2.5 h-2.5 text-sky-400" /> SUPPORT ADMIN
          </span>
        );
      case 'buyer':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" /> BUYER
          </span>
        );
      case 'system':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase bg-slate-500/20 text-slate-300 border border-slate-500/40">
            <Bot className="w-2.5 h-2.5 text-slate-400" /> PROTOCOL BOT
          </span>
        );
    }
  };

  return (
    <>
      {/* Optional Floating Trigger Pill (Disabled by default to avoid screen clutter) */}
      {showFloatingTrigger && !isOpen && (
        <button
          type="button"
          onClick={handleOpen}
          className="fixed bottom-6 right-6 z-40 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white shadow-xl shadow-sky-600/30 flex items-center gap-2 font-heading font-extrabold text-xs transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer border border-sky-400/30"
        >
          <div className="relative">
            <Headphones className="w-4 h-4 text-white" />
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping absolute -top-0.5 -right-0.5" />
          </div>
          <span>24/7 Live Support</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-mono">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Floating Chat Modal (Fully Responsive for All Screen Sizes) */}
      {isOpen && (
        <div className="fixed inset-x-3 bottom-3 sm:bottom-6 sm:right-6 sm:inset-x-auto z-50 w-auto sm:w-[420px] max-w-[calc(100vw-24px)] h-[520px] sm:h-[560px] max-h-[calc(100vh-24px)] rounded-3xl bg-[var(--surface-100)] border border-[var(--card-border)] shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#0d1527] via-[#0f172a] to-[#0d1527] border-b border-[var(--card-border)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-sky-500/20 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-heading font-extrabold text-xs text-white flex items-center gap-1.5">
                  RAMP-FLOW Official Support Desk
                </h4>
                <div className="flex items-center gap-2 text-[10px] text-emerald-400 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Super Admin & Support Agents Online</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors shrink-0"
            >
              ✕
            </button>
          </div>

          {/* Active Badges Legend Banner */}
          <div className="px-3 py-1.5 bg-[var(--surface-200)]/60 border-b border-[var(--card-border)] flex items-center justify-between text-[9.5px]">
            <span className="text-[var(--surface-500)] font-medium">Active Mediation Badges:</span>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-bold flex items-center gap-1">
                <Crown className="w-2 h-2" /> SUPER ADMIN
              </span>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-bold flex items-center gap-1">
                <Headphones className="w-2 h-2" /> SUPPORT
              </span>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-[var(--surface-100)]">
            {messages.map((m) => {
              if (m.sender === 'system') {
                return (
                  <div key={m.id} className="text-center my-2">
                    <span className="inline-block px-3 py-1 rounded-full bg-[var(--surface-200)] border border-[var(--card-border)] text-[10px] text-[var(--surface-500)] font-semibold max-w-xs">
                      {m.text}
                    </span>
                  </div>
                );
              }

              if (m.sender === 'super_admin') {
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1 shadow-xs"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1.5">
                        {renderBadge('super_admin')}
                        <span className="font-extrabold text-rose-400">{m.senderName}</span>
                      </div>
                      <span className="text-[var(--surface-500)] font-mono">{m.timestamp}</span>
                    </div>
                    <p className="text-xs text-[var(--text-main)] leading-relaxed">{m.text}</p>
                  </div>
                );
              }

              if (m.sender === 'support_admin') {
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-1 shadow-xs"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1.5">
                        {renderBadge('support_admin')}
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
                        : 'bg-[var(--surface-200)] border border-[var(--card-border)] text-[var(--text-main)] rounded-bl-none shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-90">
                      <div className="flex items-center gap-1.5">
                        {renderBadge('buyer')}
                        <span className="font-bold">{m.senderName}</span>
                      </div>
                      <span className="font-mono text-[9px] opacity-75">{m.timestamp}</span>
                    </div>
                    <p className="leading-relaxed">{m.text}</p>

                    {m.isProofAttachment && (
                      <div className="mt-1.5 p-2 rounded-xl bg-black/20 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10.5px] font-mono">
                          <Paperclip className="w-3.5 h-3.5" />
                          <span className="truncate">{m.attachmentName}</span>
                        </div>
                        {m.attachmentUrl && (
                          <img
                            src={m.attachmentUrl}
                            alt="Proof"
                            className="w-full max-h-32 object-cover rounded-lg"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick Support Inquiries */}
          <div className="px-3 py-1.5 border-t border-[var(--card-border)] bg-[var(--surface-200)]/40 flex items-center gap-1.5 overflow-x-auto text-[10px]">
            {[
              'Order Dispute Appeal',
              'Check Payment UTR status',
              'Escrow release delay',
              'Need Super Admin verification',
            ].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => setInputMessage(quick)}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-200)] hover:bg-[var(--surface-300)] text-[var(--surface-600)] hover:text-[var(--text-main)] font-semibold shrink-0 transition-colors cursor-pointer"
              >
                {quick}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSendMessage}
            className="p-2.5 border-t border-[var(--card-border)] bg-[var(--surface-100)] flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach screenshot or receipt"
              className="p-2 rounded-xl text-[var(--surface-500)] hover:text-sky-400 hover:bg-[var(--surface-200)] transition-colors cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              placeholder="Type message to Super Admin & Support..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface-200)] border border-[var(--card-border)] text-xs text-[var(--text-main)] placeholder:text-[var(--surface-500)] focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim()}
              className="p-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white shadow-md transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
