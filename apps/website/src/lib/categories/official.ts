import { slugify } from "@/lib/format";

const RAW = [
  "Roof & Gutter", "Family Medical Practice", "Insurance Broker",
  "Garage Door", "Chiropractors", "Mortgage Lending",
  "Concrete Driveways Repair Replacement", "Cosmetic Surgery", "Financial Planning",
  "Painting", "Family Dentist", "Snow Ski/Snowboard Shop",
  "HVAC", "Orthodontist", "Bicycle Shop",
  "Plumbing", "Beauty Salon", "Camping, RV, Boating shop",
  "Electrician", "Nail Salon", "Motorcycle Shop",
  "Flooring & Install", "Fitness Club", "Storage Facility",
  "Interior Designer", "Pickleball Club", "Moving Service",
  "Tree Services", "Bakery", "Senior Living Center",
  "Landscaping", "Family Lawyer", "In-Home Care",
  "Pest Control", "Real Estate Agent", "Hardware store",
  "Carpet Cleaning", "Auto Repair Service", "Photographer",
  "Decks and Awnings", "Windshield Replacement", "Wedding-Banquet Facility",
  "Home Cleaning", "Auto Body Shop", "Furniture Store",
  "Solar Power Installation", "Towing Service", "Family Entertainment",
  "Window & Door replacement", "Auto Tire /Oil Change Shop", "Child Day Care",
  "Veterinarin/Pet Doc", "Ice Cream/Yogurt Shop", "Steak/Seafood Restaurant",
  "Pet Boarding/ Pet Day Care", "Brew Pub, Winery, Distiller", "Pizza Restaurant",
  "Home Remodeling", "Bank/Credit Union", "Mexican Restaurant",
  "Drapes & Blinds", "Live Events/Theater", "Sports Bar",
  "Catering", "Car Wash", "Chinese Restaurant",
  "Handyman Service", "Liquor Store", "Golf Shop-Course",
  "Cell Phone & Computer Repair", "Coffe Shop", "Education",
  "Charities", "Other", "App",
];

const SPELLING: Record<string, string> = {
  "Veterinarin/Pet Doc": "Veterinarian/Pet Doc",
  "Coffe Shop": "Coffee Shop",
};

export function officialCategoryNames() {
  return RAW.map((name) => SPELLING[name.trim()] ?? name.trim());
}

export function officialCategories() {
  return officialCategoryNames()
    .map((name) => ({ slug: slugify(name), name, description: name, groupName: "EDDM", ltvScore: 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Old slug → current slug. Seed renames that row in place, so the id, bookings, and market links stay. */
export const SLUG_RENAMES: Record<string, string> = {
  "winter-ski-shop": "snow-ski-snowboard-shop",
};

/** Old slug → official name. Only clear matches. Unlisted slugs are left in place and deactivated. */
export const OLD_CATEGORY_MAP: Record<string, string> = {
  roofing: "Roof & Gutter",
  solar: "Solar Power Installation",
  windows: "Window & Door replacement",
  gutters: "Roof & Gutter",
  remodeling: "Home Remodeling",
  "kitchen-remodel": "Home Remodeling",
  "bath-remodel": "Home Remodeling",
  painting: "Painting",
  flooring: "Flooring & Install",
  hvac: "HVAC",
  "furnace-repair": "HVAC",
  plumbing: "Plumbing",
  "drain-cleaning": "Plumbing",
  "water-heaters": "Plumbing",
  electrician: "Electrician",
  "plastic-surgery": "Cosmetic Surgery",
  dentist: "Family Dentist",
  orthodontics: "Orthodontist",
  chiropractor: "Chiropractors",
  "family-law": "Family Lawyer",
  "real-estate": "Real Estate Agent",
  mortgage: "Mortgage Lending",
  insurance: "Insurance Broker",
  landscaping: "Landscaping",
  "tree-service": "Tree Services",
  "pest-control": "Pest Control",
  "auto-repair": "Auto Repair Service",
  "auto-body": "Auto Body Shop",
  cleaning: "Home Cleaning",
  "carpet-cleaning": "Carpet Cleaning",
  "pet-care": "Veterinarian/Pet Doc",
  fitness: "Fitness Club",
  salon: "Beauty Salon",
  "steak-seafood": "Steak/Seafood Restaurant",
  "italian-pizza": "Pizza Restaurant",
  "mexican-restaurant": "Mexican Restaurant",
};

export const UNMAPPED_OLD_SLUGS = ["med-spa", "cosmetic-dentist", "personal-injury", "estate-law", "restaurant"];
