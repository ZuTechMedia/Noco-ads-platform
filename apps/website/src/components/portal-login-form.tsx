"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PortalLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-serif text-4xl">Portal login</h1>
      <p className="mt-2 text-sm text-muted">We email a one-time link. The same account opens your placements on the company site and each market site.</p>
      <form action={action} className="mt-6 grid gap-3">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
        {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
        {state.ok ? <p role="status" className="text-sm">Check your inbox for the sign-in link.</p> : null}
        {state.devLink ? <p className="rounded-xl bg-white p-3 text-sm break-all">Local preview link: <a className="text-[var(--brand)]" href={state.devLink}>{state.devLink}</a></p> : null}
        <Button type="submit" disabled={pending}>Email me a link</Button>
      </form>
    </main>
  );
}
