"use client";

import { useEffect } from "react";
import { Button } from "@/src/components/ui/button";

export default function ErrorPage({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">This page could not be loaded</h1>
      <p className="mt-1 text-muted-foreground">
        The data request failed. Try again, and if it keeps failing check the database connection.
      </p>
      <Button onClick={() => retry()} className="mt-4">
        Try again
      </Button>
    </div>
  );
}
