"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type ThemeMode = "light" | "dark";

const STORAGE_KEY = "shl-crm-theme";
const THEME_EVENT = "shl-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getSnapshot(): ThemeMode {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerSnapshot(): ThemeMode {
  return "light";
}

function applyTheme(nextTheme: ThemeMode) {
  document.documentElement.classList.toggle("dark", nextTheme === "dark");
  document.documentElement.style.colorScheme = nextTheme;
  try {
    window.localStorage.setItem(STORAGE_KEY, nextTheme);
  } catch {
    // Ignore storage quota or privacy errors
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function ThemeToggle({
  compact = false,
  fullWidth = false,
}: {
  compact?: boolean;
  fullWidth?: boolean;
}) {
  const theme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  if (compact) {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    return (
      <button
        aria-label={`Switch to ${nextTheme} mode`}
        className="flex h-9 w-full items-center justify-between rounded-lg border border-[#e4e6ec] bg-white px-3 text-xs font-medium text-[#535967] transition hover:bg-[#f7f8fa]"
        onClick={() => applyTheme(nextTheme)}
        type="button"
      >
        <span className="flex items-center gap-2">
          {theme === "dark" ? (
            <Moon aria-hidden="true" className="text-[#9e9cff]" size={14} />
          ) : (
            <Sun aria-hidden="true" className="text-[#4845d2]" size={14} />
          )}
          <span>{theme === "dark" ? "Dark mode" : "Light mode"}</span>
        </span>
        <span className="rounded-md bg-[#f0efff] px-2 py-0.5 text-[10px] font-semibold text-[#4845d2]">
          {theme === "dark" ? "On" : "Light"}
        </span>
      </button>
    );
  }

  return (
    <div
      aria-label="Color theme"
      className={`${
        fullWidth ? "grid w-full grid-cols-2" : "inline-flex"
      } h-10 items-center rounded-lg border border-[#e4e6ec] bg-white p-1`}
      role="group"
    >
      <button
        aria-pressed={theme === "light"}
        className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
          theme === "light"
            ? "bg-[#f0efff] text-[#4845d2]"
            : "text-[#636876] hover:text-[#252833]"
        }`}
        onClick={() => applyTheme("light")}
        type="button"
      >
        <Sun aria-hidden="true" size={14} />
        Light
      </button>
      <button
        aria-pressed={theme === "dark"}
        className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
          theme === "dark"
            ? "bg-[#f0efff] text-[#4845d2]"
            : "text-[#636876] hover:text-[#252833]"
        }`}
        onClick={() => applyTheme("dark")}
        type="button"
      >
        <Moon aria-hidden="true" size={14} />
        Dark
      </button>
    </div>
  );
}
