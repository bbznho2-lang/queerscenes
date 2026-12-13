CREATE OR REPLACE FUNCTION public.verify_admin_pin(_pin text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT false $$;
COMMENT ON FUNCTION public.verify_admin_pin(text) IS 'DEPRECATED: source-seeded PIN verification disabled; use verify-admin-pin with the encrypted backend secret.';
COMMENT ON COLUMN public.admin_settings.pin_hash IS 'DEPRECATED: not used for administrator verification; encrypted backend secret is authoritative.';
UPDATE public.admin_pin_sessions SET expires_at = now() WHERE expires_at > now();