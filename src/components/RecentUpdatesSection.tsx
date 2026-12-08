import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Sparkles, Settings, GripVertical } from "lucide-react";
import { useReleaseDrag } from "@/hooks/useReleaseDrag";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import FeaturedEpisodesAdmin from "@/components/FeaturedEpisodesAdmin";
import { isRetiredCatalogSection } from "@/lib/catalog-sections";
import { reorderFeatured } from "@/lib/featured-order";
import { supabase } from "@/integrations/supabase/client";
import { loadAllPages } from "@/lib/load-all-pages";
import { slugify } from "@/lib/slug";
import { toast } from "sonner";

interface FeaturedItem {
  id: string;
  position: number;
  // For episode-backed items
  episode?: {
    id: string;
    title: string;
    season: number;
    episode_number: number;
    content_id: string;
  } | null;
  // Resolved content (always set)
  content: {
    id: string;
    title: string;
    banner_url: string | null;
    tag: string;
    year: number;
  } | null;
}

const RecentUpdatesSection = ({ isAdmin = false, revision = 0 }: { isAdmin?: boolean; revision?: number }) => {
  const [items, setItems] = useState<FeaturedItem[]>([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const loadRevision = useRef(0);
  const itemsRef = useRef<FeaturedItem[]>([]);
  const dbPositions = useRef(new Map<string, number>());
  const dragRef = useRef<{ id: string; index: number } | null>(null);
  const persistingRef = useRef(false);
  const dragEndedAtRef = useRef(0);
  const navigate = useNavigate();

  itemsRef.current = items;

  const load = async () => {
    if (persistingRef.current) return;
    const revision = ++loadRevision.current;
    try {
    const featured = await loadAllPages((from, to) => supabase
      .from("featured_episodes")
      .select("id, episode_id, content_id, position")
      .order("position", { ascending: true })
      .order("created_at", { ascending: false }).order("id").range(from, to));
    if (!featured?.length) {
      if (revision === loadRevision.current) setItems([]);
      return;
    }
    const epIds = featured.map((f: any) => f.episode_id).filter(Boolean);
    const directContentIds = featured.map((f: any) => f.content_id).filter(Boolean);

    const episodes = epIds.length
      ? await loadAllPages((from, to) => supabase.from("episodes").select("id, title, season, episode_number, content_id").in("id", epIds).order("id").range(from, to))
      : [];

    const epContentIds = (episodes || []).map((e: any) => e.content_id);
    const allContentIds = Array.from(new Set([...directContentIds, ...epContentIds]));

    const contents = allContentIds.length
      ? await loadAllPages((from, to) => supabase.from("contents").select("id, title, banner_url, tag, year, is_archived, section").in("id", allContentIds).order("id").range(from, to))
      : [];
    const visibleContents = (contents || []).filter((c: any) => !c.is_archived && !isRetiredCatalogSection(c.section));
    const visibleIds = new Set(visibleContents.map((c: any) => c.id));

    const cMap = new Map(visibleContents.map((c: any) => [c.id, c]));
    const eMap = new Map((episodes || []).map((e: any) => [e.id, e]));
    if (revision !== loadRevision.current) return;
    dbPositions.current = new Map(featured.map((f: any) => [f.id, f.position]));

    setItems(
      featured
        .map((f: any) => {
          if (f.episode_id) {
            const ep = eMap.get(f.episode_id);
            if (!ep) return null;
            if (!visibleIds.has(ep.content_id)) return null;
            return {
              id: f.id,
              position: f.position,
              episode: ep,
              content: cMap.get(ep.content_id) || null,
            } as FeaturedItem;
          }
          if (f.content_id) {
            if (!visibleIds.has(f.content_id)) return null;
            return {
              id: f.id,
              position: f.position,
              episode: null,
              content: cMap.get(f.content_id) || null,
            } as FeaturedItem;
          }
          return null;
        })
        .filter((i: FeaturedItem | null): i is FeaturedItem => !!i && !!i.content),
    );
    } catch (error) {
      console.error("Could not load Recent Updates", error);
    }
  };

  useEffect(() => {
    void load();
  }, [revision]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !persistingRef.current && !pointerDragging.current && !dragRef.current) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const persistOrder = async (list: FeaturedItem[]) => {
    if (persistingRef.current) return;
    persistingRef.current = true;
    ++loadRevision.current;
    try {
      for (const [position, item] of list.entries()) {
        const saved = dbPositions.current.get(item.id) ?? item.position;
        if (saved === position) continue;
        const { error } = await supabase
          .from("featured_episodes")
          .update({ position })
          .eq("id", item.id)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        dbPositions.current.set(item.id, position);
      }
      toast.success("Release order saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save release order. Please try again.");
    } finally {
      persistingRef.current = false;
      await load();
    }
  };

  const reorderLocal = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || to >= items.length) return;
    const ordered = reorderFeatured(items, from, to).map((item, position) => ({ ...item, position }));
    setItems(ordered);
  };

  const releaseDrag = useReleaseDrag({
    items,
    disabled: !isAdmin || persistingRef.current,
    preview: ordered => {
      ++loadRevision.current;
      setItems(ordered.map((item, position) => ({ ...item, position })));
    },
    save: ordered => { void persistOrder(ordered); },
    ended: () => { dragEndedAtRef.current = Date.now(); },
  });
  const pointerDragging = useRef(false);
  pointerDragging.current = !!releaseDrag.activeId;

  const cardDragProps = (index: number) => {
    if (!isAdmin) return {};
    const item = items[index];
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent) => {
        if (persistingRef.current) { e.preventDefault(); return; }
        ++loadRevision.current;
        dragRef.current = { id: item.id, index };
        setDraggingId(item.id);
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          try { e.dataTransfer.setData("text/plain", item.id); } catch { /* noop */ }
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
        dragEndedAtRef.current = Date.now();
        const d = dragRef.current;
        dragRef.current = null;
        setDraggingId(null);
        if (d) void persistOrder(itemsRef.current);
      },
    };
  };

  const openItem = (item: FeaturedItem) => {
    // A drag that just finished must not navigate.
    if (Date.now() - dragEndedAtRef.current < 250) return;
    const ep = item.episode;
    const c = item.content;
    if (!c) return;
    navigate(ep ? `/player/${ep.content_id}?ep=${ep.id}` : `/title/${slugify(c.title)}`);
  };

  if (items.length === 0 && !isAdmin) return null;

  return (
    <section className="py-10 sm:py-16 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6 gap-3">
        <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2 text-foreground">
          <Sparkles className="w-5 h-5 text-primary" />

          <span className="neon-text-purple">Recent Updates</span>
        </h2>
        {isAdmin && <Button variant="outline" size="icon" title="Edit Recent Updates" aria-label="Edit Recent Updates" onClick={() => setManageOpen(true)}><Settings className="h-4 w-4" /></Button>}
        </div>
        <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide" style={{ scrollbarWidth: "none" }}>
          {items.map((item, index) => {
            const c = item.content;
            if (!c) return null;
            const ep = item.episode;
            return (
              <div
                key={item.id}
                {...cardDragProps(index)}
                {...releaseDrag.itemProps(item.id)}
                onClick={() => openItem(item)}
                className={`group flex-shrink-0 w-[70vw] sm:w-[280px] cursor-pointer rounded-xl overflow-hidden bg-card border border-border hover:border-primary/50 transition-all ${
                  isAdmin ? (draggingId === item.id || releaseDrag.activeId === item.id ? "cursor-grabbing ring-2 ring-primary" : "cursor-grab") : ""
                }`}
              >
                <div className="relative aspect-video bg-muted">
                  <img
                    src={c.banner_url || "/placeholder.svg"}
                    alt={c.title}
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-primary/90 text-primary-foreground text-[10px] font-bold uppercase tracking-wide">
                    New
                  </div>
                  {isAdmin && (
                    <Button type="button" variant="outline" size="sm"
                      aria-label={`Drag ${c.title} to reorder`}
                      {...releaseDrag.handleProps(item.id)}
                      className="absolute top-2 right-2 z-10 h-10 touch-none select-none cursor-grab active:cursor-grabbing bg-background/85 text-primary">
                      <GripVertical className="h-4 w-4 pointer-events-none" /> #{index + 1}
                    </Button>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center glow-purple">
                      <Play className="w-5 h-5 text-primary-foreground" />
                    </div>
                  </div>
                </div>
                <div className="p-3">
                  {ep ? (
                    <>
                      <p className="text-[11px] text-primary font-semibold uppercase tracking-wide mb-1">
                        S{ep.season} · E{ep.episode_number}
                      </p>
                      <h3 className="text-sm font-semibold text-foreground line-clamp-1">{c.title}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-1">{ep.title}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] text-accent font-semibold uppercase tracking-wide mb-1">
                        {c.tag} · {c.year}
                      </p>
                      <h3 className="text-sm font-semibold text-foreground line-clamp-1">{c.title}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-1">Watch now</p>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {isAdmin && <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border">
          <DialogHeader><DialogTitle>Recent Updates</DialogTitle><DialogDescription>Titles and episodes</DialogDescription></DialogHeader>
          <FeaturedEpisodesAdmin onChanged={() => void load()} />
        </DialogContent>
      </Dialog>}
    </section>
  );
};

export default RecentUpdatesSection;
