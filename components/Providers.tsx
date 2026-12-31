"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSessionStore } from "@/store/use-session-store";
import { useUiStore } from "@/store/use-ui-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  );

  // Read localStorage after the first render, so it matches the server's.
  useEffect(() => {
    Promise.resolve(useSessionStore.persist?.rehydrate()).then(() =>
      useSessionStore.setState({ _hasHydrated: true }),
    );
    void useUiStore.persist?.rehydrate();
  }, []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
