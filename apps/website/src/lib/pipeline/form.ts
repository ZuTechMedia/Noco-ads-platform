export function optionalHttpUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true as const, value: "" };
  // Most people type "example.com" or "www.example.com"; assume https for those.
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withScheme);
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.hostname.includes(".")) {
      return { ok: false as const, error: "Enter a full web address, such as https://example.com." };
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false as const, error: "Use an http or https URL." };
    }
    return { ok: true as const, value: url.toString() };
  } catch {
    return { ok: false as const, error: "Enter a full URL, including https://." };
  }
}

export type OnboardingInput = {
  intent: "draft" | "submit";
  businessName: string;
  legalName: string;
  contactName: string;
  email: string;
  address: string;
  phone: string;
  website: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  linkedinUrl: string;
  categoryIds: string[];
  slotKey: string;
  offer: string;
  includeQr?: boolean;
};

export function parseOnboarding(raw: OnboardingInput, categoryCount: number) {
  const website = optionalHttpUrl(raw.website);
  const facebook = optionalHttpUrl(raw.facebookUrl);
  const instagram = optionalHttpUrl(raw.instagramUrl);
  const tiktok = optionalHttpUrl(raw.tiktokUrl);
  const linkedin = optionalHttpUrl(raw.linkedinUrl);
  const urlError = [website, facebook, instagram, tiktok, linkedin].find((item) => !item.ok);
  if (urlError && !urlError.ok) return { ok: false as const, error: urlError.error };

  const fields = {
    businessName: raw.businessName.trim(),
    legalName: raw.legalName.trim(),
    contactName: raw.contactName.trim(),
    email: raw.email.trim().toLowerCase(),
    address: raw.address.trim(),
    phone: raw.phone.trim(),
    website: website.ok ? website.value : "",
    facebookUrl: facebook.ok ? facebook.value : "",
    instagramUrl: instagram.ok ? instagram.value : "",
    tiktokUrl: tiktok.ok ? tiktok.value : "",
    linkedinUrl: linkedin.ok ? linkedin.value : "",
    categoryIds: raw.categoryIds,
    slotKey: raw.slotKey.trim(),
    offer: raw.offer.trim(),
    includeQr: Boolean(raw.includeQr),
  };

  if (raw.intent === "draft") return { ok: true as const, intent: "draft" as const, fields };
  if (fields.businessName.length < 2) return { ok: false as const, error: "Add the business name." };
  if (fields.legalName.length < 2) return { ok: false as const, error: "Add the legal company name." };
  if (fields.contactName.length < 2) return { ok: false as const, error: "Add the contact name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return { ok: false as const, error: "Add a real email." };
  if (fields.phone.length < 7) return { ok: false as const, error: "Add a phone number." };
  if (fields.address.length < 4) return { ok: false as const, error: "Add the business address." };
  if (!fields.slotKey) return { ok: false as const, error: "Choose an open slot." };
  if (new Set(fields.categoryIds).size !== categoryCount) {
    return { ok: false as const, error: categoryCount === 1 ? "Choose the open category to hold." : `Choose ${categoryCount} open categories.` };
  }
  if (fields.offer.length < 2) return { ok: false as const, error: "Add this month's special offer." };
  return { ok: true as const, intent: "submit" as const, fields };
}
