'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

type Result<T> = { path: string; version: string; data?: T; error?: unknown; };

export function useResource<T>(path: string | null, refreshVersion = 0) {
  const [reloadCount, setReloadCount] = useState(0);
  const version = refreshVersion + ':' + reloadCount;
  const [result, setResult] = useState<Result<T>>();
  const current = result?.path === path ? result : undefined;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();

    void api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, version, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ path, version, error });
      },
    );
    return () => controller.abort();
  }, [path, version]);

  return {
    data: current?.data,
    error: current?.version === version ? current?.error : undefined,
    loading: path !== null && current?.version !== version,
    reload: () => setReloadCount((previous) => previous + 1),
  };
}
