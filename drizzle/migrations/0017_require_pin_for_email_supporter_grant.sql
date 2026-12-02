CREATE OR REPLACE FUNCTION public.admin_grant_supporter_by_email(_email text, _plan text DEFAULT 'monthly'::text, _expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _clean text;
  _profile public.profiles%ROWTYPE;
  _profile_found boolean := false;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') OR NOT public.admin_pin_verified() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  _clean := lower(trim(_email));
  IF _clean IS NULL OR _clean = '' THEN
    RAISE EXCEPTION 'Email is required';
  END IF;
  IF _plan NOT IN ('monthly', 'quarterly', 'annual', 'yearly') THEN
    RAISE EXCEPTION 'Invalid supporter plan';
  END IF;
  IF _expires_at IS NULL OR _expires_at <= now() THEN
    RAISE EXCEPTION 'A future expiration date is required';
  END IF;

  SELECT * INTO _profile FROM public.profiles WHERE lower(trim(email)) = _clean LIMIT 1;
  _profile_found := FOUND;

  UPDATE public.pending_supporters
  SET status = 'replaced', updated_at = now()
  WHERE lower(trim(email)) = _clean
    AND status IN ('pending', 'paid', 'claimed')
    AND premium_expires_at > now();

  INSERT INTO public.pending_supporters (email, plan, premium_expires_at, status, claimed_at)
  VALUES (_clean, _plan, _expires_at, CASE WHEN _profile_found THEN 'claimed' ELSE 'paid' END,
          CASE WHEN _profile_found THEN now() ELSE NULL END);

  IF _profile_found THEN
    UPDATE public.profiles
    SET is_premium = true, premium_plan = _plan, premium_expires_at = _expires_at, updated_at = now()
    WHERE id = _profile.id;
  END IF;

  RETURN jsonb_build_object('status', 'active', 'profile_linked', _profile_found, 'email', _clean);
END;
$function$;