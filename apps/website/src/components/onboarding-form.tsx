"use client";

import { useActionState, useState } from "react";
import { saveOnboardingAction } from "@/app/actions/pipeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/components/forms";
import { ShrinkImages } from "@/components/shrink-images";

const TEXT_FIELDS = [
  "businessName", "legalName", "contactName", "email", "phone", "website", "address",
  "facebookUrl", "instagramUrl", "tiktokUrl", "linkedinUrl", "offer",
] as const;

export function OnboardingForm({
  placementId,
  categoryCount,
  values,
  slots,
  categories,
}: {
  placementId: string;
  categoryCount: number;
  values: {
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
    offer: string;
    slotKey: string;
    categoryIds: string[];
    logoOnFile: boolean;
    includeQr: boolean;
    photoCount: number;
  };
  slots: { key: string; label: string; side: string }[];
  categories: { id: string; name: string }[];
}) {
  // React resets the form after each action. Keep what was typed as the new
  // defaults so a validation error does not wipe the customer's answers.
  const [state, action, pending] = useActionState(
    async (previous: FormState & { typed?: Record<string, string> }, formData: FormData) => {
      const typed: Record<string, string> = {};
      for (const key of TEXT_FIELDS) typed[key] = String(formData.get(key) ?? "");
      return { ...(await saveOnboardingAction(previous, formData)), typed };
    },
    {} as FormState & { typed?: Record<string, string> },
  );
  values = { ...values, ...state.typed };
  const [slotKey, setSlotKey] = useState(values.slotKey);
  const [categoryIds, setCategoryIds] = useState(values.categoryIds);
  const front = slots.filter((slot) => slot.side === "FRONT");
  const back = slots.filter((slot) => slot.side === "BACK");

  function toggleCategory(id: string) {
    setCategoryIds((current) => {
      if (categoryCount === 1) return [id];
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= categoryCount) return [...current.slice(1), id];
      return [...current, id];
    });
  }

  return (
    <form action={action} className="grid gap-6">
      <input type="hidden" name="placementId" value={placementId} />
      <input type="hidden" name="slotKey" value={slotKey} />
      {categoryIds.map((id) => <input key={id} type="hidden" name="categoryId" value={id} />)}
      <section className="rounded-2xl bg-white p-5">
        <h2 className="font-serif text-2xl">Business</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field id="businessName" label="Business name" defaultValue={values.businessName} required />
          <Field id="legalName" label="Company name (legal)" defaultValue={values.legalName} required />
          <Field id="contactName" label="Contact name" defaultValue={values.contactName} required />
          <Field id="email" label="Email" type="email" defaultValue={values.email} required />
          <Field id="phone" label="Phone" defaultValue={values.phone} required />
          <Field id="website" label="Website" defaultValue={values.website} placeholder="https://" />
          <div className="md:col-span-2"><Field id="address" label="Address" defaultValue={values.address} required /></div>
        </div>
      </section>
      <section className="rounded-2xl bg-white p-5">
        <h2 className="font-serif text-2xl">Pages</h2>
        <p className="mt-1 text-sm text-[#5c564e]">Social files are made only for the pages you list, and only after the ad is paid in full.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field id="facebookUrl" label="Facebook page" defaultValue={values.facebookUrl} placeholder="https://" />
          <Field id="instagramUrl" label="Instagram page" defaultValue={values.instagramUrl} placeholder="https://" />
          <Field id="tiktokUrl" label="TikTok page" defaultValue={values.tiktokUrl} placeholder="https://" />
          <Field id="linkedinUrl" label="LinkedIn page" defaultValue={values.linkedinUrl} placeholder="https://" />
        </div>
      </section>
      <section className="rounded-2xl bg-white p-5">
        <h2 className="font-serif text-2xl">Postcard</h2>
        <p className="mt-1 text-sm text-[#5c564e]">The deposit already holds a slot and a category. Change them only to another open choice for the size you paid for.</p>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Open slot</legend>
          <SlotGroup title="Front" slots={front} selected={slotKey} onSelect={setSlotKey} />
          <SlotGroup title="Back" slots={back} selected={slotKey} onSelect={setSlotKey} />
        </fieldset>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">{categoryCount === 1 ? "Exclusive category" : `Exclusive categories (${categoryCount})`}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((category) => {
              const selected = categoryIds.includes(category.id);
              return (
                <button key={category.id} type="button" onClick={() => toggleCategory(category.id)} className={`rounded-full border px-3 py-1 text-sm ${selected ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-[var(--line)]"}`}>
                  {category.name}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="mt-4">
          <Label htmlFor="offer">Special offer for the month</Label>
          <Textarea id="offer" name="offer" required defaultValue={values.offer} className="mt-1" />
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" name="includeQr" defaultChecked={values.includeQr} />
            <span>Add a QR code to my ad (optional). Customers can scan it to open your website or call you.</span>
          </label>
        </div>
      </section>
      <section className="rounded-2xl bg-white p-5">
        <h2 className="font-serif text-2xl">Pictures</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor="logo">Logo</Label>
            <Input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1" />
            {values.logoOnFile ? <p className="mt-1 text-xs text-[#5c564e]">A logo is already on file. Upload a new one to replace it.</p> : null}
          </div>
          <div>
            <Label htmlFor="photos">Pictures</Label>
            <Input id="photos" name="photos" type="file" accept="image/png,image/jpeg,image/webp" multiple className="mt-1" />
            {values.photoCount ? <p className="mt-1 text-xs text-[#5c564e]">{values.photoCount} picture{values.photoCount === 1 ? "" : "s"} on file.</p> : null}
          </div>
        </div>
      </section>
      <ShrinkImages />
      {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-sm">Draft saved. The slot and category stay held.</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>Save draft</Button>
        <Button type="submit" name="intent" value="submit" disabled={pending}>{pending ? "Working…" : "Submit onboarding"}</Button>
      </div>
    </form>
  );
}

function Field({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} className="mt-1" {...props} />
    </div>
  );
}

function SlotGroup({ title, slots, selected, onSelect }: { title: string; slots: { key: string; label: string }[]; selected: string; onSelect: (key: string) => void }) {
  if (!slots.length) return null;
  return (
    <div className="mt-3">
      <p className="text-xs uppercase tracking-wide text-[#5c564e]">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {slots.map((slot) => (
          <button key={slot.key} type="button" onClick={() => onSelect(slot.key)} className={`rounded-full border px-3 py-1 text-sm ${selected === slot.key ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-[var(--line)]"}`}>
            {slot.label}
          </button>
        ))}
      </div>
    </div>
  );
}
