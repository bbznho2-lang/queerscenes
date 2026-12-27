import { Film, Play } from "lucide-react";

interface SearchTitle {
  id: string;
  title: string;
  year: number;
  tag: string;
  banner_url: string | null;
}

export default function CatalogSearchResults({ items, onSelect }: {
  items: SearchTitle[];
  onSelect: (id: string) => void;
}) {
  return (
    <section aria-label="Search results" className="mt-4">
      <p role="status" className="mb-3 text-xs text-muted-foreground">
        {items.length ? `${items.length} ${items.length === 1 ? "title" : "titles"} found` : "No results found."}
      </p>
      {items.length > 0 && (
        <div className="max-h-[65dvh] overflow-y-auto overscroll-contain pr-1 pb-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => (
              <button key={item.id} onClick={() => onSelect(item.id)} aria-label={`Watch ${item.title}`}
                className="group min-w-0 overflow-hidden rounded-xl border border-border bg-card/60 text-left transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset">
                <div className="relative aspect-[2/3] overflow-hidden bg-muted">
                  {item.banner_url ? (
                    <img src={item.banner_url} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center" aria-hidden="true"><Film className="h-10 w-10 text-muted-foreground/50" /></div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
                  <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full border border-primary/30 bg-background/80 text-primary backdrop-blur-sm"><Play className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </div>
                <div className="space-y-1 px-3 py-3">
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{item.title}</h3>
                  <p className="truncate text-xs text-muted-foreground">{item.year}{item.tag ? ` · ${item.tag}` : ""}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}