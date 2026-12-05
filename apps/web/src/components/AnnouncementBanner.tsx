'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBrowserAuthContext, type BrowserAuthContext } from '@/lib/authClient';

interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
}

function parseAnnouncements(value: unknown): PublicAnnouncement[] | null {
  if (!Array.isArray(value)) return null;
  const announcements: PublicAnnouncement[] = [];

  for (const row of value) {
    if (
      typeof row !== 'object' ||
      row === null ||
      !('id' in row) ||
      typeof row.id !== 'string' ||
      !('title' in row) ||
      typeof row.title !== 'string' ||
      !('body' in row) ||
      typeof row.body !== 'string' ||
      !('published_at' in row) ||
      typeof row.published_at !== 'string'
    ) {
      return null;
    }

    announcements.push({
      id: row.id,
      title: row.title,
      body: row.body,
      publishedAt: row.published_at,
    });
  }
  return announcements;
}

export function AnnouncementBanner() {
  const [client, setClient] = useState<BrowserAuthContext['client'] | null>(null);
  const [announcement, setAnnouncement] = useState<PublicAnnouncement | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const context = getBrowserAuthContext();
    if (!context.ok) {
      setErrorMessage(context.error.message);
      return;
    }
    setClient(context.data.client);
  }, []);

  const loadAnnouncement = useCallback(async () => {
    if (!client) {
      return;
    }

    const { data, error } = await client.rpc('list_public_announcements');
    if (error) {
      setErrorMessage('Platform announcements are temporarily unavailable.');
      return;
    }

    const parsed = parseAnnouncements(data);
    if (!parsed) {
      setErrorMessage('Platform announcements could not be loaded safely.');
      return;
    }

    setErrorMessage(null);
    setAnnouncement(parsed[0] ?? null);
    setIsDismissed(false);
  }, [client]);

  useEffect(() => {
    if (!client) return;
    void loadAnnouncement();

    const channel = client
      .channel('public-admin-announcements')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_announcements' },
        () => void loadAnnouncement(),
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [client, loadAnnouncement]);

  if (errorMessage) {
    return (
      <p
        className="mx-auto my-2 w-[min(100%-2rem,1200px)] rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300"
        role="status"
      >
        {errorMessage}
      </p>
    );
  }
  if (!announcement || isDismissed) return null;

  return (
    <aside
      aria-label="Platform announcement"
      className="mx-auto my-3 flex w-[min(100%-2rem,1200px)] items-start justify-between gap-4 rounded-2xl glass-card-ember px-4 py-3 text-white shadow-sm"
      aria-live="polite"
    >
      <div className="min-w-0">
        <p className="m-0 text-[10px] font-bold uppercase tracking-[0.12em] text-[#6EE7B7]">
          Platform update
        </p>
        <h2 className="m-0 mt-1 text-sm font-bold text-white">{announcement.title}</h2>
        <p className="m-0 mt-1 whitespace-pre-wrap text-xs leading-relaxed text-white/85">
          {announcement.body}
        </p>
      </div>
      <button
        type="button"
        className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-xs font-bold text-white transition-colors hover:bg-black/40"
        aria-label="Dismiss announcement"
        onClick={() => setIsDismissed(true)}
      >
        ×
      </button>
    </aside>
  );
}
