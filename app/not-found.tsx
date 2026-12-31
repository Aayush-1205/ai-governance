import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { linkClass } from "@/components/ui/styles";

// Rendered outside the (app) layout, so it brings the shell itself.
export default function NotFound() {
  return (
    <AppShell>
      <div className="rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold">Not found</h1>
        <p className="mt-1 text-muted-foreground">That page or AI system does not exist, or it was deleted.</p>
        <p className="mt-3">
          <Link href="/" className={linkClass}>
            Back to the overview
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
