"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "./ui/button";

export function ErrorCard({
  title = "This could not be loaded",
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-wrap items-start gap-3 rounded-xl border bg-card p-4">
      <CircleAlert aria-hidden className="size-5 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{message ?? "The data request failed. Try again."}</p>
      </div>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
