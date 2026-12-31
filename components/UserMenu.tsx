"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCloseOnLeave } from "@/hooks/use-close-on-leave";
import type { Persona } from "@/lib/api-types";
import { label } from "@/lib/format";
import { useSessionStore } from "@/store/use-session-store";
import { ThemeItems } from "./ThemeSwitcher";
import { Badge } from "./ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-foreground">
      {initials}
    </span>
  );
}

// "full" is the sidebar block; "avatar" is the header button.
export function UserMenu({ users, variant }: { users: Persona[]; variant: "full" | "avatar" }) {
  const router = useRouter();
  const { persona, organization, signIn, signOut } = useSessionStore();
  const [open, setOpen] = useState(false);
  useCloseOnLeave(() => setOpen(false));

  if (!persona) return <span aria-hidden className="block size-8 rounded-full bg-muted" />;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label={`Account: ${persona.name}, ${label(persona.role)}`}
        className={
          variant === "full"
            ? "flex w-full items-center gap-2 rounded-lg border p-2 text-left hover:bg-muted"
            : "flex min-h-9 min-w-9 items-center justify-center rounded-full pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        }
      >
        <Avatar name={persona.name} />
        {variant === "full" && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-medium break-words">{persona.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{persona.email}</span>
              <Badge variant="secondary" className="mt-1">{label(persona.role)}</Badge>
            </span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-medium text-foreground">{persona.name}</span>
          <span className="block break-all">{persona.email}</span>
          <span className="block">
            {label(persona.role)}
            {organization && ` in ${organization.name}`}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Switch persona</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={persona.id}
          onValueChange={(id) => {
            const next = users.find((user) => user.id === id);
            if (next && organization) signIn(next, organization);
          }}
        >
          {users.map((user) => (
            <DropdownMenuRadioItem key={user.id} value={user.id}>
              {user.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <ThemeItems />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            router.push("/login");
          }}
        >
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
