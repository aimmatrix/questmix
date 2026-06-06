// QuestMix — React data-fetching hooks (client glue).
// `useApi` is a manual-trigger wrapper around any api.ts call (call `execute(...)`
// from an event handler). `useAsync` auto-runs an argless loader on mount/deps
// and exposes a `reload`. Both surface { data, loading, error } so pages can
// render skeletons / errors consistently. No fetch logic lives here — these
// only orchestrate state around the promise-returning helpers in lib/api.ts.

import { useState, useCallback, useEffect } from "react";

// Manual-trigger hook: returns an `execute` you call yourself (e.g. onClick).
export function useApi<T>(apiCall: (...args: any[]) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const execute = useCallback(async (...args: any[]) => {
    setLoading(true); setError(null);
    try { const result = await apiCall(...args); setData(result); return result; }
    catch (err: any) { setError(err.message); throw err; }
    finally { setLoading(false); }
  }, [apiCall]);
  return { data, loading, error, execute };
}

// Auto-run hook: fires the (argless) loader on mount and whenever `deps` change.
// `reload` re-runs it on demand (e.g. after a mutation) without changing deps.
export function useAsync<T>(apiCall: () => Promise<T>, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setLoading(true); setError(null);
    try { const result = await apiCall(); setData(result); return result; }
    catch (err: any) { setError(err?.message ?? String(err)); }
    finally { setLoading(false); }
    // apiCall is intentionally omitted from deps: callers pass an inline closure,
    // so we key re-runs off the explicit `deps` array instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { let alive = true; void (async () => { if (alive) await run(); })(); return () => { alive = false; }; }, [run]);

  return { data, loading, error, reload: run };
}
