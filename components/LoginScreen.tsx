"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useWorkspaceQuery, type Initial } from "@/hooks/use-governance-queries";
import type { Workspace } from "@/lib/api-types";
import { label } from "@/lib/format";
import { useSessionStore } from "@/store/use-session-store";
import { ErrorCard } from "./States";
import { Card } from "./ui/card";
import { Avatar } from "./UserMenu";

export function PersonaButtons({ initial }: { initial: Initial<Workspace> }) {
  const router = useRouter();
  const { data, error, refetch } = useWorkspaceQuery(initial);
  const { _hasHydrated, hasSignedInOnce, signIn } = useSessionStore();

  useEffect(() => {
    if (_hasHydrated && hasSignedInOnce) router.replace("/");
  }, [_hasHydrated, hasSignedInOnce, router]);

  if (!data) return <ErrorCard message={error?.message} onRetry={() => refetch()} />;

  return (
    <Card className="gap-4 p-6">
      <h2 className="text-base font-semibold">{data.organization.name}</h2>
      {/* A grid track would grow to fit the longest email and push past the card. */}
      <ul className="flex flex-col gap-3">
        {data.users.map((user) => (
          <li key={user.id}>
            <button
              type="button"
              // Before storage is read a click could be overwritten by it.
              disabled={!_hasHydrated}
              onClick={() => signIn(user, data.organization)}
              className="flex w-full items-center rounded-lg border border-input bg-card px-4 py-3.5 text-left enabled:hover:border-line-strong enabled:hover:bg-muted disabled:opacity-50"
            >
              <Avatar name={user.name} />
              <span className="ml-3 min-w-0 flex-1">
                <span className="block font-medium">Continue as {label(user.role)}</span>
                <span className="block truncate text-xs text-muted-foreground">{user.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ArrowRight aria-hidden className="ml-3 size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        This is a public demo with no real personal data. There is no password, both personas can use every
        feature, and your changes are logged under the name you pick.
      </p>
    </Card>
  );
}
