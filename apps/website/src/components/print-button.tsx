"use client";

export function PrintButton() {
  return (
    <button type="button" className="no-print mt-4 rounded-full bg-[var(--button)] px-5 py-3 text-sm font-semibold text-[var(--button-ink)]" onClick={() => window.print()}>
      Print spec sheet
    </button>
  );
}
