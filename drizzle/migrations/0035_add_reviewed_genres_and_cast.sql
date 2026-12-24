CREATE TABLE public.genres (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome_pt text NOT NULL UNIQUE);
CREATE TABLE public.people (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text NOT NULL, foto_url text, foto_autor text, foto_licenca text, foto_fonte text, wikidata_id text UNIQUE, tvmaze_id integer UNIQUE, nome_normalizado text GENERATED ALWAYS AS (lower(btrim(nome))) STORED);
CREATE INDEX people_nome_idx ON public.people(nome_normalizado);
CREATE TABLE public.title_genres (title_id uuid NOT NULL REFERENCES public.contents(id) ON DELETE CASCADE, genre_id uuid NOT NULL REFERENCES public.genres(id), principal boolean NOT NULL DEFAULT false, PRIMARY KEY(title_id,genre_id));
CREATE INDEX title_genres_genre_idx ON public.title_genres(genre_id,title_id);
CREATE UNIQUE INDEX title_genres_one_principal ON public.title_genres(title_id) WHERE principal;
CREATE TABLE public.title_cast (title_id uuid NOT NULL REFERENCES public.contents(id) ON DELETE CASCADE, person_id uuid NOT NULL REFERENCES public.people(id), personagem text, ordem integer NOT NULL DEFAULT 0, PRIMARY KEY(title_id,person_id));
CREATE INDEX title_cast_person_idx ON public.title_cast(person_id,title_id);
GRANT SELECT ON public.genres,public.people,public.title_genres,public.title_cast TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.genres,public.people,public.title_genres,public.title_cast TO authenticated;
GRANT ALL ON public.genres,public.people,public.title_genres,public.title_cast TO service_role;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.title_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.title_cast ENABLE ROW LEVEL SECURITY;
CREATE POLICY genres_public_read ON public.genres FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY people_public_read ON public.people FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY title_genres_public_read ON public.title_genres FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.contents c WHERE c.id=title_id));
CREATE POLICY title_cast_public_read ON public.title_cast FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.contents c WHERE c.id=title_id));
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['genres','people','title_genres','title_cast'] LOOP
 EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), ''admin'')) AND (select public.admin_pin_verified()))',t||'_admin_insert',t);
 EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), ''admin'')) AND (select public.admin_pin_verified())) WITH CHECK ((select public.has_role((select auth.uid()), ''admin'')) AND (select public.admin_pin_verified()))',t||'_admin_update',t);
 EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), ''admin'')) AND (select public.admin_pin_verified()))',t||'_admin_delete',t);
END LOOP; END $$;
INSERT INTO public.genres(nome_pt) VALUES ('Drama'),('Romance'),('Comédia'),('Suspense'),('Terror'),('Ação'),('Aventura'),('Fantasia'),('Ficção científica'),('Documentário'),('Animação'),('Anime'),('Musical'),('Histórico'),('Crime'),('Coming of age'),('Família');
CREATE FUNCTION public.admin_save_title_metadata(_title_id uuid, _genres jsonb DEFAULT NULL, _cast jsonb DEFAULT NULL, _replace boolean DEFAULT false, _synopsis text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE g jsonb; p jsonb; pid uuid; existing public.people%ROWTYPE; genre_count integer :=0; cast_count integer :=0;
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
 FOR p IN SELECT * FROM jsonb_array_elements(_cast) LOOP
 IF length(btrim(coalesce(p->>'nome','')))=0 OR length(p->>'nome')>200 THEN RAISE EXCEPTION 'Invalid person name'; END IF;
 IF p->>'wikidata_id' IS NOT NULL AND p->>'wikidata_id' !~ '^Q[0-9]+$' THEN RAISE EXCEPTION 'Invalid Wikidata identifier'; END IF;
 IF p->>'foto_url' IS NOT NULL AND p->>'foto_url' !~ '^https://' THEN RAISE EXCEPTION 'Invalid photo URL'; END IF;
 pid:=NULL;
 IF p->>'id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE id=(p->>'id')::uuid; END IF;
 IF pid IS NULL AND p->>'wikidata_id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE wikidata_id=p->>'wikidata_id'; END IF;
 IF pid IS NULL AND p->>'tvmaze_id' IS NOT NULL THEN SELECT id INTO pid FROM public.people WHERE tvmaze_id=(p->>'tvmaze_id')::integer; END IF;
 IF pid IS NULL AND p->>'wikidata_id' IS NULL AND p->>'tvmaze_id' IS NULL THEN SELECT id INTO pid FROM public.people WHERE nome_normalizado=lower(btrim(p->>'nome')) ORDER BY id LIMIT 1; END IF;
 IF pid IS NULL THEN
 INSERT INTO public.people(nome,foto_url,foto_autor,foto_licenca,foto_fonte,wikidata_id,tvmaze_id) VALUES(btrim(p->>'nome'),p->>'foto_url',p->>'foto_autor',p->>'foto_licenca',p->>'foto_fonte',p->>'wikidata_id',(p->>'tvmaze_id')::integer) RETURNING id INTO pid;
 END IF;
 INSERT INTO public.title_cast(title_id,person_id,personagem,ordem) VALUES(_title_id,pid,left(p->>'personagem',300),coalesce((p->>'ordem')::integer,cast_count)) ON CONFLICT(title_id,person_id) DO UPDATE SET personagem=excluded.personagem,ordem=excluded.ordem;
 cast_count:=cast_count+1;
 END LOOP;
 END IF; END IF;
 IF _synopsis IS NOT NULL AND (_replace OR NOT EXISTS(SELECT 1 FROM public.contents WHERE id=_title_id AND length(btrim(coalesce(synopsis,'')))>0)) THEN UPDATE public.contents SET synopsis=left(_synopsis,20000) WHERE id=_title_id; END IF;
 RETURN jsonb_build_object('genres_saved',genre_count,'cast_saved',cast_count);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_save_title_metadata(uuid,jsonb,jsonb,boolean,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.admin_save_title_metadata(uuid,jsonb,jsonb,boolean,text) TO authenticated;