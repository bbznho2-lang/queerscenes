CREATE OR REPLACE FUNCTION public.get_content_links(_content_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public
AS $function$
DECLARE v_links jsonb; v_legacy text; v_archived boolean;
BEGIN
  IF NOT public.current_user_can_play_premium() THEN RETURN '[]'::jsonb; END IF;
  SELECT links, player_url, is_archived INTO v_links, v_legacy, v_archived FROM public.contents WHERE id = _content_id;
  IF NOT FOUND THEN RETURN '[]'::jsonb; END IF;
  IF v_archived AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN '[]'::jsonb; END IF;
  IF v_links IS NOT NULL AND jsonb_typeof(v_links) = 'array' AND jsonb_array_length(v_links) > 0 THEN RETURN v_links; END IF;
  IF v_legacy IS NOT NULL AND length(trim(v_legacy)) > 0 THEN
    RETURN jsonb_build_array(jsonb_build_object('title', 'Watch on site', 'type', 'embed', 'url', v_legacy));
  END IF;
  RETURN '[]'::jsonb;
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_content_player_url(_content_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public
AS $function$
DECLARE v_url text; v_archived boolean;
BEGIN
  IF NOT public.current_user_can_play_premium() THEN RETURN NULL; END IF;
  SELECT player_url, is_archived INTO v_url, v_archived FROM public.contents WHERE id = _content_id;
  IF v_url IS NULL THEN RETURN NULL; END IF;
  IF v_archived AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN NULL; END IF;
  RETURN v_url;
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_episode_links(_episode_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public
AS $function$
DECLARE v_links jsonb; v_legacy text; v_archived boolean;
BEGIN
  IF NOT public.current_user_can_play_premium() THEN RETURN '[]'::jsonb; END IF;
  SELECT e.links, e.player_url, c.is_archived INTO v_links, v_legacy, v_archived
  FROM public.episodes e JOIN public.contents c ON c.id = e.content_id WHERE e.id = _episode_id;
  IF NOT FOUND OR (v_links IS NULL AND v_legacy IS NULL) THEN RETURN '[]'::jsonb; END IF;
  IF v_archived AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN '[]'::jsonb; END IF;
  IF v_links IS NOT NULL AND jsonb_typeof(v_links) = 'array' AND jsonb_array_length(v_links) > 0 THEN RETURN v_links; END IF;
  IF v_legacy IS NOT NULL AND length(trim(v_legacy)) > 0 THEN
    RETURN jsonb_build_array(jsonb_build_object('title', 'Watch on site', 'type', 'embed', 'url', v_legacy));
  END IF;
  RETURN '[]'::jsonb;
END;
$function$;
CREATE OR REPLACE FUNCTION public.get_episode_player_url(_episode_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public
AS $function$
DECLARE v_url text; v_archived boolean;
BEGIN
  IF NOT public.current_user_can_play_premium() THEN RETURN NULL; END IF;
  SELECT e.player_url, c.is_archived INTO v_url, v_archived
  FROM public.episodes e JOIN public.contents c ON c.id = e.content_id WHERE e.id = _episode_id;
  IF v_url IS NULL THEN RETURN NULL; END IF;
  IF v_archived AND NOT public.has_role(auth.uid(), 'admin') THEN RETURN NULL; END IF;
  RETURN v_url;
END;
$function$;