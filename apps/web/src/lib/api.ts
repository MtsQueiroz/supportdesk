export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api' + path, {
    ...options,
    headers,
    cache: 'no-store',
    credentials: 'same-origin',
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { message?: string | string[]; } | null;
    const message = Array.isArray(detail?.message) ? detail.message.join(' ') : detail?.message;
    if (response.status === 401 && !options.signal?.aborted && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('supportdesk:session-expired'));
    }
    throw new ApiError(response.status, message || 'The request could not be completed.');
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Could not reach SupportDesk. Please try again.';
}
