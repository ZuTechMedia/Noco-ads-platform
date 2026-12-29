"use client";

import { useActionState, useState } from "react";
import { CategoryPicker, type PickerCategory } from "@/components/category-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type FormState = { error?: string; ok?: boolean };

export function SimpleForm({
  action,
  submit,
  children,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submit: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-4">
      <SpamFields />
      {children}
      {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Working…" : submit}</Button>
    </form>
  );
}

export function SpamFields() {
  return (
    <>
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="company_website">Company website</label>
        <input id="company_website" name="company_website" tabIndex={-1} autoComplete="off" />
      </div>
      <input
        type="hidden"
        name="started_at"
        defaultValue=""
        ref={(node) => {
          if (node && !node.value) node.value = String(Date.now());
        }}
      />
    </>
  );
}

export function ReserveForm({
  action,
  depositLabel,
  issues,
  marketId = "",
  marketSlug = "",
  email = "",
  saved,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  depositLabel: string;
  marketId?: string;
  marketSlug?: string;
  email?: string;
  /** A returning business's last details, to fill the form. */
  saved?: { businessName: string; contactName: string; phone: string; website: string; address: string; offer: string };
  issues: {
    id: string;
    label: string;
    products: { key: string; name: string; price: string; categories: number; width: string; height: string; spaces: number }[];
    categories: PickerCategory[];
  }[];
}) {
  const [issueId, setIssueId] = useState(issues[0]?.id ?? "");
  const issue = issues.find((item) => item.id === issueId) ?? issues[0];
  const [productKey, setProductKey] = useState(issue?.products[0]?.key ?? "standard");
  const product = issue?.products.find((item) => item.key === productKey) ?? issue?.products[0];
  const [state, formAction, pending] = useActionState(action, {});
  if (!issue || !product) return <p>No open mailing month yet.</p>;
  return (
    <form action={formAction} className="grid gap-5">
      <SpamFields />
      <input type="hidden" name="issueId" value={issue.id} />
      <input type="hidden" name="productKey" value={product.key} />
      {marketId ? <input type="hidden" name="marketId" value={marketId} /> : null}
      {marketSlug ? <input type="hidden" name="marketSlug" value={marketSlug} /> : null}
      <fieldset>
        <legend className="text-sm font-semibold">Mailing</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {issues.map((item) => (
            <Button key={item.id} type="button" variant={item.id === issue.id ? "default" : "outline"} onClick={() => setIssueId(item.id)}>
              {item.label}
            </Button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold">Size</legend>
        <div className="mt-2 grid gap-2 md:grid-cols-3">
          {issue.products.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setProductKey(item.key)}
              disabled={item.spaces < 1}
              className={`rounded-xl border p-3 text-left ${item.key === product.key ? "border-[var(--brand)] bg-white" : "border-[var(--line)]"}`}
            >
              <span className="block font-semibold">{item.name}</span>
              <span className="block text-sm">{item.price} · {item.categories} categor{item.categories === 1 ? "y" : "ies"}</span>
              <span className="block text-xs text-muted">{item.width} × {item.height} · {item.spaces} open</span>
            </button>
          ))}
        </div>
      </fieldset>
      <CategoryPicker categories={issue.categories} count={product.categories} />
      <div className="grid gap-3 md:grid-cols-2">
        <Field name="businessName" label="Business name" required defaultValue={saved?.businessName} />
        <Field name="contactName" label="Your name" required defaultValue={saved?.contactName} />
        <Field name="email" label="Email" type="email" required defaultValue={email} />
        <Field name="phone" label="Phone on the ad" type="tel" required defaultValue={saved?.phone} />
        <Field name="website" label="Website" defaultValue={saved?.website} />
        <Field name="address" label="Street address for directions" defaultValue={saved?.address} />
      </div>
      <div>
        <Label htmlFor="offer">Offer</Label>
        <Textarea id="offer" name="offer" className="mt-1" defaultValue={saved?.offer} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1" />
        <span>I agree to the Terms. The {depositLabel} deposit is not refundable. It holds my category and the specific spot, half, or pair, and it is credited toward the first month.</span>
      </label>
      {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Holding the category…" : `Continue to the ${depositLabel} deposit`}</Button>
    </form>
  );
}

function Field({ name, label, type = "text", required = false, defaultValue = "" }: { name: string; label: string; type?: string; required?: boolean; defaultValue?: string }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input className="mt-1" id={name} name={name} type={type} required={required} defaultValue={defaultValue} />
    </div>
  );
}
