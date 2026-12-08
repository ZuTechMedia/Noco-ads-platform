import { DEFAULT_SLOT_CONFIG, derivedSizes, type SlotConfig } from "@/lib/layout/geometry";

export type CatalogCategory = {
  slug: string;
  name: string;
  description: string;
  groupName: string;
  ltvScore: number;
};

/** Existing slugs stay put so a booked category keeps its row. New specialties are added beside them. */
export const STARTER_CATEGORIES: CatalogCategory[] = [
  { slug: "roofing", name: "Roofing", groupName: "Home exterior", ltvScore: 96, description: "Repairs, replacements, and inspections." },
  { slug: "solar", name: "Solar", groupName: "Home exterior", ltvScore: 94, description: "Residential solar design and installation." },
  { slug: "windows", name: "Windows and doors", groupName: "Home exterior", ltvScore: 84, description: "Replacement windows, doors, and glass." },
  { slug: "gutters", name: "Gutters", groupName: "Home exterior", ltvScore: 46, description: "Gutter install, guards, and cleaning." },
  { slug: "remodeling", name: "Remodeling", groupName: "Home improvement", ltvScore: 92, description: "Whole-home and room remodeling." },
  { slug: "kitchen-remodel", name: "Kitchen remodeling", groupName: "Home improvement", ltvScore: 90, description: "Kitchen design and renovation." },
  { slug: "bath-remodel", name: "Bath remodeling", groupName: "Home improvement", ltvScore: 86, description: "Bathroom renovation." },
  { slug: "painting", name: "Painting", groupName: "Home improvement", ltvScore: 40, description: "Interior and exterior painting." },
  { slug: "flooring", name: "Flooring", groupName: "Home improvement", ltvScore: 58, description: "Hardwood, tile, and carpet." },
  { slug: "hvac", name: "HVAC", groupName: "Home systems", ltvScore: 88, description: "Heating and cooling systems." },
  { slug: "furnace-repair", name: "Furnace repair", groupName: "Home systems", ltvScore: 72, description: "Furnace service and repair." },
  { slug: "plumbing", name: "Plumbing", groupName: "Home systems", ltvScore: 70, description: "Supply lines, fixtures, and leak repair." },
  { slug: "drain-cleaning", name: "Drain cleaning", groupName: "Home systems", ltvScore: 48, description: "Clogs, camera inspection, and drain clearing." },
  { slug: "water-heaters", name: "Water heaters", groupName: "Home systems", ltvScore: 60, description: "Water heater repair and replacement." },
  { slug: "electrician", name: "Electrical", groupName: "Home systems", ltvScore: 68, description: "Panels, lighting, and wiring." },
  { slug: "plastic-surgery", name: "Plastic surgery", groupName: "Health", ltvScore: 91, description: "Cosmetic and reconstructive surgery." },
  { slug: "med-spa", name: "Med spa", groupName: "Health", ltvScore: 78, description: "Injectables, laser, and skin treatments." },
  { slug: "orthodontics", name: "Orthodontics", groupName: "Health", ltvScore: 80, description: "Braces and aligners." },
  { slug: "cosmetic-dentist", name: "Cosmetic dentist", groupName: "Health", ltvScore: 76, description: "Whitening, veneers, and smile design." },
  { slug: "dentist", name: "Family dentist", groupName: "Health", ltvScore: 66, description: "Cleanings and family dentistry." },
  { slug: "chiropractor", name: "Chiropractor", groupName: "Health", ltvScore: 44, description: "Back, neck, and alignment care." },
  { slug: "personal-injury", name: "Personal injury law", groupName: "Legal", ltvScore: 89, description: "Injury claims for households." },
  { slug: "family-law", name: "Family law", groupName: "Legal", ltvScore: 74, description: "Divorce, custody, and family matters." },
  { slug: "estate-law", name: "Estate law", groupName: "Legal", ltvScore: 71, description: "Wills, trusts, and estate planning." },
  { slug: "real-estate", name: "Real estate", groupName: "Property", ltvScore: 85, description: "Buying and selling local homes." },
  { slug: "mortgage", name: "Mortgage", groupName: "Property", ltvScore: 82, description: "Home loans and refinancing." },
  { slug: "insurance", name: "Insurance", groupName: "Property", ltvScore: 64, description: "Home, auto, and life coverage." },
  { slug: "landscaping", name: "Landscaping", groupName: "Outdoor", ltvScore: 50, description: "Lawn, beds, and seasonal cleanup." },
  { slug: "tree-service", name: "Tree service", groupName: "Outdoor", ltvScore: 52, description: "Trimming, removal, and stump grinding." },
  { slug: "pest-control", name: "Pest control", groupName: "Outdoor", ltvScore: 42, description: "Prevention and treatment for homes." },
  { slug: "auto-repair", name: "Auto repair", groupName: "Auto", ltvScore: 54, description: "Maintenance and mechanical repair." },
  { slug: "auto-body", name: "Auto body", groupName: "Auto", ltvScore: 56, description: "Collision repair and paint." },
  { slug: "cleaning", name: "Home cleaning", groupName: "Home services", ltvScore: 30, description: "Recurring and one-time home cleaning." },
  { slug: "carpet-cleaning", name: "Carpet cleaning", groupName: "Home services", ltvScore: 34, description: "Carpet and upholstery cleaning." },
  { slug: "pet-care", name: "Pet services", groupName: "Pets", ltvScore: 36, description: "Grooming, boarding, and veterinary care." },
  { slug: "fitness", name: "Fitness", groupName: "Personal", ltvScore: 32, description: "Gyms, studios, and training." },
  { slug: "salon", name: "Salon", groupName: "Personal", ltvScore: 28, description: "Hair, nails, and barber services." },
  { slug: "steak-seafood", name: "Steak & Seafood Restaurant", groupName: "Restaurants", ltvScore: 28, description: "Steakhouse and seafood dining." },
  { slug: "italian-pizza", name: "Italian / Pizza Restaurant", groupName: "Restaurants", ltvScore: 24, description: "Italian dining and pizza." },
  { slug: "mexican-restaurant", name: "Mexican Restaurant", groupName: "Restaurants", ltvScore: 24, description: "Mexican dining." },
  { slug: "restaurant", name: "Casual Restaurant", groupName: "Restaurants", ltvScore: 22, description: "Casual dining, takeout, and catering. This is the original restaurants category." },
];

