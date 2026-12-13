CREATE OR REPLACE FUNCTION public.validate_comment_reply_title()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.content_comments p WHERE p.id = NEW.parent_id AND p.content_id = NEW.content_id
  ) THEN
    RAISE EXCEPTION 'Reply must belong to the same title' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER validate_comment_reply_title_before_insert BEFORE INSERT ON public.content_comments FOR EACH ROW EXECUTE FUNCTION public.validate_comment_reply_title();
CREATE OR REPLACE FUNCTION public.notify_on_content_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
 v_sender uuid;
 v_title text;
 v_parent_author uuid;
 v_snippet text;
BEGIN
 v_sender := public.system_notification_sender();
 IF v_sender IS NULL THEN RETURN NEW; END IF;
 SELECT title INTO v_title FROM public.contents WHERE id = NEW.content_id;
 v_title := COALESCE(v_title, 'a title');
 v_snippet := left(NEW.body, 180);
 IF NEW.parent_id IS NOT NULL THEN
   SELECT user_id INTO v_parent_author FROM public.content_comments
   WHERE id = NEW.parent_id AND content_id = NEW.content_id;
   IF v_parent_author IS NOT NULL AND v_parent_author <> NEW.user_id THEN
     INSERT INTO public.direct_messages (sender_id, recipient_id, body)
     VALUES (v_sender, v_parent_author,
       '💬 ' || NEW.author_name || ' replied to your comment on "' || v_title || '":' || E'\n\n' || v_snippet);
   END IF;
 END IF;
 INSERT INTO public.direct_messages (sender_id, recipient_id, body)
 SELECT v_sender, ur.user_id,
 '💬 New comment on "' || v_title || '" by ' || NEW.author_name || ':' || E'\n\n' || v_snippet
 FROM public.user_roles ur WHERE ur.role = 'admin'::app_role AND ur.user_id <> NEW.user_id;
 RETURN NEW;
END;
$function$;