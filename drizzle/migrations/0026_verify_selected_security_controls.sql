COMMENT ON FUNCTION public.protect_profile_premium_fields() IS 'Premium writes require service-role authority or app.premium_update_allowed set inside server-verified grant or claim functions; direct authenticated inserts and updates cannot elevate access.';
CREATE TEMP TABLE security_profile_fixture (id integer, is_premium boolean, premium_plan text, premium_expires_at timestamptz, first_name text) ON COMMIT DROP;
CREATE TRIGGER guard_fixture BEFORE INSERT OR UPDATE ON security_profile_fixture FOR EACH ROW EXECUTE FUNCTION public.protect_profile_premium_fields();
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"97109920-d00e-4242-8374-6d774914bd26"}', true);
INSERT INTO security_profile_fixture VALUES (1, true, 'annual', now() + interval '1 year', 'Admin');
DO $$ BEGIN IF EXISTS (SELECT 1 FROM security_profile_fixture WHERE is_premium OR premium_plan IS NOT NULL OR premium_expires_at IS NOT NULL) THEN RAISE EXCEPTION 'Direct insert elevated access'; END IF; END $$;
UPDATE security_profile_fixture SET is_premium=true, premium_plan='annual', premium_expires_at=now()+interval '1 year', first_name='Updated';
DO $$ BEGIN IF EXISTS (SELECT 1 FROM security_profile_fixture WHERE is_premium OR first_name <> 'Updated') THEN RAISE EXCEPTION 'Direct update elevated access or blocked ordinary edits'; END IF; END $$;
SELECT set_config('app.premium_update_allowed', 'on', true);
UPDATE security_profile_fixture SET is_premium=true, premium_plan='annual', premium_expires_at=now()+interval '1 year';
SELECT set_config('app.premium_update_allowed', 'off', true);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM security_profile_fixture WHERE is_premium AND premium_plan='annual' AND premium_expires_at > now()) THEN RAISE EXCEPTION 'Verified grant flag no longer works'; END IF; END $$;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
UPDATE security_profile_fixture SET is_premium=false, premium_plan=NULL, premium_expires_at=NULL;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM security_profile_fixture WHERE is_premium) THEN RAISE EXCEPTION 'Stripe service writes no longer work'; END IF; END $$;
DO $$ DECLARE policy text; definition text; BEGIN
SELECT qual INTO policy FROM pg_policies WHERE schemaname='public' AND tablename='account_deletions' AND policyname='Admins can view deletions';
IF policy IS NULL OR policy NOT LIKE '%SELECT has_role%' OR policy NOT LIKE '%SELECT admin_pin_verified%' THEN RAISE EXCEPTION 'Deleted history must require role and PIN'; END IF;
FOR definition IN SELECT pg_get_functiondef(oid) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('admin_set_profile_premium','admin_grant_supporter_by_email') LOOP
IF definition NOT LIKE '%admin_pin_verified()%' OR definition NOT LIKE '%premium_update_allowed%' THEN RAISE EXCEPTION 'Verified grant path is not protected'; END IF; END LOOP;
SELECT qual INTO policy FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Private attachments cannot issue bearer links' AND permissive='RESTRICTIVE';
IF policy IS NULL OR policy NOT LIKE '%object.sign%' OR policy NOT LIKE '%object.sign_many%' THEN RAISE EXCEPTION 'Private media signing must be denied'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{}', true);