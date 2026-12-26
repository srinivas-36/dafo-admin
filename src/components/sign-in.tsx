"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/components/providers";
import { Button, Field, Input, Problem } from "@/components/ui";
import { post, type Member } from "@/lib/api";

export type Step = { step: "code" | "enrol"; secret?: string; uri?: string };

export function AuthFrame({ title, note, children }: { title: string; note: ReactNode; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="rise w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3 text-xl font-extrabold tracking-tight">
          <Image src="/logo.png" alt="" width={40} height={40} className="rounded-xl" priority /> DafoTalk Admin
        </div>
        <section className="rounded-2xl border border-line bg-card p-6 shadow-card sm:p-8">
          <h1 className="text-xl font-bold">{title}</h1>
          <div className="mt-1 mb-6 text-soft">{note}</div>
          {children}
        </section>
      </div>
    </main>
  );
}

export function RecoveryCodes({ codes, done }: { codes: string[]; done: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-1 gap-2 rounded-xl bg-sunken p-4 font-mono text-sm sm:grid-cols-2">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <Button className="w-full" onClick={() => void navigator.clipboard.writeText(codes.join("\n"))}>Copy all</Button>
      <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I saved these somewhere safe</label>
      <Button look="main" className="w-full" disabled={!saved} onClick={done}>Continue</Button>
    </div>
  );
}

/** Second step for both sign-in and a new invite. */
export function CodeStep({ step }: { step: Step }) {
  const { enter } = useSession();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [picture, setPicture] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ member: Member; csrf_token: string; recovery_codes: string[] | null } | null>(null);
  const enrol = step.step === "enrol";

  useEffect(() => {
    if (step.uri) void QRCode.toDataURL(step.uri, { margin: 1, width: 200 }).then(setPicture);
  }, [step.uri]);

  function finish(data: { member: Member; csrf_token: string }) {
    enter(data.member, data.csrf_token);
    router.replace("/today");
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await post<NonNullable<typeof result>>("auth/code", { code });
      if (data.recovery_codes) setResult(data);
      else finish(data);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  if (result?.recovery_codes) {
    return (
      <AuthFrame title="Save your recovery codes" note="If you lose your phone, each code signs you in once. They are not shown again.">
        <RecoveryCodes codes={result.recovery_codes} done={() => finish(result)} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={enrol ? "Set up your authenticator" : "Enter your code"}
      note={enrol ? "Scan this with Google Authenticator, Microsoft Authenticator or a similar app." : "Open your authenticator app, or use a recovery code."}>
      <form onSubmit={submit} className="space-y-4">
        {enrol && (
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {picture && <img src={picture} alt="QR code for your authenticator app" width={200} height={200} className="mx-auto rounded-xl bg-white p-2" />}
            <p className="mt-3 text-xs text-faint">Cannot scan? Type this key:</p>
            <code className="text-sm break-all">{step.secret}</code>
          </div>
        )}
        <Field label={enrol ? "6-digit code from the app" : "Code"}>{(id) => <Input id={id} autoFocus autoComplete="one-time-code" maxLength={17} value={code} onChange={(e) => setCode(e.target.value)} className="text-center text-lg tracking-widest" />}</Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" look="main" className="w-full" busy={busy} disabled={code.length < 6}>Continue</Button>
      </form>
    </AuthFrame>
  );
}
