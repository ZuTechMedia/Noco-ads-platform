"use client";

import { useEffect, useRef } from "react";

const KEY = "noco-color-mode";

export function ThemeToggle() {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = ref.current;
    if (!button) return;
    const sync = () => button.setAttribute("aria-pressed", String(document.documentElement.dataset.mode === "dark"));
    sync();
    window.addEventListener("noco-color-mode", sync);
    return () => window.removeEventListener("noco-color-mode", sync);
  }, []);

  function toggle() {
    const next = document.documentElement.dataset.mode === "dark" ? "light" : "dark";
    document.documentElement.dataset.mode = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* The choice still applies for this visit when storage is blocked. */
    }
    window.dispatchEvent(new Event("noco-color-mode"));
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={toggle}
      aria-label="Switch color mode"
      aria-pressed="false"
      className="theme-toggle relative h-8 w-[3.25rem] shrink-0 rounded-full border border-[var(--line)] bg-[color-mix(in_srgb,var(--ink)_7%,var(--surface))] p-0.5"
    >
      <span className="sr-only">Color mode</span>
      <Sun className="theme-sun pointer-events-none absolute left-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-500" />
      <Moon className="theme-moon pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--accent)]" />
      <span className="theme-thumb relative grid h-6 w-6 place-items-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(16,24,32,0.18)]">
        <Sun className="theme-sun h-3.5 w-3.5" />
        <Moon className="theme-moon absolute h-3.5 w-3.5" />
      </span>
    </button>
  );
}

function Sun({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="2.4" />
      <path strokeLinecap="round" d="M8 1.6v1.4M8 13v1.4M1.6 8h1.4M13 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" />
    </svg>
  );
}

function Moon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="currentColor">
      <path d="M9.2 1.6a5.8 5.8 0 1 0 5.2 8.4 4.7 4.7 0 0 1-5.2-8.4Z" />
    </svg>
  );
}
