import { describe, expect, it } from "vitest";
import { STARTER_CATEGORIES } from "@/lib/catalog";
import { blockedCategoryIds, categoryAvailability, rankCategories } from "@/lib/categories/availability";

describe("category availability", () => {
  it("keeps the original category slugs and ranks roofing above restaurants", () => {
    expect(STARTER_CATEGORIES.some((category) => category.slug === "plumbing")).toBe(true);
    expect(STARTER_CATEGORIES.some((category) => category.slug === "drain-cleaning")).toBe(true);
    expect(STARTER_CATEGORIES.some((category) => category.slug === "dentist")).toBe(true);
    const ranked = rankCategories(STARTER_CATEGORIES.map((category, index) => ({ ...category, sortOrder: index })));
    expect(ranked[0]?.slug).toBe("roofing");
    expect(ranked.at(-1)?.slug).toBe("restaurant");
    const restaurants = ranked.filter((category) => category.groupName === "Restaurants");
    expect(restaurants.map((category) => category.slug)).toEqual(["steak-seafood", "italian-pizza", "mexican-restaurant", "restaurant"]);
    expect(restaurants.find((category) => category.slug === "restaurant")).toMatchObject({ name: "Casual Restaurant", ltvScore: 22 });
    expect(restaurants.find((category) => category.slug === "steak-seafood")!.ltvScore).toBeGreaterThan(22);
    expect(ranked.find((category) => category.slug === "hvac")!.ltvScore).toBeGreaterThan(ranked.find((category) => category.slug === "furnace-repair")!.ltvScore);
  });

  it("blocks only the claimed category unless admin marked a conflict", () => {
    const blocked = blockedCategoryIds(["plumbing"], [{ categoryId: "plumbing", otherId: "water-heaters" }]);
    expect(blocked.has("plumbing")).toBe(true);
    expect(blocked.has("water-heaters")).toBe(true);
    expect(blocked.has("drain-cleaning")).toBe(false);
  });

  it("shows a deposit as held, a paid size as booked, and a conflict as the same state", () => {
    const rows = categoryAvailability({
      categories: [
        { id: "roof", name: "Roofing", active: true, ltvScore: 96, sortOrder: 1 },
        { id: "plumb", name: "Plumbing", active: true, ltvScore: 70, sortOrder: 2 },
        { id: "drain", name: "Drain cleaning", active: true, ltvScore: 48, sortOrder: 3 },
        { id: "heat", name: "Water heaters", active: true, ltvScore: 60, sortOrder: 4 },
        { id: "old", name: "Retired", active: false, ltvScore: 99, sortOrder: 0 },
      ],
      claims: [
        { categoryId: "roof", status: "PAID", depositPaid: true, balancePaid: true },
        { categoryId: "plumb", status: "HELD", depositPaid: true, balancePaid: false },
      ],
      conflicts: [{ categoryId: "plumb", otherId: "heat" }],
    });
    expect(rows.map((row) => row.name)).toEqual(["Roofing", "Plumbing", "Water heaters", "Drain cleaning"]);
    expect(rows.find((row) => row.id === "roof")?.status).toBe("booked");
    expect(rows.find((row) => row.id === "plumb")?.status).toBe("held");
    expect(rows.find((row) => row.id === "heat")).toMatchObject({ status: "held", viaConflict: true });
    expect(rows.find((row) => row.id === "drain")?.status).toBe("open");
  });
});
