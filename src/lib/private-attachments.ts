type Attachment = { id: string; media_url: string | null };
type Download = (path: string) => Promise<{ data: Blob | null; error: unknown }>;

// Object URLs are local downloaded copies, not reusable server capabilities.
export class PrivateAttachmentCache {
  private generation = 0;
  private files = new Map<string, { path: string; url: string }>();
  constructor(private download: Download) {}

  clear() {
    this.generation++;
    for (const file of this.files.values()) URL.revokeObjectURL(file.url);
    this.files.clear();
  }

  async refresh(messages: Attachment[]): Promise<Record<string, string> | null> {
    const generation = ++this.generation;
    const entries = await Promise.all(messages.filter(m => m.media_url).map(async m => {
      try {
        const result = await this.download(m.media_url!);
        return { id: m.id, path: m.media_url!, blob: result.error ? null : result.data };
      } catch {
        return { id: m.id, path: m.media_url!, blob: null };
      }
    }));
    if (generation !== this.generation) return null;
    const next = new Map<string, { path: string; url: string }>();
    for (const entry of entries) {
      if (!entry.blob) continue;
      const current = this.files.get(entry.id);
      next.set(entry.id, current?.path === entry.path ? current : {
        path: entry.path, url: URL.createObjectURL(entry.blob),
      });
    }
    for (const [id, file] of this.files) {
      if (next.get(id)?.url !== file.url) URL.revokeObjectURL(file.url);
    }
    this.files = next;
    return Object.fromEntries([...next].map(([id, file]) => [id, file.url]));
  }
}