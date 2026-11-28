CREATE TABLE public.admin_pin_sessions (
  user_id uuid NOT NULL,
  session_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, session_id)
);
GRANT ALL ON public.admin_pin_sessions TO service_role;
ALTER TABLE public.admin_pin_sessions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.admin_pin_verified()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin') AND EXISTS (
    SELECT 1 FROM public.admin_pin_sessions s
    WHERE s.user_id = auth.uid()
      AND s.session_id = coalesce(auth.jwt()->>'session_id', '')
      AND s.expires_at > now())
$$;
REVOKE ALL ON FUNCTION public.admin_pin_verified() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pin_verified() TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_admin_pin(_pin text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $function$
declare v_sid text := coalesce(auth.jwt()->>'session_id', '');
begin
  if not public.has_role(auth.uid(), 'admin') or v_sid = '' then return false; end if;
  if not exists (select 1 from public.admin_settings where id = 1 and pin_hash = extensions.crypt(_pin, pin_hash)) then
    return false;
  end if;
  delete from public.admin_pin_sessions where expires_at <= now();
  insert into public.admin_pin_sessions (user_id, session_id, expires_at)
  values (auth.uid(), v_sid, now() + interval '12 hours')
  on conflict (user_id, session_id) do update set expires_at = excluded.expires_at;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_profile_premium(_profile_id uuid, _is_premium boolean, _premium_plan text DEFAULT NULL::text, _premium_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id uuid, user_id uuid, email text, first_name text, last_name text, is_premium boolean, premium_plan text, premium_expires_at timestamp with time zone, created_at timestamp with time zone)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_email text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') OR NOT public.admin_pin_verified() THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  IF _profile_id IS NULL THEN
    RAISE EXCEPTION 'profile_id required';
  END IF;
  IF _is_premium THEN
    IF _premium_plan IS NULL OR _premium_plan NOT IN ('monthly', 'quarterly', 'annual', 'yearly') THEN
      RAISE EXCEPTION 'invalid premium plan';
    END IF;
    IF _premium_expires_at IS NULL OR _premium_expires_at <= now() THEN
      RAISE EXCEPTION 'a future expiration date is required';
    END IF;
  ELSE
    _premium_plan := NULL;
    _premium_expires_at := NULL;
  END IF;
  SELECT p.email INTO v_email FROM public.profiles p WHERE p.id = _profile_id;
  IF v_email IS NOT NULL THEN
    IF _is_premium THEN
      INSERT INTO public.pending_supporters (email, plan, premium_expires_at, status)
      VALUES (lower(v_email), _premium_plan, _premium_expires_at, 'pending');
    ELSE
      UPDATE public.pending_supporters ps
         SET status = 'revoked', updated_at = now()
       WHERE lower(ps.email) = lower(v_email)
         AND ps.status IN ('pending', 'paid', 'claimed');
    END IF;
  END IF;
  RETURN QUERY
  UPDATE public.profiles p
     SET is_premium = _is_premium,
         premium_plan = CASE WHEN _is_premium THEN _premium_plan ELSE NULL END,
         premium_expires_at = CASE WHEN _is_premium THEN _premium_expires_at ELSE NULL END,
         updated_at = now()
   WHERE p.id = _profile_id
   RETURNING p.id, p.user_id, p.email, p.first_name, p.last_name, p.is_premium,
             p.premium_plan, p.premium_expires_at, p.created_at;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile not found';
  END IF;
END;
$function$;