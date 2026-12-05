param(
  [Parameter(Mandatory = $true)]
  [Guid]$UserId
)

$ErrorActionPreference = 'Stop'
$container = 'supabase_db_rampflow_p2p'
$running = docker inspect --format '{{.State.Running}}' $container 2>$null
if ($LASTEXITCODE -ne 0 -or $running -ne 'true') {
  throw 'The local rampflow Supabase database container is not running.'
}

$sql = @'
DO $$
DECLARE
  v_user_id uuid := '__USER_ID__';
BEGIN
  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Unexpected database; refusing local admin bootstrap';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = v_user_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Auth user does not exist in the local database';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Create the local user profile before bootstrapping admin access';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.admin_memberships WHERE user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'This user already has an admin membership; no changes made';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.admin_memberships
    WHERE is_active AND role = 'SUPER_ADMIN'
  ) THEN
    RAISE EXCEPTION 'A local Super Admin already exists; no changes made';
  END IF;

  INSERT INTO public.admin_memberships (user_id, role, is_active)
  VALUES (v_user_id, 'SUPER_ADMIN', true);

  INSERT INTO public.audit_logs (
    actor_user_id, action, target_type, target_id, reason, after_state
  ) VALUES (
    NULL,
    'CREATE',
    'admin_memberships',
    v_user_id,
    'Local-only Super Admin bootstrap',
    jsonb_build_object('role', 'SUPER_ADMIN', 'is_active', true)
  );
END;
$$;
'@

$sql = $sql.Replace('__USER_ID__', $UserId.ToString())
$sql | docker exec -i $container psql -U postgres -d postgres -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) {
  throw 'Local Super Admin bootstrap failed; review the database error above.'
}

Write-Output 'Local Super Admin membership created. Configure TOTP before signing in.'
