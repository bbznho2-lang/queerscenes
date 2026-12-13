-- Read-only checks: no account, entitlement or catalog row is changed.
-- All four production functions must guard every title, not just Premium flags.
SELECT proname,
  1 / CASE WHEN prosrc ~ 'BEGIN\s+IF NOT public.current_user_can_play_premium\(\)'
    AND prosrc NOT LIKE '%v_premium%'
    AND prosrc NOT LIKE '%v_ep_premium%'
    AND prosrc NOT LIKE '%v_content_premium%'
    THEN 1 ELSE 0 END AS passed
FROM pg_proc p JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND proname IN
  ('get_content_links', 'get_content_player_url', 'get_episode_links', 'get_episode_player_url');

-- A synthetic account identifier without an entitlement receives no links.
WITH ctx AS MATERIALIZED (
  SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true) AS claims
), title AS MATERIALIZED (SELECT id FROM public.contents WHERE NOT is_archived LIMIT 1),
episode AS MATERIALIZED (SELECT id FROM public.episodes LIMIT 1)
SELECT 1 / CASE WHEN NOT public.current_user_can_play_premium()
  AND public.get_content_links(title.id) = '[]'::jsonb
  AND public.get_content_player_url(title.id) IS NULL
  AND public.get_episode_links(episode.id) = '[]'::jsonb
  AND public.get_episode_player_url(episode.id) IS NULL
  THEN 1 ELSE 0 END AS inactive_access_passed
FROM ctx, title, episode WHERE ctx.claims IS NOT NULL;

-- Compare authorized results against stored values without printing any URLs.
WITH identity AS MATERIALIZED (
  SELECT user_id FROM public.profiles WHERE is_premium
    AND premium_plan IN ('monthly', 'quarterly', 'annual', 'yearly')
    AND premium_expires_at > now() LIMIT 1
), ctx AS MATERIALIZED (
  SELECT set_config('request.jwt.claims', jsonb_build_object('sub',user_id,'role','authenticated')::text,true) AS claims FROM identity
), title AS MATERIALIZED (
  SELECT id, links, player_url FROM public.contents
  WHERE NOT is_archived AND jsonb_typeof(links) = 'array' AND jsonb_array_length(links) > 0 LIMIT 1
), episode AS MATERIALIZED (
  SELECT e.id, e.links, e.player_url FROM public.episodes e JOIN public.contents c ON c.id=e.content_id
  WHERE NOT c.is_archived AND jsonb_typeof(e.links) = 'array' AND jsonb_array_length(e.links) > 0 LIMIT 1
)
SELECT 1 / CASE WHEN public.current_user_can_play_premium()
  AND public.get_content_links(title.id) = title.links
  AND public.get_content_player_url(title.id) IS NOT DISTINCT FROM title.player_url
  AND public.get_episode_links(episode.id) = episode.links
  AND public.get_episode_player_url(episode.id) IS NOT DISTINCT FROM episode.player_url
  THEN 1 ELSE 0 END AS active_access_passed
FROM ctx, title, episode WHERE ctx.claims IS NOT NULL;