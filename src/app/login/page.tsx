"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import { Alert, LoadingBlock } from "@/components/ui/Feedback";
import { IconShield } from "@/components/ui/Icons";

function LoginForm() {
  const { user, loading, login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingBlock label={user ? "Opening dashboard…" : "Loading…"} />
      </div>
    );
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[var(--sidebar)] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 10% 10%, rgb(26 107 122 / 0.5), transparent 55%), radial-gradient(ellipse 60% 50% at 90% 90%, rgb(217 119 6 / 0.2), transparent 50%)",
          }}
        />
        <div className="page-grid pointer-events-none absolute inset-0 opacity-[0.08]" />

        <div className="relative animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-muted)] to-[var(--brand)] text-sm font-extrabold shadow-lg">
              DT
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">DafoTalk</p>
              <p className="text-[10px] font-semibold tracking-[0.16em] text-white/50 uppercase">
                Admin Console
              </p>
            </div>
          </div>
        </div>

        <div className="relative max-w-md animate-fade-in" style={{ animationDelay: "60ms" }}>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-teal-100/90 uppercase">
            <IconShield size={12} />
            Staff access only
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight xl:text-5xl">
            Command center for platform data
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/65">
            Manage countries, universities, courses, and every reference table that keeps DafoTalk
            running smoothly.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/70">
            {[
              "JWT-secured staff authentication",
              "Soft-delete, restore, and hard-delete controls",
              "Built for clear day-to-day operations",
            ].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)]/40 text-[10px]">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/35">© {new Date().getFullYear()} DafoTalk</p>
      </section>

      <section className="relative flex items-center justify-center px-4 py-12 sm:px-8">
        <div
          className="pointer-events-none absolute inset-0 lg:hidden"
          style={{
            background:
              "radial-gradient(ellipse 80% 50% at 50% 0%, rgb(13 79 92 / 0.08), transparent 55%)",
          }}
        />
        <div className="relative w-full max-w-md animate-scale-in">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)] text-sm font-extrabold text-white">
                DT
              </div>
              <div>
                <p className="font-bold text-[var(--ink)]">DafoTalk</p>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  Admin Console
                </p>
              </div>
            </div>
          </div>

          <div className="surface-panel-elevated p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">Sign in</h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Use your DafoTalk staff email and password.
            </p>

            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              {error ? <Alert>{error}</Alert> : null}

              <div>
                <Label htmlFor="email" required>
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@dafotalk.com"
                />
              </div>

              <div>
                <Label htmlFor="password" required>
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                {submitting ? "Signing in…" : "Continue to Admin"}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return <LoginForm />;
}
