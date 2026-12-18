"use client";

import { TOOLS } from "../tools";
import { useDiagramStore } from "../store";
import { cn } from "@/lib/utils";

export function Toolbar() {
  const tool = useDiagramStore((state) => state.tool);
  const setTool = useDiagramStore((state) => state.setTool);

  return (
    <div
      className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-line bg-raised/80 p-1.5 shadow-xl shadow-black/30 backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {TOOLS.map((def, index) => {
        const showDivider =
          index > 0 && TOOLS[index - 1].group !== def.group;

        const Icon = def.icon;
        const active = tool === def.id;

        return (
          <div key={def.id} className="flex items-center gap-1">
            {showDivider && <div className="mx-1 h-5 w-px bg-line" />}
            <button
              type="button"
              aria-label={def.label}
              aria-pressed={active}
              title={`${def.label} (${def.shortcut}) · ${def.hint}`}
              onClick={() => setTool(def.id)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                active
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-overlay hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
