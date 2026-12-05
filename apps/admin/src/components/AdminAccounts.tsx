import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createSupabaseEphemeralClient } from '@ramp-flow/api';
import type { AdminRole } from '@ramp-flow/types';
import { parseAdminRole } from '../admin-access';

type AdminClient = ReturnType<typeof createSupabaseEphemeralClient>;

interface AdminMembership {
  userId: string;
  email: string | null;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
}

interface AdminAccountsProps {
  client: AdminClient;
  currentUserId: string;
}

function parseMemberships(value: unknown): AdminMembership[] | null {
  if (!Array.isArray(value)) return null;
  const result: AdminMembership[] = [];

  for (const row of value) {
    if (typeof row !== 'object' || row === null) return null;
    if (
      !('user_id' in row) ||
      typeof row.user_id !== 'string' ||
      !('email' in row) ||
      (typeof row.email !== 'string' && row.email !== null) ||
      !('role' in row) ||
      !('is_active' in row) ||
      typeof row.is_active !== 'boolean' ||
      !('created_at' in row) ||
      typeof row.created_at !== 'string'
    ) {
      return null;
    }

    const role = parseAdminRole([{ role: row.role }]);
    if (!role) return null;
    result.push({
      userId: row.user_id,
      email: row.email,
      role,
      isActive: row.is_active,
      createdAt: row.created_at,
    });
  }
  return result;
}

export function AdminAccounts({ client, currentUserId }: AdminAccountsProps) {
  const [members, setMembers] = useState<AdminMembership[]>([]);
  const [roleEdits, setRoleEdits] = useState<Record<string, AdminRole>>({});
  const [email, setEmail] = useState('');
  const [inviteReason, setInviteReason] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setIsLoading(true);
    const { data, error } = await client.rpc('admin_list_memberships');
    if (error) {
      setErrorMessage('Unable to load admin accounts. Check your admin access and retry.');
      setIsLoading(false);
      return;
    }

    const parsed = parseMemberships(data);
    if (!parsed) {
      setErrorMessage('Admin account data could not be read safely.');
      setIsLoading(false);
      return;
    }
    setMembers(parsed);
    setRoleEdits(Object.fromEntries(parsed.map((member) => [member.userId, member.role])));
    setErrorMessage(null);
    setIsLoading(false);
  }, [client]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const { error } = await client.functions.invoke('admin-members', {
      body: {
        action: 'invite-support',
        email: email.trim().toLowerCase(),
        reason: inviteReason.trim(),
      },
    });

    if (error) {
      setErrorMessage('Support invitation failed. Confirm the Edge Function is deployed and retry.');
      setIsSubmitting(false);
      return;
    }

    setEmail('');
    setInviteReason('');
    setSuccessMessage('Invitation sent. The recipient will set their password and enroll TOTP.');
    await loadMembers();
    setIsSubmitting(false);
  }

  async function updateMembership(member: AdminMembership, isActive: boolean) {
    if (member.userId === currentUserId) {
      setErrorMessage('You cannot change your own admin membership.');
      return;
    }
    if (changeReason.trim().length < 3) {
      setErrorMessage('Enter a reason of at least 3 characters before changing access.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const role = roleEdits[member.userId] ?? member.role;
    const { error } = await client.rpc('admin_manage_membership', {
      p_user_id: member.userId,
      p_role: role,
      p_is_active: isActive,
      p_reason: changeReason.trim(),
    });

    if (error) {
      setErrorMessage('Admin role or access change was rejected. Verify the reason and membership state.');
      setIsSubmitting(false);
      return;
    }

    setChangeReason('');
    setSuccessMessage('Admin membership updated and recorded in the audit log.');
    await loadMembers();
    setIsSubmitting(false);
  }

  return (
    <section className="admin-accounts" aria-labelledby="admin-accounts-title">
      <header className="admin-accounts__header">
        <div>
          <h2 id="admin-accounts-title">Admin accounts</h2>
          <p>Invite staff and manage access. Revoked accounts remain in the audit history.</p>
        </div>
      </header>

      <form className="admin-accounts__invite" onSubmit={handleInvite}>
        <label>
          Support email
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Invitation reason
          <input
            type="text"
            maxLength={500}
            value={inviteReason}
            onChange={(event) => setInviteReason(event.target.value)}
            minLength={3}
            required
          />
        </label>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Sending…' : 'Invite support'}
        </button>
      </form>

      <label className="admin-accounts__reason">
        Reason for role or access change
        <input
          type="text"
          maxLength={500}
          value={changeReason}
          onChange={(event) => setChangeReason(event.target.value)}
          placeholder="Required and retained in the audit log"
        />
      </label>

      {errorMessage && (
        <p className="admin-accounts__feedback admin-accounts__feedback--error" role="alert">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p className="admin-accounts__feedback" role="status">
          {successMessage}
        </p>
      )}

      <div className="admin-accounts__list" aria-live="polite">
        {isLoading ? (
          <p className="admin-accounts__empty">Loading admin accounts…</p>
        ) : members.length === 0 ? (
          <p className="admin-accounts__empty">No admin memberships are configured.</p>
        ) : (
          members.map((member) => (
            <article className="admin-accounts__row" key={member.userId}>
              <div className="admin-accounts__identity">
                <strong>{member.email ?? 'No email address'}</strong>
                <span>
                  {member.isActive ? 'Active' : 'Suspended'} · Added{' '}
                  {new Date(member.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="admin-accounts__actions">
                <label>
                  Role
                  <select
                    value={roleEdits[member.userId] ?? member.role}
                    onChange={(event) => {
                      const nextRole = parseAdminRole([{ role: event.target.value }]);
                      if (nextRole) {
                        setRoleEdits((current) => ({ ...current, [member.userId]: nextRole }));
                      }
                    }}
                    disabled={member.userId === currentUserId || isSubmitting}
                  >
                    <option value="SUPPORT_ADMIN">Support Admin</option>
                    <option value="SUPER_ADMIN">Super Admin</option>
                  </select>
                </label>
                <button
                  type="button"
                  className={member.isActive ? 'admin-accounts__danger' : undefined}
                  disabled={member.userId === currentUserId || isSubmitting}
                  onClick={() => void updateMembership(member, !member.isActive)}
                >
                  {member.isActive ? 'Suspend access' : 'Reactivate'}
                </button>
                <button
                  type="button"
                  disabled={
                    member.userId === currentUserId ||
                    isSubmitting ||
                    (roleEdits[member.userId] ?? member.role) === member.role
                  }
                  onClick={() => void updateMembership(member, member.isActive)}
                >
                  Save role
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
