"use client";

import { CheckCircle2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Dialog, Field, Input, Problem } from "@/components/ui";
import { api, connectApi, post, setCsrf, type Member } from "@/lib/api";

type Session = {
  member: Member | null; ready: boolean; can: (code: string) => boolean;
  /** This admin's own saved choices, such as table columns. */
  prefs: Record<string, unknown>; setPref: (key: string, value: unknown) => void;
  enter: (member: Member, csrf: string) => void; leave: () => Promise<void>; toast: (text: string) => void;
};
const Context = createContext<Session | null>(null);
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("useSession needs Providers");
  return value;
}

const OPEN = ["/login", "/invite"];

export function Providers({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null);
  const [ready, setReady] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [prefs, setPrefs] = useState<Record<string, unknown>>({});
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const router = useRouter();
  const open = OPEN.includes(usePathname());

  useEffect(() => {
    connectApi({
      askPassword: () => new Promise((resolve) => { answer.current = resolve; setAsking(true); }),
      signedOut: () => { setMember(null); router.replace("/login"); },
    });
    api<{ member: Member; csrf_token: string }>("auth/me")
      .then((data) => { setCsrf(data.csrf_token); setMember(data.member); })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [router]);

  useEffect(() => {
    if (ready && !member && !open) router.replace("/login");
  }, [ready, member, open, router]);

  const id = member?.id;
  useEffect(() => {
    if (id) api<Record<string, unknown>>("preferences", { background: true }).then(setPrefs, () => undefined);
  }, [id]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 3500);
    return () => clearTimeout(timer);
  }, [note]);

  function finish(ok: boolean) {
    setAsking(false);
    answer.current?.(ok);
    answer.current = null;
  }

  const value: Session = {
    member, ready,
    prefs,
    setPref: (key, value) => {
      setPrefs((old) => ({ ...old, [key]: value }));
      post("preferences", { key, value }).catch((e: Error) => setNote(e.message));
    },
    can: (code) => !!member?.permissions.includes(code),
    enter: (next, csrf) => { setCsrf(csrf); setMember(next); },
    leave: async () => {
      await api("auth/me", { method: "DELETE" }).catch(() => undefined);
      setMember(null);
      router.replace("/login");
    },
    toast: setNote,
  };

  return (
    <Context.Provider value={value}>
      {open || member ? children : <div className="grid min-h-dvh place-items-center text-soft">Checking your sign-in…</div>}
      {asking && <PasswordDialog done={finish} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
        {note && <div className="rise flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-bg shadow-xl"><CheckCircle2 size={17} />{note}</div>}
      </div>
    </Context.Provider>
  );
}

function PasswordDialog({ done }: { done: (ok: boolean) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await post("auth/confirm", { password });
      done(true);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog title="Confirm it's you" onClose={() => done(false)}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-soft">This action is sensitive, so please enter your password again.</p>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-2"><Button onClick={() => done(false)}>Cancel</Button><Button type="submit" look="main" busy={busy} disabled={!password}>Continue</Button></div>
      </form>
    </Dialog>
  );
}
