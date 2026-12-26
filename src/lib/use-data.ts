"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** Loads a path. While a new page loads, the previous rows stay visible (`loading` is true). */
export function useData<T>(path: string | null, every?: number) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!path) return;
    let on = true;
    const load = (background: boolean) =>
      api<T>(path, { background }).then(
        (data) => on && setState({ path, data }),
        (error: Error) => on && setState((old) => ({ path, data: background ? old.data : undefined, error: error.message })),
      );
    void load(round > 0);
    const timer = every ? setInterval(() => void load(true), every) : undefined;
    return () => {
      on = false;
      clearInterval(timer);
    };
  }, [path, round, every]);

  return { data: state.data, error: state.path === path ? state.error : undefined, loading: state.path !== path, reload: () => setRound((n) => n + 1) };
}

/** The time now, moving every second. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

export function useDebounced(value: string, wait = 300) {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return late;
}
