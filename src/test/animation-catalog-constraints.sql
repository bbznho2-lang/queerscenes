-- Read-only regression: validate the allowed values from the applied CHECKs.
-- All rows must report passed = true; no catalog entries are created.
WITH allowed AS (
  SELECT c.conname, array_agg(m.value[1]) AS values
  FROM pg_constraint c
  CROSS JOIN LATERAL regexp_matches(pg_get_constraintdef(c.oid), '''([^'']+)''', 'g') AS m(value)
  WHERE c.conrelid = 'public.contents'::regclass
    AND c.conname IN ('contents_section_check', 'contents_type_check')
  GROUP BY c.conname
), cases(conname, value, expected) AS (
  VALUES
    ('contents_section_check', 'animation-anime', true),
    ('contents_type_check', 'anime', true),
    ('contents_type_check', 'animation', true),
    ('contents_section_check', 'series', true),
    ('contents_section_check', 'filmes', true),
    ('contents_section_check', 'novelas', true),
    ('contents_section_check', 'realities', true),
    ('contents_section_check', 'exclusivos', true),
    ('contents_type_check', 'serie', true),
    ('contents_type_check', 'filme', true),
    ('contents_type_check', 'novela', true),
    ('contents_type_check', 'reality', true),
    ('contents_section_check', 'unknown-category', false),
    ('contents_type_check', 'unknown-type', false)
)
SELECT cases.conname, cases.value, COALESCE((cases.value = ANY(allowed.values)) = cases.expected, false) AS passed
FROM cases LEFT JOIN allowed USING (conname);