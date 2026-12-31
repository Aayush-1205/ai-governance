"use client";

import type { MitigationStatus } from "@prisma/client";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useCloseOnLeave } from "@/src/hooks/use-close-on-leave";
import { send } from "@/src/lib/client-api";
import { label } from "@/src/lib/format";
import { ALLOWED_MITIGATION_TRANSITIONS } from "@/src/lib/governance/mitigations";
import { LIMITS, STATUS_NOTE_FIELD } from "@/src/lib/schemas";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const PROMPTS: Partial<Record<MitigationStatus, string>> = {
  BLOCKED: "What is blocking this?",
  FAILED: "Why did it fail?",
  COMPLETED: "How was completion verified?",
  ACCEPTED_RISK: "Why is this risk accepted?",
};
const FINAL: MitigationStatus[] = ["CANCELLED", "SUPERSEDED"];
const PILL = "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap pointer-coarse:min-h-10";

export function MitigationStatusControl({
  id,
  status,
  title,
  onUpdated,
}: {
  id: string;
  status: MitigationStatus;
  title: string;
  onUpdated?: (message: string) => void;
}) {
  const router = useRouter();
  const [target, setTarget] = useState<MitigationStatus | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const trigger = useRef<HTMLButtonElement>(null);
  const options = ALLOWED_MITIGATION_TRANSITIONS[status];
  const busy = saving || refreshing;
  useCloseOnLeave(() => {
    setAsking(false);
    setError("");
  });

  if (options.length === 0) {
    return (
      // Focusable so focus has somewhere to go after the last allowed change.
      <span tabIndex={-1} data-status-control={id} className={`${PILL} bg-muted`}>
        {label(status)} (final)
      </span>
    );
  }

  const prompt = target ? PROMPTS[target] : undefined;
  const isFinal = target !== null && FINAL.includes(target);

  async function save(next: MitigationStatus) {
    const field = STATUS_NOTE_FIELD[next];
    if (field && !note.trim()) return setError("Add a note explaining this change.");
    setSaving(true);
    setError("");
    const result = await send("PATCH", `/api/mitigations/${id}`, {
      status: next,
      ...(field && { tracking: { [field]: note.trim() } }),
    });
    setSaving(false);
    if (!result.ok) {
      setError((field && result.details[`tracking.${field}`]?.[0]) ?? result.details.status?.[0] ?? result.error);
      if (result.status === 409) startRefresh(() => router.refresh());
      return;
    }
    onUpdated?.(`${title} is now ${label(next).toLowerCase()}.`);
    setAsking(false);
    setNote("");
    startRefresh(() => router.refresh());
  }

  function choose(next: MitigationStatus) {
    setTarget(next);
    setError("");
    setNote("");
    if (PROMPTS[next] || FINAL.includes(next)) setAsking(true);
    else save(next);
  }

  return (
    <div className="grid justify-items-start gap-1.5 @max-4xl:justify-items-end">
      <DropdownMenu>
        {/* Never disabled while saving: a disabled control drops keyboard focus. */}
        <DropdownMenuTrigger
          ref={trigger}
          data-status-control={id}
          aria-label={`${label(status)}. Change status of ${title}`}
          aria-busy={busy}
          className={`${PILL} border-input bg-card hover:border-line-strong hover:bg-muted`}
        >
          {busy ? "Saving" : label(status)}
          <ChevronDown aria-hidden className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          onCloseAutoFocus={(event) => {
            // The note dialog takes focus next.
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          {options.map((option) => (
            <DropdownMenuItem key={option} disabled={busy} onSelect={() => choose(option)}>
              {label(option)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {error && !asking && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <DialogTitle>{target ? `Move to ${label(target).toLowerCase()}` : ""}</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (target) save(target);
            }}
            className="grid gap-3 text-left"
          >
            {isFinal && <p>This is final. The status cannot be changed again.</p>}
            {prompt && (
              <div className="grid gap-1">
                <Label htmlFor={`${id}-note`}>{prompt}</Label>
                <Textarea
                  id={`${id}-note`}
                  rows={3}
                  required
                  maxLength={LIMITS.note}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-note-error` : undefined}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setError("");
                  }}
                />
              </div>
            )}
            {error && (
              <p id={`${id}-note-error`} role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
                Keep current status
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving" : "Confirm change"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
