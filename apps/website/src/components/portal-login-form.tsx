"use client";

import { useActionState, useEffect, useState } from "react";
import { loginAction } from "@/app/actions/portal";
import { startAccountAction } from "@/app/actions/public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PortalLoginForm({ next }: { next: string }) {
  // React resets uncontrolled fields after a form action. Echo what was typed
  // back as defaultValue so "Create account" still has the email after a
  // "no account" reply (the field is required, so an empty one blocks submit).
  const [last, setLast] = useState<"login" | "create">("login");
  const [state, action, pending] = useActionState(
    async (previous: Parameters<typeof loginAction>[0], formData: FormData) => ({
      ...(await loginAction(previous, formData).finally(() => setLast("login"))),
      email: String(formData.get("email") || ""),
    }),
    { email: "" },
  );
  const [created, createAction, creating] = useActionState(
    async (previous: Parameters<typeof startAccountAction>[0], formData: FormData) => ({
      ...(await startAccountAction(previous, formData).finally(() => setLast("create"))),
      email: String(formData.get("email") || ""),
      name: String(formData.get("name") || ""),
    }),
    { email: "", name: "" },
  );
  const typedEmail = (last === "create" ? created.email : state.email) || created.email || state.email;
  const typedName = created.name;
  const busy = pending || creating;
  const result = last === "create" ? created : state;
  const secondsLeft = useCountdown(result.retryAfter ?? 0, result);
  const waiting = secondsLeft > 0;
  const showCreate = state.noAccount || Boolean(created.error) || Boolean(created.ok);
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-serif text-4xl">Portal login</h1>
      <p className="mt-2 text-sm text-muted">We email a one-time link. The same account opens your placements on the company site and each market site.</p>
      <form action={action} className="mt-6 grid gap-3">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={typedEmail} />
        {showCreate ? (
          <div className="grid gap-2 rounded-xl border border-[var(--line)] bg-white p-3">
            <p className="text-sm">New advertiser? Add your name and we will create your account and email your link.</p>
            <Label htmlFor="name">Your name</Label>
            <Input id="name" name="name" autoComplete="name" minLength={2} defaultValue={typedName} />
            <Button type="submit" formAction={createAction} disabled={busy || waiting}>{creating ? "Creating…" : "Create account"}</Button>
          </div>
        ) : null}
        {result.error ? <p role="alert" className="text-sm text-red-800">{result.error}</p> : null}
        {result.ok ? (
          <p role="status" className="rounded-xl bg-white p-3 text-sm">
            Your login email has been sent. Please check your inbox, and wait five minutes before requesting another.
          </p>
        ) : null}
        {result.devLink ? <p className="rounded-xl bg-white p-3 text-sm break-all">Local preview link: <a className="text-[var(--brand)]" href={result.devLink}>{result.devLink}</a></p> : null}
        <Button type="submit" disabled={busy || waiting}>{waiting ? `You can request another link in ${secondsLeft}s` : "Email me a link"}</Button>
      </form>
    </main>
  );
}

/** Counts down from `seconds` each time a new result arrives. */
function useCountdown(seconds: number, key: object) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return;
    const until = Date.now() + seconds * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [seconds, key]);
  return left;
}
