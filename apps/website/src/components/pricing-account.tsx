"use client";

import { useActionState } from "react";
import { startAccountAction } from "@/app/actions/public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PricingAccount() {
  const [state, action, pending] = useActionState(startAccountAction, {});
  return (
    <form id="account" action={action} className="mt-6 grid max-w-xl gap-3 rounded-2xl border border-[var(--line)] bg-white p-5">
      <h2 className="font-serif text-2xl">Continue with an account</h2>
      <p className="text-sm text-muted">Create the advertiser account for this email, or sign in if that email already has one. The same login works on the company site and each market site.</p>
      <div>
        <Label htmlFor="account-name">Your name</Label>
        <Input id="account-name" name="name" required className="mt-1" />
      </div>
      <div>
        <Label htmlFor="account-email">Email</Label>
        <Input id="account-email" name="email" type="email" required className="mt-1" autoComplete="email" />
      </div>
      {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-sm">Check your inbox for the sign-in link. After you open it, category availability is on your account.</p> : null}
      {state.devLink ? <p className="text-sm break-all">Local preview link: <a className="text-[var(--brand)]" href={state.devLink}>{state.devLink}</a></p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Checking…" : "Create account or sign in"}</Button>
    </form>
  );
}
