import { X } from "lucide-react";
import { Button } from "./ui/button";

export type Chip = { key: string; text: string; remove: () => void };

export function FilterChips({ chips, onClear }: { chips: Chip[]; onClear: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.remove}
          aria-label={`Remove filter ${chip.text}`}
          className="inline-flex min-h-7 items-center gap-1 rounded-full border border-input bg-card px-2.5 text-xs hover:bg-muted pointer-coarse:min-h-10"
        >
          {chip.text}
          <X aria-hidden className="size-3" />
        </button>
      ))}
      <Button variant="ghost" size="sm" onClick={onClear}>
        Clear all filters
      </Button>
    </div>
  );
}
