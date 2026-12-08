export function assertHuman(formData: FormData) {
  const trap = String(formData.get("company_website") || "").trim();
  if (trap) return "That submission was rejected.";
  const started = Number(formData.get("started_at"));
  if (!Number.isFinite(started)) return "Reload the form and try again.";
  const elapsed = Date.now() - started;
  if (elapsed < 1200) return "Please take a moment and submit the form again.";
  if (elapsed > 1000 * 60 * 60 * 12) return "This form expired. Reload the page and try again.";
  return null;
}
