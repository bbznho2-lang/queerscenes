import { useEffect, useMemo, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isRetiredCatalogSection } from "@/lib/catalog-sections";
import { loadAllPages } from "@/lib/load-all-pages";
import { nextFeaturedPosition, reorderFeatured } from "@/lib/featured-order";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Sparkles, Trash2, GripVertical, Plus, Film, Tv } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useReleaseDrag } from "@/hooks/useReleaseDrag";

interface EpisodeRow {
  id: string;
  title: string;
  season: number;
  episode_number: number;
  content_id: string;
  content_title?: string;
}

interface ContentRow {
  id: string;
  title: string;
  type: string;
}

interface FeaturedRow {
  id: string;
  episode_id: string | null;
  content_id: string | null;
  position: number;
  episode?: EpisodeRow | null;
  content?: ContentRow | null;
}

const FeaturedEpisodesAdmin = ({ onChanged }: { onChanged?: () => void }) => {
  const [featured, setFeatured] = useState<FeaturedRow[]>([]);
  const [allEpisodes, setAllEpisodes] = useState<EpisodeRow[]>([]);
  const [allContents, setAllContents] = useState<ContentRow[]>([]);
  const [search, setSearch] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const mutationPending = useRef(false);
  const loadRevision = useRef(0);
  const featuredRef = useRef<FeaturedRow[]>([]);
  const dbPositions = useRef(new Map<string, number>());
  const dragRef = useRef<{ id: string; index: number } | null>(null);

  featuredRef.current = featured;

  const load = async () => {
    const revision = ++loadRevision.current;
    try {
    const [ep, ct, feat] = await Promise.all([
      loadAllPages((from, to) => supabase.from("episodes").select("id, title, season, episode_number, content_id").order("id").range(from, to)),
      loadAllPages((from, to) => supabase.from("contents").select("id, title, type, section").eq("is_archived", false).order("id").range(from, to)),
      loadAllPages((from, to) => supabase.from("featured_episodes").select("*").order("position", { ascending: true }).order("created_at", { ascending: false }).order("id").range(from, to)),
    ]);
    if (revision !== loadRevision.current) return;
    const visible = (ct || []).filter(c => !isRetiredCatalogSection(c.section));
    const cMap = new Map(visible.map((c: any) => [c.id, c]));
    const eps: EpisodeRow[] = (ep || []).filter(e => cMap.has(e.content_id)).map((e: any) => ({
      ...e,
      content_title: (cMap.get(e.content_id) as any)?.title || "Unknown",
    }));
    const eMap = new Map(eps.map((e) => [e.id, e]));
    setAllEpisodes(eps);
    setAllContents(visible as ContentRow[]);
    setFeatured(
      (feat || []).map((f: any) => ({
        ...f,
        episode: f.episode_id ? eMap.get(f.episode_id) || null : null,
        content: f.content_id ? (cMap.get(f.content_id) as any) || null : null,
      })),
    );
    dbPositions.current = new Map((feat || []).map((f: any) => [f.id, f.position]));
    } catch (error) {
      if (revision === loadRevision.current) toast.error(error instanceof Error ? error.message : "Could not load Recent Updates");
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !mutationPending.current && !pointerDragging.current && !dragRef.current) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const featuredEpIds = useMemo(() => new Set(featured.map((f) => f.episode_id).filter(Boolean) as string[]), [featured]);
  const featuredContentIds = useMemo(() => new Set(featured.map((f) => f.content_id).filter(Boolean) as string[]), [featured]);

  const results = useMemo(() => {
    const raw = search.trim();
    if (!raw) return { episodes: [] as EpisodeRow[], contents: [] as ContentRow[] };

    const norm = (s: string) =>
      (s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

    let rest = norm(raw);

    // Season: "s2", "season 2", "t2"
    let wantedSeason: number | null = null;
    const seasonMatch = rest.match(/\b(?:season|temporada|s|t)\s*(\d{1,3})\b/);
    if (seasonMatch) {
      wantedSeason = parseInt(seasonMatch[1], 10);
      rest = rest.replace(seasonMatch[0], " ");
    }

    // Episode: "ep 33", "e33", "episode 33", "x33"
    let wantedEpisode: number | null = null;
    const epMatch = rest.match(/\b(?:episode|episodio|epis|ep|e|x)\s*(\d{1,4})\b/);
    if (epMatch) {
      wantedEpisode = parseInt(epMatch[1], 10);
      rest = rest.replace(epMatch[0], " ");
    } else {
      const bare = rest.match(/\b(\d{1,4})\b/);
      if (bare && rest.replace(bare[0], " ").trim().length > 0) {
        wantedEpisode = parseInt(bare[1], 10);
        rest = rest.replace(bare[0], " ");
      }
    }

    const terms = rest.split(/\s+/).map((t) => t.trim()).filter(Boolean);
    const matchesTerms = (...fields: string[]) => {
      if (terms.length === 0) return true;
      const hay = fields.map(norm).join(" ");
      return terms.every((t) => hay.includes(t));
    };

    const episodes = allEpisodes
      .filter((e) => !featuredEpIds.has(e.id))
      .filter((e) => {
        const textOk = matchesTerms(e.content_title || "", e.title);
        const seasonOk = wantedSeason === null || e.season === wantedSeason;
        const episodeOk = wantedEpisode === null || e.episode_number === wantedEpisode;
        return textOk && seasonOk && episodeOk;
      })
      .sort((a, b) => {
        const at = (a.content_title || "").localeCompare(b.content_title || "");
        if (at !== 0) return at;
        if (a.season !== b.season) return a.season - b.season;
        return a.episode_number - b.episode_number;
      });

    const contents = allContents
      .filter((c) => !featuredContentIds.has(c.id))
      .filter((c) => wantedEpisode === null && wantedSeason === null && matchesTerms(c.title))
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, 100);

    return { episodes, contents };
  }, [search, allEpisodes, allContents, featuredEpIds, featuredContentIds]);


  const mutate = async (write: () => PromiseLike<{ error: { message: string } | null }>, message?: string) => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    ++loadRevision.current;
    setSavingOrder(true);
    try {
      const { error } = await write();
      if (error) throw new Error(error.message);
      if (message) toast.success(message);
      setSearch("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Recent Updates");
    } finally {
      await load();
      onChanged?.();
      mutationPending.current = false;
      setSavingOrder(false);
    }
  };

  const addEpisode = async (ep: EpisodeRow) => {
    const nextPos = nextFeaturedPosition(featured);
    await mutate(() => supabase
      .from("featured_episodes")
      .insert({ episode_id: ep.id, content_id: null, position: nextPos }), "Added to Recent Updates");
  };

  const addContent = async (c: ContentRow) => {
    const nextPos = nextFeaturedPosition(featured);
    await mutate(() => supabase
      .from("featured_episodes")
      .insert({ episode_id: null, content_id: c.id, position: nextPos }), "Added to Recent Updates");
  };

  const removeFeatured = async (id: string) => {
    await mutate(() => supabase.from("featured_episodes").delete().eq("id", id).select("id").single());
  };

  const changeFeatured = async (f: FeaturedRow, value: string) => {
    const contentId = f.episode?.content_id || f.content_id;
    if (!contentId) return;
    await mutate(() => supabase.from("featured_episodes").update({
      content_id: value === "title" ? contentId : null,
      episode_id: value === "title" ? null : value,
    }).eq("id", f.id).select("id").single());
  };

  const applyOrder = async (ordered: FeaturedRow[]) => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    ++loadRevision.current;
    setSavingOrder(true);
    try {
      for (const [position, item] of ordered.entries()) {
        const saved = dbPositions.current.get(item.id) ?? item.position;
        if (saved === position) continue;
        const { error } = await supabase.from("featured_episodes").update({ position }).eq("id", item.id).select("id").single();
        if (error) throw error;
        dbPositions.current.set(item.id, position);
      }
      setFeatured(ordered.map((item, position) => ({ ...item, position })));
      toast.success("Release order saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save release order. Please try again.");
    } finally {
      await load();
      onChanged?.();
      mutationPending.current = false;
      setSavingOrder(false);
    }
  };

  const reorderLocal = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || to >= featured.length) return;
    setFeatured(reorderFeatured(featured, from, to).map((item, position) => ({ ...item, position })));
  };

  const releaseDrag = useReleaseDrag({
    items: featured,
    disabled: savingOrder,
    preview: ordered => {
      ++loadRevision.current;
      setFeatured(ordered.map((item, position) => ({ ...item, position })));
    },
    save: ordered => { void applyOrder(ordered); },
  });
  const pointerDragging = useRef(false);
  pointerDragging.current = !!releaseDrag.activeId;

  const rowDragProps = (index: number) => {
    const f = featured[index];
    return {
      draggable: !savingOrder,
      onDragStart: (e: React.DragEvent) => {
        if (mutationPending.current) { e.preventDefault(); return; }
        ++loadRevision.current;
        dragRef.current = { id: f.id, index };
        setDraggingId(f.id);
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          try { e.dataTransfer.setData("text/plain", f.id); } catch { /* noop */ }
        }
      },
      onDragOver: (e: React.DragEvent) => {
        const d = dragRef.current;
        if (!d) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        if (d.index !== index) {
          reorderLocal(d.index, index);
          dragRef.current = { id: d.id, index };
        }
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
      },
      onDragEnd: () => {
        const d = dragRef.current;
        dragRef.current = null;
        setDraggingId(null);
        if (d) void applyOrder(featuredRef.current);
      },
    };
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="flex items-center gap-2 text-foreground font-semibold">
          <Sparkles className="w-5 h-5 text-primary" />
          Recent Updates (episodes & titles)
        </h3>
      </div>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground">Search episodes, movies, series or any title</label>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type to search..."
              className="bg-muted border-border pl-9"
            />
          </div>
          {(results.episodes.length > 0 || results.contents.length > 0) && (
            <div className="mt-2 max-h-96 overflow-y-auto border border-border rounded-lg divide-y divide-border/50">
              {results.contents.length > 0 && (
                <div className="sticky top-0 z-10 px-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground bg-muted">Titles (Movies / Series) — {results.contents.length}</div>
              )}
              {results.contents.map((c) => (
                <Button variant="ghost"
                  key={`c-${c.id}`}
                  disabled={savingOrder}
                  onClick={() => addContent(c)}
                  className="w-full text-left px-3 py-2 hover:bg-muted/40 transition-colors flex items-center gap-3"
                >
                  <Film className="w-4 h-4 text-accent flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground truncate">{c.title}</p>
                    <p className="text-xs text-muted-foreground truncate capitalize">{c.type}</p>
                  </div>
                  <Plus className="w-4 h-4 text-primary" />
                </Button>
              ))}
              {results.episodes.length > 0 && (
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground bg-muted/30">Episodes — {results.episodes.length} (all seasons)</div>
              )}
              {results.episodes.map((e) => (
                <Button variant="ghost"
                  key={`e-${e.id}`}
                  disabled={savingOrder}
                  onClick={() => addEpisode(e)}
                  className="w-full text-left px-3 py-2 hover:bg-muted/40 transition-colors flex items-center gap-3"
                >
                  <Tv className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground truncate">
                      {e.content_title} <span className="text-muted-foreground">— S{e.season}E{e.episode_number}</span>
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{e.title}</p>
                  </div>
                  <Plus className="w-4 h-4 text-primary" />
                </Button>
              ))}
            </div>
          )}
          {search.trim() && results.episodes.length === 0 && results.contents.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3">No matches.</p>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground mb-1">
            Featured ({featured.length}) — shown on the homepage. Hold the grip and drag to change the order.
          </p>
          {featured.length === 0 ? (
            <p className="text-muted-foreground text-center text-sm py-6">Nothing featured yet.</p>
          ) : (
            featured.map((f, idx) => (
              <div
                key={f.id}
                {...rowDragProps(idx)}
                {...releaseDrag.itemProps(f.id)}
                className={`flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border bg-muted/20 ${
                  draggingId === f.id || releaseDrag.activeId === f.id ? "border-primary ring-2 ring-primary/40 cursor-grabbing" : "border-border/40 cursor-grab"
                }`}
              >
                <Button type="button" variant="ghost" size="icon" disabled={savingOrder}
                  aria-label={`Drag ${f.content?.title || f.episode?.content_title || 'release'} to reorder`}
                  {...releaseDrag.handleProps(f.id)}
                  className="h-10 w-10 flex-shrink-0 touch-none select-none cursor-grab active:cursor-grabbing text-primary">
                  <GripVertical className="w-5 h-5 pointer-events-none" />
                </Button>
                <span className="w-6 text-center text-xs font-bold text-primary">{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  {f.episode ? (
                    <>
                      <p className="text-sm text-foreground truncate flex items-center gap-1.5">
                        <Tv className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                        {f.episode.content_title}{" "}
                        <span className="text-muted-foreground">— S{f.episode.season}E{f.episode.episode_number}</span>
                      </p>
                      <p className="text-xs text-muted-foreground truncate pl-5">{f.episode.title}</p>
                    </>
                  ) : f.content ? (
                    <p className="text-sm text-foreground truncate flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                      {f.content.title}
                      <span className="text-[10px] text-muted-foreground capitalize ml-1">({f.content.type})</span>
                    </p>
                  ) : (
                    <p className="text-sm text-destructive">Item missing</p>
                  )}
                </div>
                <Select disabled={savingOrder} value={f.episode_id || "title"} onValueChange={value => void changeFeatured(f, value)}>
                  <SelectTrigger className="w-full sm:w-40" aria-label={`Display for ${f.content?.title || f.episode?.content_title || 'title'}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="title">Title only</SelectItem>
                    {allEpisodes.filter(ep => ep.content_id === (f.episode?.content_id || f.content_id)).sort((a, b) => a.season - b.season || a.episode_number - b.episode_number).map(ep => (
                      <SelectItem key={ep.id} value={ep.id}>S{ep.season} · E{ep.episode_number} — {ep.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button disabled={savingOrder} size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => removeFeatured(f.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FeaturedEpisodesAdmin;
