ALTER POLICY "Admins can view pending supporters" ON public.pending_supporters TO authenticated USING (public.has_role(auth.uid(), 'admin') AND public.admin_pin_verified());

ALTER TABLE public.content_comments ADD COLUMN supporter_verified boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.content_comments.supporter_verified IS 'Server-derived supporter status at posting; legacy comments are unverified, not inferred from current membership.';
ALTER POLICY "Authenticated can insert own comments" ON public.content_comments TO authenticated WITH CHECK (auth.uid() = user_id AND public.current_user_can_play_premium());
CREATE OR REPLACE FUNCTION public.verify_comment_supporter() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.supporter_verified := EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = NEW.user_id AND p.is_premium = true AND p.premium_plan IN ('monthly','quarterly','annual','yearly') AND p.premium_expires_at > now());
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.verify_comment_supporter() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER verify_comment_supporter_before_insert BEFORE INSERT ON public.content_comments FOR EACH ROW EXECUTE FUNCTION public.verify_comment_supporter();

CREATE OR REPLACE FUNCTION public.get_top_content_ids(_limit integer DEFAULT 10)
RETURNS TABLE(content_id uuid, rank bigint, clicks bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 WITH recent_clicks AS (
   SELECT cc.content_id, cc.user_id, lower(btrim(c.title)) AS title_key
   FROM public.content_clicks cc JOIN public.contents c ON c.id = cc.content_id
   WHERE cc.clicked_at >= now() - interval '30 days' AND cc.clicked_at <= now() AND c.is_archived = false
 ), per_content AS (
   SELECT rc.content_id, rc.title_key, count(DISTINCT rc.user_id)::bigint AS clicks
   FROM recent_clicks rc GROUP BY rc.content_id, rc.title_key
 ), per_title AS (
   SELECT rc.title_key, count(DISTINCT rc.user_id)::bigint AS clicks,
    (SELECT pc.content_id FROM per_content pc WHERE pc.title_key = rc.title_key ORDER BY pc.clicks DESC, pc.content_id LIMIT 1) AS content_id
   FROM recent_clicks rc GROUP BY rc.title_key
 ), ranked AS (
   SELECT pt.content_id, pt.clicks, row_number() OVER (ORDER BY pt.clicks DESC, pt.title_key) AS rank FROM per_title pt
 ) SELECT ranked.content_id, ranked.rank, ranked.clicks FROM ranked
 WHERE ranked.rank <= greatest(coalesce(_limit,10),1) ORDER BY ranked.rank;
$$;