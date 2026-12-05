"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type AsyncState<T> = {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Runs the loader again, keeping the old data on screen meanwhile. */
  reload: () => void;
  setData: (next: T | undefined | ((prev: T | undefined) => T | undefined)) => void;
};

/**
 * Loads data in an effect and keeps the three states every screen needs (loading, error, data) in one place.
 * A slow response from an earlier call can never overwrite a newer one. Pass `enabled: false` to wait for something.
 * `key` is a string describing what is being loaded; the loader runs again whenever it changes.
 */
export function useAsync<T>(load: () => Promise<T>, key: string, enabled = true): AsyncState<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(undefined);
  const [loading, setLoading] = useState(enabled);
  const [version, setVersion] = useState(0);
  const latest = useRef(0);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const run = ++latest.current;
    setLoading(true);
    setError(undefined);
    loader.current().then(
      (result) => {
        if (run !== latest.current) return;
        setData(result);
        setLoading(false);
      },
      (e: unknown) => {
        if (run !== latest.current) return;
        setError(e);
        setLoading(false);
      },
    );
  }, [key, enabled, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload, setData };
}
