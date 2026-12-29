CREATE OR REPLACE FUNCTION public.enforce_profile_account_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
  RAISE EXCEPTION 'Profile account cannot be changed';
 END IF;
 SELECT lower(btrim(u.email)) INTO NEW.email FROM auth.users u WHERE u.id = NEW.user_id;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_profile_account_email() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_profile_account_email BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_account_email();
UPDATE public.profiles p SET email = lower(btrim(u.email)) FROM auth.users u WHERE p.user_id = u.id AND p.email IS DISTINCT FROM lower(btrim(u.email));
CREATE OR REPLACE FUNCTION public.sync_profile_account_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.profiles SET email = lower(btrim(NEW.email)) WHERE user_id = NEW.id AND email IS DISTINCT FROM lower(btrim(NEW.email));
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_profile_account_email() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_profile_account_email AFTER UPDATE OF email ON auth.users FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email) EXECUTE FUNCTION public.sync_profile_account_email();

ALTER POLICY "Authenticated can insert own comments" ON public.content_comments TO authenticated WITH CHECK (
 auth.uid() = user_id AND public.current_user_can_play_premium() AND EXISTS (
 SELECT 1 FROM public.contents c WHERE c.id = content_comments.content_id AND NOT c.is_archived AND lower(btrim(c.section)) NOT IN ('gl','bl','realities','reality')));
ALTER POLICY "Public can view comments on active contents" ON public.content_comments USING (
 EXISTS (SELECT 1 FROM public.contents c WHERE c.id = content_comments.content_id AND NOT c.is_archived AND lower(btrim(c.section)) NOT IN ('gl','bl','realities','reality')));

CREATE OR REPLACE FUNCTION public.enforce_click_timestamp()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN NEW.clicked_at := statement_timestamp();
 ELSE NEW.clicked_at := OLD.clicked_at;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_click_timestamp() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_click_timestamp BEFORE INSERT OR UPDATE ON public.content_clicks FOR EACH ROW EXECUTE FUNCTION public.enforce_click_timestamp();

ALTER TABLE public.title_requests ADD COLUMN added_notified_at timestamptz;
COMMENT ON COLUMN public.title_requests.added_notified_at IS 'Server-owned durable marker: at most one availability inbox notification per request, preserved through status changes.';
UPDATE public.title_requests r SET added_notified_at = COALESCE((SELECT min(d.created_at) FROM public.direct_messages d WHERE d.recipient_id = r.user_id AND d.notification_title = 'Your wishlist title is here' AND d.body = 'Good news! "' || r.title_name || '" is now available on Queer Scenes. Watch it now.'),r.updated_at) WHERE r.status = 'added' OR EXISTS (SELECT 1 FROM public.direct_messages d WHERE d.recipient_id = r.user_id AND d.notification_title = 'Your wishlist title is here' AND d.body = 'Good news! "' || r.title_name || '" is now available on Queer Scenes. Watch it now.');
DROP TRIGGER trg_notify_title_request_added ON public.title_requests;
CREATE OR REPLACE FUNCTION public.notify_title_request_added()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sender uuid; v_slug text;
BEGIN
 IF TG_OP = 'INSERT' THEN NEW.added_notified_at := NULL; RETURN NEW; END IF;
 NEW.added_notified_at := OLD.added_notified_at;
 IF NEW.status = 'added' AND OLD.status IS DISTINCT FROM 'added' AND OLD.added_notified_at IS NULL AND NEW.user_id IS NOT NULL THEN
  v_sender := public.system_notification_sender();
  IF v_sender IS NULL THEN RETURN NEW; END IF;
  v_slug := normalize(NEW.title_name, NFD);
  v_slug := regexp_replace(v_slug, U&'[\0300-\036f]', '', 'g');
  v_slug := lower(btrim(v_slug));
  v_slug := regexp_replace(v_slug, '[^a-z0-9\s-]', '', 'g');
  v_slug := regexp_replace(v_slug, '\s+', '-', 'g');
  v_slug := btrim(regexp_replace(v_slug, '-+', '-', 'g'), '-');
  INSERT INTO public.direct_messages (sender_id, recipient_id, body, notification_title, notification_link)
  VALUES (v_sender, NEW.user_id, 'Good news! "' || NEW.title_name || '" is now available on Queer Scenes. Watch it now.', 'Your wishlist title is here', '/title/' || v_slug);
  NEW.added_notified_at := statement_timestamp();
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_title_request_added() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_notify_title_request_added BEFORE INSERT OR UPDATE ON public.title_requests FOR EACH ROW EXECUTE FUNCTION public.notify_title_request_added();