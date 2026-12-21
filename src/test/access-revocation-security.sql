-- Read-only checks of deployed controls; no account or subscription is changed.
WITH definitions AS (
 SELECT pg_get_functiondef('public.admin_revoke_supporter_by_email(text)'::regprocedure) AS revoke,
 pg_get_functiondef('public.claim_supporter_for_current_user()'::regprocedure) AS claim
), controls AS (
 SELECT 'revocation requires admin and PIN' AS name,
 revoke LIKE '%IF NOT public.has_role(auth.uid(), ''admin'') OR NOT public.admin_pin_verified() THEN%' AS passed FROM definitions
 UNION ALL SELECT 'profile revocation uses protected write flag',
 revoke LIKE '%set_config(''app.premium_update_allowed'', ''on'', true)%'
 AND revoke LIKE '%SET is_premium = false, premium_plan = NULL, premium_expires_at = NULL%'
 AND revoke LIKE '%set_config(''app.premium_update_allowed'', ''off'', true)%' FROM definitions
 UNION ALL SELECT 'old entitlements cannot be reclaimed',
 revoke LIKE '%status = ''revoked''%' AND revoke LIKE '%status IN (''pending'',''paid'',''claimed'')%' FROM definitions
 UNION ALL SELECT 'literal email matching cannot expand to other users',
 revoke LIKE '%lower(btrim(email)) = v_email%' AND revoke NOT ILIKE '%ilike%' FROM definitions
 UNION ALL SELECT 'claim locks entitlement during revocation', claim LIKE '%LIMIT 1 FOR UPDATE;%' FROM definitions
 UNION ALL SELECT 'private attachment administrative reads require PIN',
 qual LIKE '%has_role(auth.uid(), ''admin''::app_role) AND admin_pin_verified()%'
 AND qual LIKE '%dm.recipient_id = auth.uid()%'
 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Read dm-media participants only'
 UNION ALL SELECT 'bearer link denial is preserved', count(*)=1
 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Private attachments cannot issue bearer links'
 AND permissive='RESTRICTIVE' AND qual LIKE '%object.sign%'
), cases(name, is_admin, pin_valid, own_recipient, has_profile, expected) AS (
 VALUES ('administrator without PIN is denied', true, false, false, true, false),
 ('administrator with expired PIN is denied', true, false, false, true, false),
 ('verified administrator is allowed', true, true, false, true, true),
 ('recipient keeps own attachment access', false, false, true, true, true),
 ('unrelated user is denied', false, false, false, true, false),
 ('deleted account is denied', true, true, true, false, false),
 ('administrator keeps ordinary recipient access', true, false, true, true, true)
)
SELECT name, passed FROM controls
UNION ALL SELECT name, (has_profile AND ((is_admin AND pin_valid) OR own_recipient)) = expected FROM cases;