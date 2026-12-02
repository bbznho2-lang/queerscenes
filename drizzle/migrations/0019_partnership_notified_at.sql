ALTER TABLE public.partnership_requests ADD COLUMN IF NOT EXISTS notified_at timestamptz;
UPDATE public.partnership_requests SET notified_at = created_at WHERE notified_at IS NULL;