"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "dark" | "light";

const THEME_EVENT = "tf-theme-change";

/**
 * Dark ⇄ light toggle.
 *
 * The theme itself is applied to `<html data-theme>` by a blocking script in
 * the root layout, so the page never flashes the wrong theme. This component
 * only reflects and mutates that state.
 *
 * State is read via `useSyncExternalStore` — the correct tool for subscribing
 * to a mutable *external* source (here, the DOM attribute + localStorage). It
 * reads the real applied value on the client, returns a stable "dark" on the
 * server, and React reconciles the two without a hydration warning. That's why
 * there's no effect-driven `setState` here.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isLight = theme === "light";

  function toggle() {
    const next: Theme = isLight ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("tf-theme", next);
    } catch {
      // Storage blocked (private mode) — the change still applies this session.
    }
    // Notify our own subscribers so the icon updates immediately.
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${isLight ? "dark" : "light"} theme`}
      className={cn(
        "grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-elevated hover:text-ink",
        className,
      )}
    >
      {isLight ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function subscribe(onChange: () => void) {
  // Our own toggle fires THEME_EVENT; `storage` covers changes in other tabs.
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** The server can't know the client's stored theme; default matches the app. */
function getServerSnapshot(): Theme {
  return "dark";
}
