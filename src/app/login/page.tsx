"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/components/providers";
import { AuthFrame, CodeStep, type Step } from "@/components/sign-in";
import { Button, Field, Input, Problem } from "@/components/ui";
import { post } from "@/lib/api";

export default function LoginPage() {
  const { member } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (member) router.replace("/today"); }, [member, router]);

  if (step) return <CodeStep step={step} />;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setStep(await post<Step>("auth/login", { email, password }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <AuthFrame title="Sign in" note="For the DafoTalk team only.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" look="main" className="w-full" busy={busy}>Continue</Button>
        <p className="text-center text-xs text-faint">Forgot your password? Ask an Owner to send you a new link.</p>
      </form>
    </AuthFrame>
  );
}
