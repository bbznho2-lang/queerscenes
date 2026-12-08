import { useEffect, useId, useRef, useState } from "react";
import { reorderFeatured } from "@/lib/featured-order";

// Pointer listeners survive a row moving in the DOM and work on touch screens.
export function useReleaseDrag<T extends { id: string }>(options: {
  items: T[];
  disabled: boolean;
  preview: (items: T[]) => void;
  save: (items: T[]) => void;
  ended?: () => void;
}) {
  const scope = useId();
  const latest = useRef(options);
  latest.current = options;
  const cleanup = useRef<() => void>();
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  const handleProps = (id: string) => ({
    draggable: false,
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (latest.current.disabled || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      cleanup.current?.();
      const original = latest.current.items;
      let ordered = original;
      let moved = false;
      const pointerId = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      const move = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return;
        e.preventDefault();
        moved = true;
        setActiveId(id);
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-release-id]");
        if (target?.dataset.releaseScope !== scope) return;
        const from = ordered.findIndex(item => item.id === id);
        const to = ordered.findIndex(item => item.id === target.dataset.releaseId);
        if (from < 0 || to < 0 || from === to) return;
        ordered = reorderFeatured(ordered, from, to);
        latest.current.preview(ordered);
      };
      const finish = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        cleanup.current?.();
        setActiveId(null);
        if (!moved) return;
        latest.current.ended?.();
        if (e.type === "pointercancel") latest.current.preview(original);
        else if (ordered.some((item, index) => item.id !== original[index].id)) latest.current.save(ordered);
      };
      window.addEventListener("pointermove", move, { passive: false });
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
      cleanup.current = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
      };
    },
    onClick: (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); },
  });
  return { activeId, handleProps, itemProps: (id: string) => ({ "data-release-id": id, "data-release-scope": scope }) };
}