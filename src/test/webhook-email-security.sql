-- Real PostgreSQL pattern semantics, without altering customer data.
WITH cases(email, pattern, expected) AS (VALUES
 ('buyerXname@example.com', E'buyer\\_name@example.com', false),
 ('buyer_name@example.com', E'buyer\\_name@example.com', true),
 ('buyer-anything-name@example.com', E'buyer\\%name@example.com', false),
 ('buyer%name@example.com', E'buyer\\%name@example.com', true),
 ('BUYER@EXAMPLE.COM', 'buyer@example.com', true),
 (E'buyer\\name@example.com', E'buyer\\\\name@example.com', true))
SELECT count(*) AS cases_tested, bool_and((email ILIKE pattern) = expected) AS passed FROM cases;