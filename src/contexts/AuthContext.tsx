"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  clearAuth,
  getStoredUser,
  persistUser,
  sessionLogout,
  sessionMe,
  sessionSignIn,
} from "@/lib/api";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function requireStaff(user: User) {
  if (user.is_staff) return user;
  throw new ApiError(
    "This account does not have admin access. Staff credentials are required.",
    403,
    null,
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached?.is_staff) {
      setUser(cached);
      setLoading(false);
    }

    const onLoginPage =
      typeof window !== "undefined" && window.location.pathname === "/login";
    const hasSession =
      typeof document !== "undefined" && /(?:^|; )sessionid=/.test(document.cookie);

    // Login page has no session to restore — skip /session/me/ (it 403s).
    if (onLoginPage && !hasSession) {
      setUser(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    sessionMe()
      .then((fresh) => {
        if (cancelled) return;
        const staff = requireStaff(fresh);
        persistUser(staff);
        setUser(staff);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuth();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const fresh = requireStaff(await sessionMe());
    persistUser(fresh);
    setUser(fresh);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const sessionUser = requireStaff(await sessionSignIn(email, password));
    persistUser(sessionUser);
    setUser(sessionUser);
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    void sessionLogout();
    clearAuth();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
