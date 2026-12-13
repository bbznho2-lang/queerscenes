ALTER POLICY "Users read own subtitle requests" ON public.subtitle_requests TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND (SELECT public.current_user_can_play_premium())
  AND (
    NOT (SELECT public.has_role(auth.uid(), 'admin'::public.app_role))
    OR (SELECT public.admin_pin_verified())
  )
);
COMMENT ON POLICY "Users read own subtitle requests" ON public.subtitle_requests IS 'Owner reads require current active access; administrators must verify their session PIN even when reading their own requests. Historical requests and completion notifications are retained.';