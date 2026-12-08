-- Read-only regression: execute this query; passed must be true.
-- Exercises the deployed ranking SQL with repeated clicks, duplicate titles, archived, old and future rows.
WITH fixture_contents(id,title,is_archived) AS (VALUES
('a','Title A',false),('a-copy',' Title A ',false),('b','Title B',false),('hidden','Hidden',true)),
fixture_clicks(content_id,user_id,clicked_at) AS (
 SELECT 'a','one',now()-interval '1 day' FROM generate_series(1,100)
 UNION ALL SELECT 'a-copy','one',now()-interval '1 day'
 UNION ALL SELECT 'b','two',now()-interval '1 day'
 UNION ALL SELECT 'b','three',now()-interval '1 day'
 UNION ALL SELECT 'a','old',now()-interval '31 days'
 UNION ALL SELECT 'a','future',now()+interval '1 day'
 UNION ALL SELECT 'hidden','four',now()-interval '1 day'
), actual AS (
WITH recent_clicks AS (
   SELECT cc.content_id, cc.user_id, lower(btrim(c.title)) AS title_key
   FROM fixture_clicks cc JOIN fixture_contents c ON c.id = cc.content_id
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
 WHERE ranked.rank <= greatest(coalesce(10,10),1) ORDER BY ranked.rank
) SELECT (SELECT jsonb_agg(jsonb_build_object('id',content_id,'rank',rank,'clicks',clicks) ORDER BY rank) FROM actual) = '[{"id":"b","rank":1,"clicks":2},{"id":"a","rank":2,"clicks":1}]'::jsonb AS passed;
