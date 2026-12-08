ALTER POLICY "Admins can view all profiles" ON public.profiles USING (public.has_role(auth.uid(), 'admin') AND public.admin_pin_verified());
ALTER POLICY "Read dm-media participants only" ON storage.objects USING (
 bucket_id = 'dm-media' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid())
 AND (public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.direct_messages dm WHERE dm.media_url = storage.objects.name AND dm.recipient_id = auth.uid()))
);