import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PrivateAttachmentCache } from "@/lib/private-attachments";

export function usePrivateAttachments(open: boolean, userId: string, isAdmin: boolean) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const active = useRef(false);
  const cache = useRef(new PrivateAttachmentCache(path =>
    supabase.storage.from("dm-media").download(path, {}, { cache: "no-store" })));
  useEffect(() => {
    active.current = open;
    cache.current.clear();
    setUrls({});
    return () => {
      active.current = false;
      cache.current.clear();
    };
  }, [open, userId, isAdmin]);

  const refresh = useCallback(async (messages: { id: string; media_url: string | null }[]) => {
    if (!active.current) return;
    const next = await cache.current.refresh(messages);
    if (next && active.current) setUrls(next);
  }, []);
  return { urls, refresh };
}