export function defaultProducts(config: SlotConfig = DEFAULT_SLOT_CONFIG) {
  const sizes = derivedSizes(config);
  return [
    {
      key: "standard",
      name: "Standard",
      priceCents: 60000,
      categoryCount: 1,
      cellSpan: 1,
      split: "FULL" as const,
      sortOrder: 1,
      ...sizes.standard,
    },
    {
      key: "half",
      name: "Half",
      priceCents: 37500,
      categoryCount: 1,
      cellSpan: 1,
      split: "HALF" as const,
      sortOrder: 2,
      ...sizes.half,
    },
    {
      key: "double",
      name: "Double",
      priceCents: 115000,
      categoryCount: 2,
      cellSpan: 2,
      split: "FULL" as const,
      sortOrder: 3,
      ...sizes.double,
    },
  ];
}

export const DEPOSIT_CENTS = 5000;
export const BREAK_EVEN_SLOTS = 9;

export function effectiveIssueStatus(
  issue: { status: "OPEN" | "LOCKED" | "MAILED"; printDeadline: Date },
  now = new Date(),
) {
  if (issue.status === "MAILED" || issue.status === "LOCKED") return issue.status;
  if (now >= issue.printDeadline) return "LOCKED" as const;
  return "OPEN" as const;
}

export function toAvailabilityRow(input: { name: string; hold: "open" | "held" | "filled" | "booked" }) {
  const status = input.hold === "filled" || input.hold === "booked" ? "booked" : input.hold === "held" ? "held" : "open";
  return { name: input.name, status };
}

export const publicAdvertiserSelect = {
  id: true,
  businessName: true,
  phone: true,
  website: true,
  address: true,
  offer: true,
  description: true,
  callTrackingNumber: true,
  isDemo: true,
  status: true,
} as const;
