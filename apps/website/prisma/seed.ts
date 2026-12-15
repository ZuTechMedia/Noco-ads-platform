import { config } from "dotenv";
import { PrismaClient, type MarketStatus, type Prisma } from "@prisma/client";
import { BREAK_EVEN_SLOTS, DEPOSIT_CENTS, defaultProducts } from "../src/lib/catalog";
import { OLD_CATEGORY_MAP, SLUG_RENAMES, UNMAPPED_OLD_SLUGS, officialCategories } from "../src/lib/categories/official";
import { DEFAULT_SLOT_CONFIG } from "../src/lib/layout/geometry";
import { denverNoon } from "../src/lib/format";

config();

const db = new PrismaClient({ datasourceUrl: process.env.MIGRATE_URL });

const routes = {
  verified: false,
  note: "Planning set only. Confirm carrier routes in the USPS EDDM tool before the first mailing. Routes must not overlap another market.",
  routes: [] as string[],
};

const householdNote =
  "Planning estimate of about 10,000 homes. Confirm the carrier-route count with USPS before the first drop.";

type MarketSeed = {
  slug: string;
  name: string;
  domain: string | null;
  status: MarketStatus;
  themeKey: string;
  tagline: string;
  description: string;
  city: string;
  zips: string[];
  sortOrder: number;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  paperColor: string;
  inkColor: string;
  mutedColor: string;
  italicColor: string;
  statColor: string;
};

const markets: MarketSeed[] = [
  {
    slug: "old-town",
    name: "Old Town Dispatch",
    domain: "oldtowndispatch.com",
    status: "ACTIVE",
    themeKey: "dispatch",
    tagline: "Your neighborhood. Your postcard. Your category.",
    description:
      "The Old Town and northeast Fort Collins edition, ZIP 80521 and 80524. Those ZIPs are split by carrier route from the other Fort Collins cards. The route list is still a planning set.",
    city: "Fort Collins",
    zips: ["80521", "80524"],
    sortOrder: 1,
    primaryColor: "#7A4314",
    deepColor: "#4E2A0C",
    accentColor: "#E4A428",
    paperColor: "#FBF6EE",
    inkColor: "#241C14",
    mutedColor: "#6E5C49",
    italicColor: "#F3D7A1",
    statColor: "#3E220C",
  },
  {
    slug: "foothills",
    name: "Foothills Flyer",
    domain: "foothillsflyer.com",
    status: "ACTIVE",
    themeKey: "foothills",
    tagline: "West Fort Collins, from the foothills to the neighborhood grid.",
    description:
      "West Fort Collins and the foothills. ZIP 80526, plus the western carrier routes that also fall inside 80521. Those routes are not confirmed and must not overlap Old Town Dispatch.",
    city: "Fort Collins",
    zips: ["80526", "80521"],
    sortOrder: 2,
    primaryColor: "#1E5C3E",
    deepColor: "#123528",
    accentColor: "#D4B483",
    paperColor: "#F3F6F3",
    inkColor: "#14241C",
    mutedColor: "#5C6F64",
    italicColor: "#D7E6DC",
    statColor: "#0F241C",
  },
  {
    slug: "harmony",
    name: "Harmony Herald",
    domain: "harmonyherald.net",
    status: "ACTIVE",
    themeKey: "harmony",
    tagline: "The Harmony corridor, once a month.",
    description:
      "Southeast Fort Collins and the Harmony Road corridor. ZIP 80525 and 80528. Carrier routes are a planning set until USPS confirms them.",
    city: "Fort Collins",
    zips: ["80525", "80528"],
    sortOrder: 3,
    primaryColor: "#1A3E68",
    deepColor: "#0C1B30",
    accentColor: "#C5D0DC",
    paperColor: "#F4F6F8",
    inkColor: "#141C28",
    mutedColor: "#5C6A7A",
    italicColor: "#D5DEE8",
    statColor: "#0C1828",
  },
  {
    slug: "ram",
    name: "Ram Roundup",
    domain: "ramroundup.net",
    status: "ACTIVE",
    themeKey: "ram",
    tagline: "The campus-adjacent neighborhoods.",
    description:
      "Neighborhoods beside the Colorado State University campus. ZIP 80523 and the campus-edge routes in 80521. This is an independent postcard, not a university publication, and it does not use university marks.",
    city: "Fort Collins",
    zips: ["80523", "80521"],
    sortOrder: 4,
    primaryColor: "#1E4D2B",
    deepColor: "#14351E",
    accentColor: "#C4B27A",
    paperColor: "#F7F5EF",
    inkColor: "#172016",
    mutedColor: "#5E6A5A",
    italicColor: "#E6D7A8",
    statColor: "#102616",
  },
  planned("loveland", "Loveland", ["80537", "80538"], 10),
  planned("greeley", "Greeley", ["80631", "80634"], 11),
  planned("windsor", "Windsor", ["80550"], 12),
  planned("timnath", "Timnath", ["80547"], 13),
  planned("johnstown", "Johnstown", ["80534"], 14),
  planned("berthoud", "Berthoud", ["80513"], 15),
];

