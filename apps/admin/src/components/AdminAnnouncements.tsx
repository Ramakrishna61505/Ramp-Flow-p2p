import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createSupabaseEphemeralClient } from '@ramp-flow/api';
import type { AdminRole } from '@ramp-flow/types';

type AdminClient = ReturnType<typeof createSupabaseEphemeralClient>;

interface Announcement {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  expiresAt: string | null;
}

interface AdminAnnouncementsProps {
  client: AdminClient;
  role: AdminRole;
}

function parseAnnouncements(value: unknown): Announcement[] | null {
  if (!Array.isArray(value)) return null;
  const announcements: Announcement[] = [];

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
      typeof row.published_at !== 'string' ||
      !('expires_at' in row) ||
      (typeof row.expires_at !== 'string' && row.expires_at !== null)
    ) {
      return null;
    }

    announcements.push({
      id: row.id,
      title: row.title,
      body: row.body,
      publishedAt: row.published_at,
      expiresAt: row.expires_at,
    });
  }
  return announcements;
}

export function AdminAnnouncements({ client, role }: AdminAnnouncementsProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [liveUpdates, setLiveUpdates] = useState(true);

  const loadAnnouncements = useCallback(async () => {
    const { data, error } = await client.rpc('admin_list_announcements');
    if (error) {
      setErrorMessage('Unable to load announcements. Check admin access and retry.');
      setIsLoading(false);
      return;
    }

    const parsed = parseAnnouncements(data);
    if (!parsed) {
      setErrorMessage('Announcement data could not be read safely.');
      setIsLoading(false);
      return;
    }
    setAnnouncements(parsed);
    setErrorMessage(null);
    setIsLoading(false);
  }, [client]);

  useEffect(() => {
    void loadAnnouncements();
    const channel = client
      .channel('admin-announcements')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_announcements' },
        () => void loadAnnouncements(),
      )
      .subscribe((status) => {
        setLiveUpdates(status === 'SUBSCRIBED');
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [client, loadAnnouncements]);

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const expiration = expiresAt ? new Date(expiresAt) : null;
    if (expiration && Number.isNaN(expiration.getTime())) {
      setErrorMessage('Choose a valid expiry time.');
      setIsSubmitting(false);
      return;
    }
    if (expiration && expiration.getTime() <= Date.now()) {
      setErrorMessage('Announcement expiry must be in the future.');
      setIsSubmitting(false);
      return;
    }

    const { error } = await client.rpc('admin_publish_announcement', {
      p_title: title.trim(),
      p_body: body.trim(),
      p_expires_at: expiration?.toISOString() ?? null,
    });
    if (error) {
      setErrorMessage(
        'Announcement could not be published. Check its length, expiry, and your admin permissions.',
      );
      setIsSubmitting(false);
      return;
    }

    setTitle('');
    setBody('');
    setExpiresAt('');
    setSuccessMessage('Announcement published to the app.');
    await loadAnnouncements();
    setIsSubmitting(false);
  }

  return (
    <section className="admin-announcements" aria-labelledby="announcements-title">
      <header className="admin-announcements__header">
        <div>
          <h2 id="announcements-title">Compose an announcement</h2>
          <p>Publish updates customers can see across the app.</p>
        </div>
        <div className="admin-announcements__publisher">
          <span>Publishing as</span>
          <strong>{role === 'SUPER_ADMIN' ? 'Super Admin' : 'Support Admin'}</strong>
        </div>
      </header>

      <form className="admin-announcements__form" onSubmit={handlePublish}>
        <label className="admin-announcements__title-field" htmlFor="announcement-title">
          Title
          <input
            id="announcement-title"
            type="text"
            maxLength={120}
            minLength={3}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </label>
        <label className="admin-announcements__message-field" htmlFor="announcement-message">
          Message
          <textarea
            id="announcement-message"
            maxLength={2000}
            rows={4}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            required
          />
        </label>
        <label className="admin-announcements__expiry-field" htmlFor="announcement-expiry">
          Optional expiry
          <input
            id="announcement-expiry"
            type="datetime-local"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
          />
        </label>
        <button className="admin-announcements__submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Publishing…' : 'Publish announcement'}
        </button>
      </form>

      {errorMessage && (
        <p
          className="admin-announcements__feedback admin-announcements__feedback--error"
          role="alert"
        >
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p className="admin-announcements__feedback" role="status">
          {successMessage}
        </p>
      )}
      {!liveUpdates && (
        <p className="admin-announcements__live-status" role="status">
          Live updates are unavailable. Reload the page to see newly published messages.
        </p>
      )}

      <section
        className="admin-announcements__list"
        aria-labelledby="announcements-list-title"
        aria-live="polite"
      >
        <header className="admin-announcements__list-header">
          <h3 id="announcements-list-title">Published announcements</h3>
          <span>{announcements.length} total</span>
        </header>
        {isLoading ? (
          <p className="admin-announcements__empty">Loading announcements…</p>
        ) : announcements.length === 0 ? (
          <p className="admin-announcements__empty">No announcements have been published.</p>
        ) : (
          announcements.map((announcement) => (
            <article className="admin-announcements__item" key={announcement.id}>
              <div>
                <h3>{announcement.title}</h3>
                <time dateTime={announcement.publishedAt}>
                  Published {new Date(announcement.publishedAt).toLocaleString()}
                </time>
              </div>
              <p>{announcement.body}</p>
              {announcement.expiresAt && (
                <small>Expires {new Date(announcement.expiresAt).toLocaleString()}</small>
              )}
            </article>
          ))
        )}
      </section>
    </section>
  );
}
