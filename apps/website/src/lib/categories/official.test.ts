import { describe, expect, it } from "vitest";
import { OLD_CATEGORY_MAP, SLUG_RENAMES, UNMAPPED_OLD_SLUGS, officialCategories, officialCategoryNames } from "@/lib/categories/official";

describe("Chuck's category list", () => {
  it("keeps 75 names, fixes the two spellings, and sorts A to Z", () => {
    const names = officialCategoryNames();
    expect(names).toHaveLength(75);
    expect(names).toContain("Veterinarian/Pet Doc");
    expect(names).toContain("Coffee Shop");
    expect(names).toContain("Snow Ski/Snowboard Shop");
    expect(names).not.toContain("Veterinarin/Pet Doc");
    expect(names).not.toContain("Coffe Shop");
    expect(names).not.toContain("Winter Ski Shop");
    const sorted = officialCategories().map((category) => category.name);
    expect(sorted[0]?.startsWith("A")).toBe(true);
    expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b)));
  });

  it("renames Winter Ski Shop in place and keeps it in alphabetical order", () => {
    const categories = officialCategories();
    const ski = categories.find((category) => category.name === "Snow Ski/Snowboard Shop");
    expect(ski).toMatchObject({ slug: "snow-ski-snowboard-shop", name: "Snow Ski/Snowboard Shop" });
    expect(SLUG_RENAMES["winter-ski-shop"]).toBe("snow-ski-snowboard-shop");
    const names = categories.map((category) => category.name);
    const index = names.indexOf("Snow Ski/Snowboard Shop");
    expect(names[index - 1]).toBe("Senior Living Center");
    expect(names[index + 1]).toBe("Solar Power Installation");
  });

  it("maps the restaurant split and leaves the unclear names unmapped", () => {
    expect(OLD_CATEGORY_MAP["italian-pizza"]).toBe("Pizza Restaurant");
    expect(OLD_CATEGORY_MAP["steak-seafood"]).toBe("Steak/Seafood Restaurant");
    expect(OLD_CATEGORY_MAP["mexican-restaurant"]).toBe("Mexican Restaurant");
    expect(UNMAPPED_OLD_SLUGS).toContain("restaurant");
    expect(UNMAPPED_OLD_SLUGS).toContain("med-spa");
  });
});
