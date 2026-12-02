"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, busy] = useActionState(login, { error: "" });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Masuk Admin</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Email
            <Input name="email" type="email" autoComplete="username" required className="h-10" />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Kata sandi
            <Input name="password" type="password" autoComplete="current-password" required className="h-10" />
          </label>
          {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
          <Button type="submit" disabled={busy} className="h-10">{busy ? "Memeriksa…" : "Masuk"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
