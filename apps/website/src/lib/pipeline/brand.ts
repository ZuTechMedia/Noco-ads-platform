export type BrandSignal = {
  at: string;
  action: "approve" | "revise";
  variant?: number;
  note?: string;
  colors?: string[];
  layout?: string;
  offerStyle?: string;
  imagery?: string;
  tone?: string;
};

export type BrandFields = {
  colors: string[];
  fonts: string[];
  tone: string;
  layout: string;
  imagery: string;
  offerStyle: string;
  notes: string;
  adminOverride: boolean;
  learned: BrandSignal[];
};

export function emptyBrand(): BrandFields {
  return { colors: [], fonts: [], tone: "", layout: "", imagery: "", offerStyle: "", notes: "", adminOverride: false, learned: [] };
}

export function applyBrandSignal(profile: BrandFields, signal: BrandSignal): BrandFields {
  const learned = [...profile.learned, signal];
  if (profile.adminOverride) return { ...profile, learned };
  if (signal.action === "approve") {
    return {
      ...profile,
      learned,
      colors: signal.colors?.length ? signal.colors : profile.colors,
      fonts: profile.fonts,
      layout: signal.layout || profile.layout,
      offerStyle: signal.offerStyle || profile.offerStyle,
      imagery: signal.imagery || profile.imagery,
      tone: signal.tone || profile.tone,
    };
  }
  const notes = [profile.notes, signal.note].map((item) => item?.trim()).filter(Boolean).join("\n");
  return { ...profile, learned, notes };
}

export function asBrand(value: {
  colors: unknown;
  fonts: unknown;
  tone: string;
  layout: string;
  imagery: string;
  offerStyle: string;
  notes: string;
  adminOverride: boolean;
  learned: unknown;
}): BrandFields {
  return {
    colors: stringList(value.colors),
    fonts: stringList(value.fonts),
    tone: value.tone,
    layout: value.layout,
    imagery: value.imagery,
    offerStyle: value.offerStyle,
    notes: value.notes,
    adminOverride: value.adminOverride,
    learned: Array.isArray(value.learned) ? (value.learned as BrandSignal[]) : [],
  };
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
