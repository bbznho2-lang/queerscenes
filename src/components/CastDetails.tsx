import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { legacyCastDraft, loadTitleMetadata, type PersonDraft } from "@/lib/title-metadata";

function CastPortrait({ person }: { person: PersonDraft }) {
  const [failed, setFailed] = useState(false);
  // Manual uploads remain private; never turn their storage path into a public URL.
  const url = person.foto_fonte?.startsWith("upload:") ? null : person.foto_url;
  return url && !failed ? (
    <img src={url} alt={person.nome} loading="lazy" onError={() => setFailed(true)}
      className="w-12 h-12 rounded-full object-cover border border-border flex-shrink-0" />
  ) : (
    <span aria-label={`No photo for ${person.nome}`} className="w-12 h-12 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
      <UserRound className="w-6 h-6 text-muted-foreground" />
    </span>
  );
}

export default function CastDetails({ titleId, legacyCast }: { titleId: string; legacyCast: unknown }) {
  const metadata = useQuery({ queryKey: ["title-metadata", titleId], queryFn: () => loadTitleMetadata(titleId) });
  const cast = metadata.data?.cast ?? legacyCastDraft(legacyCast);
  return (
    <section aria-label="Cast" className="space-y-2">
      <p className="text-sm font-bold text-foreground">Cast</p>
      {metadata.isPending && !cast.length && <p className="text-xs text-muted-foreground">Loading cast…</p>}
      {metadata.isError && <div className="text-xs text-muted-foreground">Could not load updated cast. <button className="text-primary underline" onClick={() => metadata.refetch()}>Retry cast</button></div>}
      {!metadata.isPending && !metadata.isError && !cast.length && <p className="text-xs text-muted-foreground">No cast added yet.</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {cast.map((person, index) => (
          <div key={`${person.id || person.nome}-${index}`} className="rounded-xl bg-card border border-border p-2.5">
            <div className="flex items-center gap-2.5">
              <CastPortrait key={`${person.foto_url}-${person.foto_fonte}`} person={person} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">{person.nome}</p>
                {person.personagem && <p className="text-[10px] text-muted-foreground">{person.personagem}</p>}
              </div>
            </div>
            {(person.foto_autor || person.foto_licenca) && <p className="mt-2 text-[10px] text-muted-foreground break-words">{[person.foto_autor, person.foto_licenca].filter(Boolean).join(" · ")}</p>}
            {person.foto_fonte?.startsWith("https://") && <a href={person.foto_fonte} target="_blank" rel="noopener noreferrer" className="text-[10px] text-primary underline">Photo source</a>}
          </div>
        ))}
      </div>
    </section>
  );
}