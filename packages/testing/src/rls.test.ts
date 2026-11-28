import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migrationsDir = resolve(__dirname, '../../../supabase/migrations');
const initialSql = readFileSync(resolve(migrationsDir, '20261125000001_initial_schema.sql'), 'utf8');
const authSql = readFileSync(resolve(migrationsDir, '20261125000002_auth_sessions_rls.sql'), 'utf8');

describe('Phase 2 RLS & Security Baseline', () => {
  it('enables RLS on every table including user_sessions', () => {
    const sensitiveTables = [
      'profiles',
      'admin_memberships',
      'user_settings',
      'balances',
      'ledger_accounts',
      'ledger_journals',
      'ledger_entries',
      'escrow_locks',
      'fee_destinations',
      'audit_logs',
      'risk_events',
    ];

    for (const table of sensitiveTables) {
      expect(initialSql).toContain(`alter table public.${table} enable row level security;`);
    }
    expect(authSql).toContain('alter table public.user_sessions enable row level security;');
  });

  it('drops broad client UPDATE policy on profiles and enforces auth.uid() isolation', () => {
    expect(authSql).toContain('drop policy if exists "users can update limited own profile" on public.profiles;');
    expect(authSql).toContain('using (auth.uid() = user_id)');
    expect(authSql).toContain('public.is_account_not_banned(auth.uid())');
  });

  it('does not add permissive client policies for financial or admin tables', () => {
    const forbiddenTables = [
      'balances',
      'ledger_accounts',
      'ledger_journals',
      'ledger_entries',
      'escrow_locks',
      'fee_destinations',
      'audit_logs',
      'admin_memberships',
    ];
    for (const table of forbiddenTables) {
      const policyPattern = new RegExp(`create\\s+policy\\s+[\\s\\S]*?\\bon\\s+public\\.${table}\\b`, 'i');
      expect(initialSql).not.toMatch(policyPattern);
      expect(authSql).not.toMatch(policyPattern);
    }
  });
});
