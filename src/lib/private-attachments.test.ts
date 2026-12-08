import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrivateAttachmentCache } from "./private-attachments";

describe("authenticated private attachments", () => {
  beforeEach(() => {
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:local-file"), revokeObjectURL: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());
  const messages = [{ id: "message", media_url: "admin/file.txt" }];

  it("downloads with current authorization rather than issuing a bearer link", async () => {
    const download = vi.fn(async () => ({ data: new Blob(["private file"]), error: null }));
    const cache = new PrivateAttachmentCache(download);
    expect(await cache.refresh(messages)).toEqual({ message: "blob:local-file" });
    expect(download).toHaveBeenCalledWith("admin/file.txt");
  });
  it("revokes the local URL when the server denies access", async () => {
    const download = vi.fn().mockResolvedValueOnce({ data: new Blob(["private"]), error: null })
      .mockResolvedValueOnce({ data: null, error: new Error("denied") });
    const cache = new PrivateAttachmentCache(download);
    await cache.refresh(messages);
    expect(await cache.refresh(messages)).toEqual({});
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local-file");
  });
  it("does not restart authorized playback on revalidation", async () => {
    const cache = new PrivateAttachmentCache(async () => ({ data: new Blob(["private"]), error: null }));
    await cache.refresh(messages);
    await cache.refresh(messages);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });
  it("discards downloads that finish after closing or changing accounts", async () => {
    let finish!: (value: { data: Blob; error: null }) => void;
    const cache = new PrivateAttachmentCache(() => new Promise(resolve => { finish = resolve; }));
    const pending = cache.refresh(messages);
    cache.clear();
    finish({ data: new Blob(["private"]), error: null });
    expect(await pending).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});