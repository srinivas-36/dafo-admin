"use client";

import { useEffect, useState } from "react";
import { AuthFrame, CodeStep, type Step } from "@/components/sign-in";
import { Button, Field, Input, Problem } from "@/components/ui";
import { post } from "@/lib/api";

export default function InvitePage() {
  const [token, setToken] = useState("");
  const [who, setWho] = useState<{ email: string; role: string } | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // After the #, so the link's secret never reaches server logs.
    const value = location.hash.slice(1);
    post<{ email: string; role: string }>("auth/invite", { token: value })
      .then((data) => { setToken(value); setWho(data); history.replaceState(null, "", "/invite"); })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (step) return <CodeStep step={step} />;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== again) return setError("The two passwords are different.");
    setBusy(true);
    setError("");
    try {
      setStep(await post<Step>("auth/invite", { token, password }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <AuthFrame title="Welcome to the team" note={who ? <>Choose a password for <b>{who.email}</b>. Your role is {who.role}.</> : "Checking your invite…"}>
      {who && (
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password" help="At least 12 characters.">{(id) => <Input id={id} type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          <Field label="Repeat password">{(id) => <Input id={id} type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />}</Field>
          <Button type="submit" look="main" className="w-full" busy={busy}>Continue</Button>
        </form>
      )}
      {error && <div className="mt-4"><Problem>{error}</Problem></div>}
    </AuthFrame>
  );
}
