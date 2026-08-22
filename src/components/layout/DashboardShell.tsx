"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { LoadingBlock } from "@/components/ui/Feedback";

const MenuContext = createContext<() => void>(() => undefined);

export function useMenuToggle() {
  return useContext(MenuContext);
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router, pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface)]">
        <LoadingBlock label={loading ? "Checking session…" : "Redirecting to sign in…"} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <div className="sticky top-0 hidden h-screen shrink-0 shadow-[4px_0_24px_rgb(7_20_26_/_0.12)] lg:block">
        <Sidebar />
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/50"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 shadow-xl">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <MenuContext.Provider value={() => setMobileOpen(true)}>
          {children}
        </MenuContext.Provider>
      </div>
    </div>
  );
}
