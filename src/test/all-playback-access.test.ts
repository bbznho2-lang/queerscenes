import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

describe.skipIf(!url || !key)("all playback links require active access", () => {
  const anon = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  let contentId: string;
  let episodeId: string;
  beforeAll(async () => {
    // Real public metadata only: these checks never create or modify records.
    const content = await anon.from("contents").select("id").eq("is_archived", false).limit(1);
    expect(content.error).toBeNull();
    expect(content.data?.length).toBe(1);
    contentId = content.data![0].id;
    const episode = await anon.from("episodes").select("id").limit(1);
    expect(episode.error).toBeNull();
    expect(episode.data?.length).toBe(1);
    episodeId = episode.data![0].id;
  });
  it("denies title link lists to visitors", async () => {
    const { data, error } = await anon.rpc("get_content_links", { _content_id: contentId });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
  it("denies title legacy URLs to visitors", async () => {
    const { data, error } = await anon.rpc("get_content_player_url", { _content_id: contentId });
    expect(error).toBeNull();
    expect(data).toBeNull();
  });
  it("denies episode link lists to visitors", async () => {
    const { data, error } = await anon.rpc("get_episode_links", { _episode_id: episodeId });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
  it("denies episode legacy URLs to visitors", async () => {
    const { data, error } = await anon.rpc("get_episode_player_url", { _episode_id: episodeId });
    expect(error).toBeNull();
    expect(data).toBeNull();
  });
});