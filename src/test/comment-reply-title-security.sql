-- Read-only fixtures for the deployed validation and notification predicates.
WITH fixture_comments(id, content_id, user_id) AS (VALUES
  ('parent', 'title-a', 'author'), ('other', 'title-b', 'another')),
cases(parent_id, content_id, user_id, expected_allowed, expected_recipient) AS (VALUES
  (NULL::text, 'title-a', 'buyer', true, NULL::text),
  ('parent', 'title-a', 'buyer', true, 'author'),
  ('parent', 'title-b', 'buyer', false, NULL),
  ('missing', 'title-a', 'buyer', false, NULL),
  ('parent', 'title-a', 'author', true, NULL)),
actual AS (
 SELECT cases.*,
   parent_id IS NULL OR EXISTS (SELECT 1 FROM fixture_comments p
     WHERE p.id = cases.parent_id AND p.content_id = cases.content_id) AS allowed,
   (SELECT p.user_id FROM fixture_comments p WHERE p.id = cases.parent_id
     AND p.content_id = cases.content_id AND p.user_id <> cases.user_id) AS recipient
 FROM cases)
SELECT count(*) AS cases_tested, bool_and(allowed = expected_allowed
  AND recipient IS NOT DISTINCT FROM expected_recipient) AS passed FROM actual;