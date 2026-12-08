"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminLoginPage() {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-serif text-4xl">Admin sign-in</h1>
      <p className="mt-2 text-sm text-muted">Use the admin email on this company&apos;s hub domain.</p>
      <form action={action} className="mt-6 grid gap-3">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="username" />
        {state.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
        {state.devLink ? <p className="break-all rounded-xl bg-white p-3 text-sm">Local preview link: <a href={state.devLink}>{state.devLink}</a></p> : null}
        <Button type="submit" disabled={pending}>Email me a link</Button>
      </form>
    </main>
  );
}
