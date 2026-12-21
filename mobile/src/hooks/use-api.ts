import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

interface Result<T> {
  key: string;
  data: T | null;
  error: ApiError | null;
}

/** Fetch JSON from the backend with loading and error state (same as the website's hook). */
export function useApi<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  // Keep the last data while a new request is in flight (no flicker when filtering).
  const [lastData, setLastData] = useState<T | null>(null);

  const key = path === null ? null : `${path}#${version}`;

  useEffect(() => {
    if (path === null || key === null) return;
    let cancelled = false;
    api<T>(path)
      .then((data) => {
        if (cancelled) return;
        setResult({ key, data, error: null });
        setLastData(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const error = err instanceof ApiError ? err : new ApiError(0, "Network error. Check your connection.");
        setResult({ key, data: null, error });
      });
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const loading = key !== null && result?.key !== key;
  const data = result?.key === key ? result.data : lastData;
  const error = result?.key === key ? result.error : null;

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const setData = useCallback((update: T | ((prev: T | null) => T | null)) => {
    const apply = (prev: T | null) => (typeof update === "function" ? (update as (p: T | null) => T | null)(prev) : update);
    setLastData((prev) => apply(prev));
    setResult((prev) => (prev ? { ...prev, data: apply(prev.data) } : prev));
  }, []);

  return { data, setData, error, loading, reload };
}

export function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
