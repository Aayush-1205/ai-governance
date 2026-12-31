"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCloseOnLeave } from "@/src/hooks/use-close-on-leave";
import { send } from "@/src/lib/client-api";
import { isSeededSystem, SEEDED_DELETE_MESSAGE } from "@/src/lib/governance/demo";
import { SystemForm, type SystemFormValues } from "./SystemForm";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

export function SystemActions({
  id,
  name,
  initial,
  assessed,
}: {
  id: string;
  name: string;
  initial: SystemFormValues;
  assessed: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const seeded = isSeededSystem(id);
  const close = () => setDialog(null);
  useCloseOnLeave(close);

  // Opening or closing always starts from a clean error state.
  const toggle = (which: "edit" | "delete") => (open: boolean) => {
    setError("");
    setDialog(open ? which : null);
  };

  async function remove() {
    setDeleting(true);
    setError("");
    const result = await send("DELETE", `/api/systems/${id}`);
    setDeleting(false);
    if (!result.ok) return setError(result.error);
    close();
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <Dialog open={dialog === "edit"} onOpenChange={toggle("edit")}>
        <DialogTrigger asChild>
          <Button variant="outline">
            <Pencil aria-hidden />
            Edit
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle>Edit {name}</DialogTitle>
          <DialogDescription className="sr-only">Change the details of this system.</DialogDescription>
          <SystemForm mode="edit" id={id} initial={initial} assessed={assessed} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "delete"} onOpenChange={toggle("delete")}>
        <DialogTrigger asChild>
          <Button
            variant="destructive"
            disabled={seeded}
            aria-describedby={seeded ? `${id}-delete-note` : undefined}
          >
            <Trash2 aria-hidden />
            Delete
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            The system and its mitigations are removed from all active views. There is no way to
            restore it from this app. Its records and audit history stay in the database.
          </DialogDescription>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Keep system
            </Button>
            <Button variant="destructive" onClick={remove} disabled={deleting}>
              {deleting ? "Deleting" : "Delete system"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {seeded && (
        <p id={`${id}-delete-note`} className="basis-full text-xs text-muted-foreground">
          {SEEDED_DELETE_MESSAGE}
        </p>
      )}
    </>
  );
}
