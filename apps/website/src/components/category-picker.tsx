"use client";

import { useMemo, useState } from "react";

export type PickerCategory = {
  id: string;
  name: string;
  groupName: string;
  ltvScore: number;
  status: "open" | "held" | "booked";
};

export function CategoryPicker({ categories, count }: { categories: PickerCategory[]; count: number }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categories.filter((category) => !needle || category.name.toLowerCase().includes(needle) || category.groupName.toLowerCase().includes(needle));
  }, [categories, query]);
  const groups = useMemo(() => {
    const map = new Map<string, PickerCategory[]>();
    for (const category of filtered) {
      const key = category.groupName || "Other";
      const list = map.get(key) ?? [];
      list.push(category);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (count === 1) return [id];
      if (current.length >= count) return [...current.slice(1), id];
      return [...current, id];
    });
  }

  return (
    <fieldset>
      <legend className="text-sm font-semibold">Choose {count} open categor{count === 1 ? "y" : "ies"}</legend>
      <p className="mt-1 text-xs text-muted">Listed by lifetime value. A half or a standard holds one specialty. A double holds two. A nearby specialty stays open unless it is marked as a conflict.</p>
      <input
        className="mt-3 h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-sm"
        placeholder="Search categories"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search categories"
      />
      <div className="mt-3 max-h-80 space-y-4 overflow-auto pr-1">
        {groups.map(([group, items]) => (
          <div key={group}>
            <p className="text-xs uppercase tracking-wide text-muted">{group}</p>
            <div className="mt-1 grid gap-1">
              {items.map((category) => {
                const open = category.status === "open";
                const on = selected.includes(category.id);
                return (
                  <label key={category.id} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm ${on ? "border-[var(--brand)] bg-white" : "border-[var(--line)]"} ${open ? "" : "opacity-60"}`}>
                    <input type={count === 1 ? "radio" : "checkbox"} name="categoryId" value={category.id} checked={on} disabled={!open} onChange={() => toggle(category.id)} />
                    <span>{category.name}</span>
                    <span className="ml-auto text-xs uppercase text-muted">{category.status === "held" ? "Held" : category.status === "booked" ? "Booked" : "Open"}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
