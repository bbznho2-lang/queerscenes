DO $migration$
DECLARE p record; gate text := '(SELECT public.admin_pin_verified())';
BEGIN
  FOR p IN SELECT * FROM pg_policies WHERE schemaname = 'public'
    AND tablename IN ('referral_events','supporter_events','subtitle_requests','canceled_subscriptions','support_messages','support_chats','chat_messages','partnership_requests','title_requests','content_clicks','user_roles')
    AND (coalesce(qual,'') || coalesce(with_check,'')) LIKE '%has_role(%'
  LOOP
    IF p.qual IS NOT NULL AND p.with_check IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated USING ((%s) AND %s) WITH CHECK ((%s) AND %s)', p.policyname, p.tablename, p.qual, gate, p.with_check, gate);
    ELSIF p.cmd = 'ALL' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated USING ((%s) AND %s) WITH CHECK ((%s) AND %s)', p.policyname, p.tablename, p.qual, gate, p.qual, gate);
    ELSIF p.qual IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated USING ((%s) AND %s)', p.policyname, p.tablename, p.qual, gate);
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated WITH CHECK ((%s) AND %s)', p.policyname, p.tablename, p.with_check, gate);
    END IF;
  END LOOP;
END
$migration$;
ALTER POLICY "Anyone can log referral clicks" ON public.referral_events TO anon, authenticated WITH CHECK (
  event_type = 'click' AND amount_cents IS NULL AND currency IS NULL
  AND email IS NULL AND user_id IS NULL
  AND ref_code ~ '^[a-z0-9_-]{1,60}$'
  AND visitor_id IS NOT NULL AND length(visitor_id) BETWEEN 1 AND 100
  AND created_at BETWEEN now() - interval '5 minutes' AND now() + interval '1 minute'
  AND jsonb_typeof(metadata) = 'object' AND octet_length(metadata::text) <= 4096
  AND (metadata - ARRAY['landing_path','returning','referrer']::text[]) = '{}'::jsonb
);
COMMENT ON POLICY "Anyone can log referral clicks" ON public.referral_events IS 'Public attribution clicks only: no identities, payment fields, arbitrary metadata or forged historical timestamps. Verified payment events remain service-only.';