export type AdminAuthMode = 'env' | 'claimed' | 'unclaimed';

export interface AdminSessionResult {
  mode: Exclude<AdminAuthMode, 'unclaimed'>;
  token: string;
  expiresAt: number;
}

async function postJson<T>(
  url: string,
  body?: Record<string, unknown>,
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.error === 'string' && data.error.trim().length > 0
        ? data.error
        : 'Unable to complete verification.';
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchAdminAuthMode(): Promise<AdminAuthMode> {
  const data = await postJson<{ mode: AdminAuthMode }>('/api/admin/status');
  return data.mode;
}

export async function setupAdminPassword(password: string): Promise<AdminSessionResult> {
  return postJson<AdminSessionResult>('/api/admin/setup', { password });
}

export async function unlockAdminWithPassword(password: string): Promise<AdminSessionResult> {
  return postJson<AdminSessionResult>('/api/admin/unlock', { password });
}

export async function lockAdminSession(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await postJson('/api/admin/lock', undefined, token);
  } catch {
    // Clearing client state is sufficient even if the server already expired the token.
  }
}
