-- Read-only regression against both deployed SELECT policies, using fictitious
-- callers and requests. No account, role, request or subscription is changed.
-- Every case must report passed=true.
WITH policies AS (
  SELECT string_agg('(' || qual || ')', ' OR ') AS expression
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'subtitle_requests'
    AND cmd = 'SELECT' AND 'authenticated' = ANY(roles)
), substituted AS (
  SELECT replace(replace(replace(replace(replace(expression,
    'has_role(auth.uid(), ''admin''::app_role)', 'f.is_admin'),
    'current_user_can_play_premium()', 'f.active_access'),
    'admin_pin_verified()', 'f.pin_verified'),
    'auth.uid()', 'f.actor_id'), 'user_id', 'f.owner_id') AS expression
  FROM policies
), evaluated AS (
  SELECT query_to_xml(format($test$
    SELECT case_name, ((%s) IS TRUE) = expected AS passed
    FROM (VALUES
      ('active owner', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, true, false, false, true),
      ('revoked owner', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, false, false, false, false),
      ('expired owner', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, false, false, false, false),
      ('other supporter', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, true, false, false, false),
      ('signed out', '00000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, false, false, false, false),
      ('admin own without PIN', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, true, true, false, false),
      ('admin other without PIN', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, true, true, false, false),
      ('verified admin', '00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000002'::uuid, true, true, true, true)
    ) AS f(case_name, owner_id, actor_id, active_access, is_admin, pin_verified, expected)
  $test$, expression), true, false, '') AS result
  FROM substituted
)
SELECT result FROM evaluated;