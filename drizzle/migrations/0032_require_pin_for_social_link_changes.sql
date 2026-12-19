ALTER POLICY "Admins can insert social links" ON public.social_links
TO authenticated
WITH CHECK (
  (SELECT public.has_role(auth.uid(), 'admin'::public.app_role))
  AND (SELECT public.admin_pin_verified())
);

ALTER POLICY "Admins can update social links" ON public.social_links
TO authenticated
USING (
  (SELECT public.has_role(auth.uid(), 'admin'::public.app_role))
  AND (SELECT public.admin_pin_verified())
)
WITH CHECK (
  (SELECT public.has_role(auth.uid(), 'admin'::public.app_role))
  AND (SELECT public.admin_pin_verified())
);

ALTER POLICY "Admins can delete social links" ON public.social_links
TO authenticated
USING (
  (SELECT public.has_role(auth.uid(), 'admin'::public.app_role))
  AND (SELECT public.admin_pin_verified())
);

COMMENT ON POLICY "Admins can update social links" ON public.social_links IS 'Changing visitor-facing destinations requires both the administrator role and a current verified dashboard PIN.';