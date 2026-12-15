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
  function toggle(id: string) {
    if (!id) return;
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (count === 1) return [id];
      if (current.length >= count) return [...current.slice(1), id];
      return [...current, id];
    });
  }

  const ordered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <fieldset>
      <legend className="text-sm font-semibold">Choose {count} open categor{count === 1 ? "y" : "ies"}</legend>
      <p className="mt-1 text-xs text-muted">Alphabetical. Closed means that exact category is taken or held for the next mailing. A half or a standard takes one. A double takes two.</p>
      <input className="mt-3 h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3 text-sm" placeholder="Search categories" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search categories" />
      <label className="mt-3 block text-sm font-semibold">
        Category
        <select className="mt-1 h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3" value={selected[0] ?? ""} onChange={(event) => toggle(event.target.value)} aria-label="Category">
          <option value="">Select a category</option>
          {ordered.map((category) => (
            <option key={category.id} value={category.id} disabled={category.status !== "open"}>{category.name} — {category.status === "open" ? "Open" : "Closed"}</option>
          ))}
        </select>
      </label>
      {count > 1 ? (
        <label className="mt-3 block text-sm font-semibold">
          Second category
          <select className="mt-1 h-11 w-full rounded-lg border border-[var(--line)] bg-white px-3" value={selected[1] ?? ""} onChange={(event) => setSelected((current) => [current[0], event.target.value].filter(Boolean) as string[])} aria-label="Second category">
            <option value="">Select a category</option>
            {ordered.map((category) => (
              <option key={category.id} value={category.id} disabled={category.status !== "open" || category.id === selected[0]}>{category.name} — {category.status === "open" ? "Open" : "Closed"}</option>
            ))}
          </select>
        </label>
      ) : null}
      {selected.map((id) => <input key={id} type="hidden" name="categoryId" value={id} />)}
    </fieldset>
  );
}
