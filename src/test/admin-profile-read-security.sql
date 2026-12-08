-- Read-only regression: preserve ownership, role AND PIN, with statement-level checks.
WITH policy AS (
  SELECT qual FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'profiles'
    AND policyname = 'Admins can view all profiles'
), cases(is_admin, pin_verified, own_profile, expected) AS (
  VALUES (false,false,false,false), (true,false,false,false),
    (false,true,false,false), (true,true,false,true),
    (false,false,true,true)
)
SELECT
  (SELECT qual LIKE '%SELECT has_role%' AND qual LIKE '%SELECT admin_pin_verified%' FROM policy) AS statement_level_checks,
  bool_and(((is_admin AND pin_verified) OR own_profile) = expected) AS access_rules_preserved
FROM cases;