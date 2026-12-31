"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Closes an overlay when the user leaves the page. Cache Components keeps a left
 * page mounted and hidden, so open state would otherwise come back with it.
 * The effect cleanup runs on a path change and when the page is hidden.
 */
export function useCloseOnLeave(close: () => void) {
  const pathname = usePathname();
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });

  useLayoutEffect(() => {
    const run = () => latest.current();
    // A jump to #anchor also fires popstate, and that is not leaving the page.
    const onPopState = () => window.location.pathname !== pathname && run();
    window.addEventListener("popstate", onPopState);
    window.addEventListener("pagehide", run);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", run);
      run();
    };
  }, [pathname]);
}