function planned(slug: string, city: string, zips: string[], sortOrder: number): MarketSeed {
  return {
    slug,
    name: city,
    domain: null,
    status: "PLANNED",
    themeKey: "hub",
    tagline: "Planned market",
    description: `${city} is on the expansion list. It does not have a domain or a mailing yet.`,
    city,
    zips,
    sortOrder,
    primaryColor: "#1C4E89",
    deepColor: "#0E2438",
    accentColor: "#8FB4D9",
    paperColor: "#F5F7FB",
    inkColor: "#152033",
    mutedColor: "#5E6E80",
    italicColor: "#D7E6F5",
    statColor: "#101820",
  };
}

const issues = [
  { year: 2026, month: 12, drop: denverNoon(2026, 12, 2), deadline: denverNoon(2026, 11, 18), status: "LOCKED" as const },
  { year: 2027, month: 1, drop: denverNoon(2027, 1, 6), deadline: denverNoon(2026, 12, 23), status: "OPEN" as const },
  { year: 2027, month: 2, drop: denverNoon(2027, 2, 3), deadline: denverNoon(2027, 1, 20), status: "OPEN" as const },
];

function configured(name: string, fallback: string) {
  const value = process.env[name]?.trim();
  return value || fallback;
}

async function main() {
  const contactEmail = configured("CONTACT_EMAIL", "info@nocoadsco.com");
  const contactPhone = configured("CONTACT_PHONE", "(970) 803-8500");
  const ownerEmail = configured("OWNER_EMAIL", "chuck@nocoadsco.com");
  const tenant = await db.tenant.upsert({
    where: { slug: "noco" },
    update: {
      name: "NOCO Ads Company",
      legalName: "NOCO Ads Company",
      hubDomain: "nocoadsco.com",
      contactEmail,
      contactPhone,
      ownerEmail,
    },
    create: {
      slug: "noco",
      name: "NOCO Ads Company",
      legalName: "NOCO Ads Company",
      hubDomain: "nocoadsco.com",
      tagline: "Northern Colorado's shared mailer",
      description:
        "NOCO Ads Company mails a shared 12×9 postcard to about 10,000 homes in each Fort Collins market, the first week of every month. A business buys one category. The category is exclusive for that edition.",
      regionLabel: "Northern Colorado",
      primaryColor: "#1C4E89",
      deepColor: "#0E2438",
      accentColor: "#8FB4D9",
      paperColor: "#F5F7FB",
      inkColor: "#152033",
      mutedColor: "#5E6E80",
      italicColor: "#D7E6F5",
      statColor: "#101820",
      contactEmail,
      contactPhone,
      ownerEmail,
      depositCents: DEPOSIT_CENTS,
      breakEvenSlots: BREAK_EVEN_SLOTS,
    },
  });

  const official = officialCategories();
  for (const [oldSlug, newSlug] of Object.entries(SLUG_RENAMES)) {
    const current = await db.category.findUnique({ where: { tenantId_slug: { tenantId: tenant.id, slug: oldSlug } } });
    if (!current) continue;
    const taken = await db.category.findUnique({ where: { tenantId_slug: { tenantId: tenant.id, slug: newSlug } } });
    if (taken && taken.id !== current.id) {
      throw new Error(`Cannot rename category ${oldSlug} to ${newSlug}; that slug is already in use.`);
    }
    await db.category.update({ where: { id: current.id }, data: { slug: newSlug } });
  }
  for (const [index, category] of official.entries()) {
    await db.category.upsert({
      where: { tenantId_slug: { tenantId: tenant.id, slug: category.slug } },
      update: { name: category.name, description: category.description, groupName: category.groupName, sortOrder: index + 1, active: true },
      create: { tenantId: tenant.id, ...category, sortOrder: index + 1 },
    });
  }
  const byName = new Map((await db.category.findMany({ where: { tenantId: tenant.id } })).map((category) => [category.name, category]));
  const oldRows = await db.category.findMany({ where: { tenantId: tenant.id, slug: { notIn: official.map((category) => category.slug) } } });
  for (const old of oldRows) {
    const targetName = OLD_CATEGORY_MAP[old.slug];
    const target = targetName ? byName.get(targetName) : undefined;
    if (target) {
      const placements = await db.placementCategory.findMany({ where: { categoryId: old.id } });
      for (const row of placements) {
        const clash = await db.placementCategory.findFirst({ where: { placementId: row.placementId, categoryId: target.id } });
        if (clash) continue;
        const issueClash = await db.placementCategory.findFirst({
          where: { issueId: row.issueId, categoryId: target.id, placementId: { not: row.placementId } },
        });
        if (issueClash) continue;
        await db.placementCategory.update({ where: { placementId_categoryId: { placementId: row.placementId, categoryId: old.id } }, data: { categoryId: target.id } });
      }
      await db.waitlistEntry.updateMany({ where: { categoryId: old.id }, data: { categoryId: target.id } });
      await db.categoryRenewal.updateMany({ where: { categoryId: old.id }, data: { categoryId: target.id } }).catch(() => undefined);
    }
    const stillUsed = await db.placementCategory.count({ where: { categoryId: old.id } });
    if (stillUsed === 0 && !UNMAPPED_OLD_SLUGS.includes(old.slug)) {
      await db.category.update({ where: { id: old.id }, data: { active: false } });
    }
    if (UNMAPPED_OLD_SLUGS.includes(old.slug)) {
      await db.category.update({ where: { id: old.id }, data: { active: false } });
    }
    if (!targetName) console.log(`No category match for ${old.slug} (${old.name}). Left inactive.`);
  }
  const categories = await db.category.findMany({ where: { tenantId: tenant.id, active: true } });

  for (const market of markets) {
    const saved = await db.market.upsert({
      where: { tenantId_slug: { tenantId: tenant.id, slug: market.slug } },
      update: {
        name: market.name,
        domain: market.domain,
        status: market.status,
        themeKey: market.themeKey,
        tagline: market.tagline,
        description: market.description,
        city: market.city,
        zips: market.zips,
        sortOrder: market.sortOrder,
        primaryColor: market.primaryColor,
        deepColor: market.deepColor,
        accentColor: market.accentColor,
        paperColor: market.paperColor,
        inkColor: market.inkColor,
        mutedColor: market.mutedColor,
        italicColor: market.italicColor,
        statColor: market.statColor,
      },
      create: {
        tenantId: tenant.id,
        ...market,
        state: "CO",
        carrierRoutes: routes,
        householdCount: 10000,
        householdNote,
        slotConfig: DEFAULT_SLOT_CONFIG as unknown as Prisma.InputJsonValue,
        printLeadDays: 14,
      },
    });

    for (const [index, category] of categories.entries()) {
      await db.marketCategory.upsert({
        where: { marketId_categoryId: { marketId: saved.id, categoryId: category.id } },
        update: {},
        create: {
          tenantId: tenant.id,
          marketId: saved.id,
          categoryId: category.id,
          enabled: market.status === "ACTIVE",
          sortOrder: index + 1,
        },
      });
    }

    if (market.status !== "ACTIVE") continue;

    for (const product of defaultProducts()) {
      await db.adProduct.upsert({
        where: { marketId_key: { marketId: saved.id, key: product.key } },
        update: {},
        create: {
          tenantId: tenant.id,
          marketId: saved.id,
          key: product.key,
          name: product.name,
          priceCents: product.priceCents,
          categoryCount: product.categoryCount,
          cellSpan: product.cellSpan,
          split: product.split,
          widthIn: product.widthIn,
          heightIn: product.heightIn,
          sortOrder: product.sortOrder,
        },
      });
    }

    for (const issue of issues) {
      await db.issue.upsert({
        where: { marketId_year_month: { marketId: saved.id, year: issue.year, month: issue.month } },
        update: {},
        create: {
          tenantId: tenant.id,
          marketId: saved.id,
          year: issue.year,
          month: issue.month,
          status: issue.status,
          printDeadline: issue.deadline,
          dropDate: issue.drop,
        },
      });
    }
  }

  const adminEmail = (process.env.ADMIN_EMAIL || "dev-admin@example.com").toLowerCase();
  await db.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: adminEmail } },
    update: { role: "SUPERADMIN", name: process.env.ADMIN_NAME || "NOCO Admin" },
    create: {
      tenantId: tenant.id,
      email: adminEmail,
      name: process.env.ADMIN_NAME || "NOCO Admin",
      role: "SUPERADMIN",
    },
  });

  console.log(`Seeded ${tenant.name} with ${markets.length} markets. Admin login: ${adminEmail}`);
}

main()
  .then(() => db.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
