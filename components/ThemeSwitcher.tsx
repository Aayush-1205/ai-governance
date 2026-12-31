"use client";

import { ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useCloseOnLeave } from "@/hooks/use-close-on-leave";
import { THEMES, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const CHANGE = "themechange";
const OPTIONS: Record<Theme, { label: string; Icon: typeof Sun }> = {
  light: { label: "Light", Icon: Sun },
  dark: { label: "Dark", Icon: Moon },
  system: { label: "System", Icon: Monitor },
};

function read(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function apply(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function subscribe(onChange: () => void) {
  // Keep other open tabs in step.
  const onStorage = () => {
    apply(read());
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE, onChange);
  };
}

function choose(theme: Theme) {
  apply(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE));
}

const useTheme = () => useSyncExternalStore(subscribe, read, () => "system" as Theme);

// The three choices, for use inside any dropdown menu.
export function ThemeItems() {
  const theme = useTheme();
  return (
    <DropdownMenuRadioGroup value={theme} onValueChange={(value) => choose(value as Theme)}>
      {THEMES.map((value) => {
        const { label, Icon } = OPTIONS[value];
        return (
          <DropdownMenuRadioItem key={value} value={value}>
            <Icon aria-hidden />
            {label}
          </DropdownMenuRadioItem>
        );
      })}
    </DropdownMenuRadioGroup>
  );
}

// `showLabel` names the active mode, for pages with no other chrome around the button.
export function ThemeSwitcher({ showLabel = false }: { showLabel?: boolean }) {
  const [open, setOpen] = useState(false);
  useCloseOnLeave(() => setOpen(false));
  const theme = useTheme();
  const { label, Icon } = OPTIONS[theme];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size={showLabel ? "default" : "icon"}
          className={showLabel ? "rounded-full" : undefined}
          aria-label={`Colour theme: ${label}`}
          title={`Theme: ${label}`}
        >
          <Icon aria-hidden />
          {showLabel && (
            <>
              {label}
              <ChevronDown aria-hidden className="text-muted-foreground" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ThemeItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
