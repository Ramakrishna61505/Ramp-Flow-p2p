import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const configuredOrigins = (Deno.env.get('ADMIN_APP_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const localOrigins =
  supabaseUrl && new URL(supabaseUrl).hostname === 'kong'
    ? ['http://localhost:5174', 'http://127.0.0.1:5174']
    : [];
const allowedOrigins = new Set([...configuredOrigins, ...localOrigins]);

interface InviteSupportRequest {
  action: 'invite-support';
  email: string;
  reason: string;
}

function isInviteSupportRequest(value: unknown): value is InviteSupportRequest {
  if (typeof value !== 'object' || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    request.action === 'invite-support' &&
    typeof request.email === 'string' &&
    typeof request.reason === 'string'
  );
}

function response(
  status: number,
  body: Record<string, unknown>,
  origin: string | null,
): Response {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (origin && allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type');
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Vary', 'Origin');
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  if (origin && !allowedOrigins.has(origin)) {
    return response(403, { error: 'Origin is not allowed' }, null);
  }

  if (request.method === 'OPTIONS') {
    return response(204, {}, origin);
  }
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed' }, origin);
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('admin-members: required Supabase environment is missing');
    return response(500, { error: 'Admin account provisioning is unavailable' }, origin);
  }

  const authorization = request.headers.get('authorization');
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return response(401, { error: 'Authentication required' }, origin);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: userData, error: userError } = await callerClient.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return response(401, { error: 'Authentication required' }, origin);
  }

  const { data: authorized, error: authorizationError } =
    await callerClient.rpc('admin_require_super_admin');
  if (authorizationError || authorized !== true) {
    return response(403, { error: 'SUPER_ADMIN access with verified MFA required' }, origin);
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 4096) {
    return response(413, { error: 'Request is too large' }, origin);
  }

  let input: unknown;
  try {
    const body = await request.text();
    if (body.length > 4096) {
      return response(413, { error: 'Request is too large' }, origin);
    }
    input = JSON.parse(body);
  } catch {
    return response(400, { error: 'Invalid JSON request' }, origin);
  }
  if (!isInviteSupportRequest(input)) {
    return response(400, { error: 'Invalid support invitation request' }, origin);
  }

  const email = input.email.trim().toLowerCase();
  const reason = input.reason.trim();
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    reason.length < 3 ||
    reason.length > 500
  ) {
    return response(422, { error: 'Enter a valid email and a reason of 3-500 characters' }, origin);
  }

  const { data: memberships, error: membershipsError } =
    await callerClient.rpc('admin_list_memberships');
  if (membershipsError || !Array.isArray(memberships)) {
    return response(403, { error: 'Unable to verify admin membership' }, origin);
  }
  if (
    memberships.some(
      (membership: { email?: unknown }) =>
        typeof membership.email === 'string' && membership.email.toLowerCase() === email,
    )
  ) {
    return response(409, { error: 'This email already has an admin membership' }, origin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const redirectTo = origin ?? configuredOrigins[0];
  const { data: invitation, error: invitationError } =
    await adminClient.auth.admin.inviteUserByEmail(
      email,
      redirectTo ? { redirectTo: `${redirectTo}/` } : undefined,
    );
  if (invitationError || !invitation.user) {
    console.error('admin-members: support invitation failed');
    return response(422, { error: 'Unable to send the support invitation' }, origin);
  }

  const { error: membershipError } = await callerClient.rpc('admin_create_support_membership', {
    p_user_id: invitation.user.id,
    p_reason: reason,
  });
  if (membershipError) {
    console.error('admin-members: invitation sent but membership creation failed');
    return response(500, {
      error: 'Invitation was sent, but admin access could not be provisioned. Review the admin audit log.',
    }, origin);
  }

  return response(201, { ok: true, email }, origin);
});
