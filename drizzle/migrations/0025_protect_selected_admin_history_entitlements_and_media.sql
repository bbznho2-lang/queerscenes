ALTER POLICY "Admins can view deletions" ON public.account_deletions TO authenticated USING ((SELECT public.has_role(auth.uid(), 'admin')) AND (SELECT public.admin_pin_verified()));

CREATE OR REPLACE FUNCTION public.protect_profile_premium_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_setting('app.premium_update_allowed', true) = 'on' OR coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_premium := false;
    NEW.premium_plan := NULL;
    NEW.premium_expires_at := NULL;
  ELSE
    NEW.is_premium := OLD.is_premium;
    NEW.premium_plan := OLD.premium_plan;
    NEW.premium_expires_at := OLD.premium_expires_at;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_profile_premium_insert BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_premium_fields();

DO $patch$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.admin_set_profile_premium(uuid,boolean,text,timestamp with time zone)'::regprocedure) INTO definition;
  IF position(E'  RETURN QUERY\n  UPDATE public.profiles' IN definition) = 0 THEN RAISE EXCEPTION 'Unexpected supporter update function'; END IF;
  definition := replace(definition, E'  RETURN QUERY\n  UPDATE public.profiles', E'  PERFORM set_config(''app.premium_update_allowed'', ''on'', true);\n  RETURN QUERY\n  UPDATE public.profiles');
  definition := replace(definition, E'  IF NOT FOUND THEN', E'  IF NOT FOUND THEN');
  definition := replace(definition, E'END;\n$function$', E'  PERFORM set_config(''app.premium_update_allowed'', ''off'', true);\nEND;\n$function$');
  EXECUTE definition;

  SELECT pg_get_functiondef('public.admin_grant_supporter_by_email(text,text,timestamp with time zone)'::regprocedure) INTO definition;
  IF position(E'  IF _profile_found THEN\n    UPDATE public.profiles' IN definition) = 0 THEN RAISE EXCEPTION 'Unexpected supporter grant function'; END IF;
  definition := replace(definition, E'  IF _profile_found THEN\n    UPDATE public.profiles', E'  IF _profile_found THEN\n    PERFORM set_config(''app.premium_update_allowed'', ''on'', true);\n    UPDATE public.profiles');
  definition := replace(definition, E'    WHERE id = _profile.id;\n  END IF;', E'    WHERE id = _profile.id;\n    PERFORM set_config(''app.premium_update_allowed'', ''off'', true);\n  END IF;');
  EXECUTE definition;
END;
$patch$;

CREATE POLICY "Private attachments cannot issue bearer links" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (bucket_id <> 'dm-media' OR NOT storage.allow_any_operation(ARRAY['object.sign', 'object.sign_many']));