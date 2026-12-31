"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Persona, Workspace } from "@/lib/api-types";
import { SESSION_STORAGE_KEY } from "@/lib/session";

type Organization = Workspace["organization"];

type SessionState = {
  persona: Persona | null;
  organization: Organization | null;
  hasSignedInOnce: boolean;
  // False until localStorage has been read, so the server and first render agree.
  _hasHydrated: boolean;
  signIn: (persona: Persona, organization: Organization) => void;
  signOut: () => void;
};

// This is a demo convenience, not authentication: it lives in the browser.
export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      persona: null,
      organization: null,
      hasSignedInOnce: false,
      _hasHydrated: false,
      signIn: (persona, organization) => set({ persona, organization, hasSignedInOnce: true }),
      signOut: () => set({ persona: null, hasSignedInOnce: false }),
    }),
    {
      name: SESSION_STORAGE_KEY,
      skipHydration: true,
      partialize: ({ persona, organization, hasSignedInOnce }) => ({ persona, organization, hasSignedInOnce }),
    },
  ),
);
