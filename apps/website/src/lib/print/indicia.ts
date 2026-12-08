export const EDDM_INDICIA_LINES = ["PRSRT STD", "ECRWSS", "U.S. POSTAGE", "PAID", "EDDM RETAIL"] as const;

export const EDDM_ADDRESS = "Local Postal Customer";

export function indiciaText() {
  return [...EDDM_INDICIA_LINES, EDDM_ADDRESS].join("\n");
}
