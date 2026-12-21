CREATE OR REPLACE FUNCTION public.admin_revoke_supporter_by_email(_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 v_email text := lower(btrim(_email));
 v_pending integer;
 v_profiles integer;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') OR NOT public.admin_pin_verified() THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
 END IF;
 IF v_email IS NULL OR v_email = '' OR length(v_email) > 320 OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
  RAISE EXCEPTION 'Valid email is required' USING ERRCODE = '22023';
 END IF;
 UPDATE public.pending_supporters SET status = 'revoked', updated_at = now()
 WHERE lower(btrim(email)) = v_email AND status IN ('pending','paid','claimed');
 GET DIAGNOSTICS v_pending = ROW_COUNT;
 PERFORM set_config('app.premium_update_allowed', 'on', true);
 UPDATE public.profiles SET is_premium = false, premium_plan = NULL, premium_expires_at = NULL, updated_at = now()
 WHERE lower(btrim(email)) = v_email;
 GET DIAGNOSTICS v_profiles = ROW_COUNT;
 PERFORM set_config('app.premium_update_allowed', 'off', true);
 RETURN jsonb_build_object('revoked', true, 'profiles_updated', v_profiles, 'entitlements_revoked', v_pending);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_revoke_supporter_by_email(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_supporter_by_email(text) TO authenticated;
COMMENT ON FUNCTION public.admin_revoke_supporter_by_email(text) IS 'PIN-verified manual account-wide revocation, separate from Stripe subscription-scoped cancellation. Exact normalized email matching; pending entitlements and profile access are changed atomically.';
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.claim_supporter_for_current_user()'::regprocedure) INTO definition;
 IF definition NOT LIKE '%ORDER BY premium_expires_at DESC LIMIT 1;%' THEN RAISE EXCEPTION 'Unexpected claim function; cannot safely add entitlement lock'; END IF;
 EXECUTE replace(definition, 'ORDER BY premium_expires_at DESC LIMIT 1;', 'ORDER BY premium_expires_at DESC LIMIT 1 FOR UPDATE;');
END $$;
ALTER POLICY "Read dm-media participants only" ON storage.objects TO authenticated USING (
 bucket_id = 'dm-media'
 AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid())
 AND (
  (public.has_role(auth.uid(), 'admin') AND public.admin_pin_verified())
  OR EXISTS (SELECT 1 FROM public.direct_messages dm WHERE dm.media_url = storage.objects.name AND dm.recipient_id = auth.uid())
 )
);