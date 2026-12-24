CREATE OR REPLACE FUNCTION public.admin_save_title_metadata(_title_id uuid, _genres jsonb DEFAULT NULL, _cast jsonb DEFAULT NULL, _replace boolean DEFAULT false, _synopsis text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE g jsonb; p jsonb; pid uuid; genre_count integer :=0; cast_count integer :=0;
BEGIN
 IF NOT (public.has_role(auth.uid(),'admin') AND public.admin_pin_verified()) THEN RAISE EXCEPTION 'Administrator and valid PIN required' USING ERRCODE='42501'; END IF;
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
 IF _cast IS NOT NULL THEN
 IF jsonb_typeof(_cast)<>'array' OR jsonb_array_length(_cast)>100 THEN RAISE EXCEPTION 'Invalid cast'; END IF;
 IF _replace OR (NOT EXISTS(SELECT 1 FROM public.title_cast WHERE title_id=_title_id) AND NOT EXISTS(SELECT 1 FROM public.contents WHERE id=_title_id AND jsonb_array_length(coalesce(cast_members,'[]'::jsonb))>0)) THEN
 DELETE FROM public.title_cast WHERE title_id=_title_id;
 FOR p IN SELECT * FROM jsonb_array_elements(_cast) ORDER BY lower(btrim(value->>'nome')) LOOP
 IF length(btrim(coalesce(p->>'nome','')))=0 OR length(p->>'nome')>200 THEN RAISE EXCEPTION 'Invalid person name'; END IF;
 IF p->>'wikidata_id' IS NOT NULL AND p->>'wikidata_id' !~ '^Q[0-9]+$' THEN RAISE EXCEPTION 'Invalid Wikidata identifier'; END IF;
 IF p->>'foto_url' IS NOT NULL AND p->>'foto_url' !~ '^https://' THEN RAISE EXCEPTION 'Invalid photo URL'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(lower(btrim(p->>'nome')),0));
 IF p->>'wikidata_id' IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p->>'wikidata_id',1)); END IF;
 IF p->>'tvmaze_id' IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p->>'tvmaze_id',2)); END IF;
 pid:=NULL;
 IF p->>'id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE id=(p->>'id')::uuid; END IF;
 IF pid IS NULL AND p->>'wikidata_id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE wikidata_id=p->>'wikidata_id'; END IF;
 IF pid IS NULL AND p->>'tvmaze_id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE tvmaze_id=(p->>'tvmaze_id')::integer; END IF;
 IF pid IS NULL THEN
 SELECT id INTO pid FROM public.people WHERE nome_normalizado=lower(btrim(p->>'nome')) AND (p->>'wikidata_id' IS NULL OR wikidata_id IS NULL OR wikidata_id=p->>'wikidata_id') AND (p->>'tvmaze_id' IS NULL OR tvmaze_id IS NULL OR tvmaze_id=(p->>'tvmaze_id')::integer) ORDER BY id LIMIT 1;
 END IF;
 IF pid IS NULL THEN
 INSERT INTO public.people(nome,foto_url,foto_autor,foto_licenca,foto_fonte,wikidata_id,tvmaze_id) VALUES(btrim(p->>'nome'),p->>'foto_url',p->>'foto_autor',p->>'foto_licenca',p->>'foto_fonte',p->>'wikidata_id',(p->>'tvmaze_id')::integer) RETURNING id INTO pid;
 ELSE
 UPDATE public.people SET wikidata_id=coalesce(wikidata_id,p->>'wikidata_id'),tvmaze_id=coalesce(tvmaze_id,(p->>'tvmaze_id')::integer) WHERE id=pid;
 IF coalesce((p->>'substituir_foto')::boolean,false) THEN UPDATE public.people SET foto_url=p->>'foto_url',foto_autor=p->>'foto_autor',foto_licenca=p->>'foto_licenca',foto_fonte=p->>'foto_fonte' WHERE id=pid; END IF;
 END IF;
 INSERT INTO public.title_cast(title_id,person_id,personagem,ordem) VALUES(_title_id,pid,left(p->>'personagem',300),coalesce((p->>'ordem')::integer,cast_count)) ON CONFLICT(title_id,person_id) DO UPDATE SET personagem=excluded.personagem,ordem=excluded.ordem;
 cast_count:=cast_count+1;
 END LOOP;
 END IF; END IF;
 IF _synopsis IS NOT NULL AND (_replace OR NOT EXISTS(SELECT 1 FROM public.contents WHERE id=_title_id AND length(btrim(coalesce(synopsis,'')))>0)) THEN UPDATE public.contents SET synopsis=left(_synopsis,20000) WHERE id=_title_id; END IF;
 RETURN jsonb_build_object('genres_saved',genre_count,'cast_saved',cast_count);
END $$;