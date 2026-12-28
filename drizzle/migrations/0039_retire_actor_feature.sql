CREATE OR REPLACE FUNCTION public.admin_save_title_metadata(_title_id uuid, _genres jsonb DEFAULT NULL, _cast jsonb DEFAULT NULL, _replace boolean DEFAULT false, _synopsis text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE g jsonb; genre_count integer := 0;
BEGIN
 IF NOT (public.has_role(auth.uid(),'admin') AND public.admin_pin_verified()) THEN RAISE EXCEPTION 'Administrator and valid PIN required' USING ERRCODE='42501'; END IF;
 IF _cast IS NOT NULL AND _cast <> '[]'::jsonb THEN RAISE EXCEPTION 'Actor feature has been removed'; END IF;
 PERFORM 1 FROM public.contents WHERE id=_title_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Title not found'; END IF;
 IF _genres IS NOT NULL THEN
 IF jsonb_typeof(_genres)<>'array' OR jsonb_array_length(_genres)>17 THEN RAISE EXCEPTION 'Invalid genres'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(_genres) x WHERE (x->>'principal')::boolean)>1 THEN RAISE EXCEPTION 'Only one principal genre allowed'; END IF;
 IF _replace OR NOT EXISTS(SELECT 1 FROM public.title_genres WHERE title_id=_title_id) THEN
 DELETE FROM public.title_genres WHERE title_id=_title_id;
 FOR g IN SELECT * FROM jsonb_array_elements(_genres) LOOP
 INSERT INTO public.title_genres(title_id,genre_id,principal) VALUES(_title_id,(g->>'genre_id')::uuid,coalesce((g->>'principal')::boolean,false)); genre_count:=genre_count+1;
 END LOOP;
 END IF; END IF;
 IF _synopsis IS NOT NULL AND (_replace OR NOT EXISTS(SELECT 1 FROM public.contents WHERE id=_title_id AND length(btrim(coalesce(synopsis,'')))>0)) THEN UPDATE public.contents SET synopsis=left(_synopsis,20000) WHERE id=_title_id; END IF;
 RETURN jsonb_build_object('genres_saved',genre_count,'cast_saved',0);
END $$;
REVOKE ALL ON public.people, public.title_cast FROM anon, authenticated;
COMMENT ON TABLE public.people IS 'DEPRECATED: actor feature removed at owner request';
COMMENT ON TABLE public.title_cast IS 'DEPRECATED: actor feature removed at owner request';
COMMENT ON COLUMN public.contents.cast_members IS 'DEPRECATED: actor feature removed at owner request';
CREATE OR REPLACE FUNCTION public.clear_retired_cast() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$ BEGIN NEW.cast_members := '[]'::jsonb; RETURN NEW; END $$;
CREATE TRIGGER clear_retired_cast BEFORE INSERT OR UPDATE OF cast_members ON public.contents FOR EACH ROW EXECUTE FUNCTION public.clear_retired_cast();