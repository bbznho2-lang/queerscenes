ALTER TABLE public.title_requests ADD COLUMN admin_hidden boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.validate_new_title_request_state()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 NEW.status := 'pending';
 NEW.admin_reply := NULL;
 NEW.admin_hidden := false;
 RETURN NEW;
END;
$$;
DROP POLICY "Admins can delete requests" ON public.title_requests;
REVOKE DELETE ON public.title_requests FROM authenticated;
COMMENT ON COLUMN public.title_requests.admin_hidden IS 'Admin queue visibility only; public wishlist includes hidden requests.';