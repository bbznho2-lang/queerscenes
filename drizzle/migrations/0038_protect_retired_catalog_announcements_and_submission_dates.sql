ALTER POLICY "Public can view active contents" ON public.contents USING (is_archived = false AND lower(btrim(section)) NOT IN ('gl','bl'));
ALTER POLICY "Anyone can view featured episodes" ON public.featured_episodes USING (
 (content_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.contents c WHERE c.id = featured_episodes.content_id AND NOT c.is_archived AND lower(btrim(c.section)) NOT IN ('gl','bl')))
 OR (episode_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.episodes e JOIN public.contents c ON c.id=e.content_id WHERE e.id=featured_episodes.episode_id AND NOT c.is_archived AND lower(btrim(c.section)) NOT IN ('gl','bl')))
);
ALTER POLICY "Public can read active paywall customizations" ON public.paywall_customizations USING (EXISTS (SELECT 1 FROM public.contents c WHERE c.id=paywall_customizations.content_id AND NOT c.is_archived AND lower(btrim(c.section)) NOT IN ('gl','bl')));
ALTER POLICY "Admins can insert site notes" ON public.site_notes WITH CHECK (public.has_role(auth.uid(),'admin') AND (SELECT public.admin_pin_verified()));
ALTER POLICY "Admins can update site notes" ON public.site_notes USING (public.has_role(auth.uid(),'admin') AND (SELECT public.admin_pin_verified())) WITH CHECK (public.has_role(auth.uid(),'admin') AND (SELECT public.admin_pin_verified()));
ALTER POLICY "Admins can delete site notes" ON public.site_notes USING (public.has_role(auth.uid(),'admin') AND (SELECT public.admin_pin_verified()));
CREATE OR REPLACE FUNCTION public.enforce_record_created_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.created_at := statement_timestamp();
 ELSE
  NEW.created_at := OLD.created_at;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_comment_created_at BEFORE INSERT ON public.content_comments FOR EACH ROW EXECUTE FUNCTION public.enforce_record_created_at();
CREATE TRIGGER enforce_title_request_created_at BEFORE INSERT ON public.title_requests FOR EACH ROW EXECUTE FUNCTION public.enforce_record_created_at();
CREATE TRIGGER enforce_partnership_created_at BEFORE INSERT ON public.partnership_requests FOR EACH ROW EXECUTE FUNCTION public.enforce_record_created_at();
CREATE TRIGGER enforce_profile_created_at BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_record_created_at();