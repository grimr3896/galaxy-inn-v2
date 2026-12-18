// Session auth token is kept strictly in JS memory (never localStorage/sessionStorage)
let sessionToken: string | null = null;
let sessionRefreshToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

const DEVICE_TOKEN_KEY = 'pos_galaxy_device_token';
const OFFLINE_QUEUE_KEY = 'pos_galaxy_offline_tx_queue';

export function setMemorySessionToken(token: string | null, refreshToken?: string | null): void {
  sessionToken = token;
  if (refreshToken !== undefined) sessionRefreshToken = refreshToken;
  if (!token) sessionRefreshToken = null;
}

async function refreshMemorySession(): Promise<boolean> {
  if (!sessionRefreshToken) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: sessionRefreshToken }),
        });
        if (!response.ok) return false;
        const result = await response.json();
        if (!result.token || !result.refreshToken) return false;
        sessionToken = result.token;
        sessionRefreshToken = result.refreshToken;
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export function getMemorySessionToken(): string | null {
  return sessionToken;
}

export function getStoredDeviceToken(): string | null {
  try {
    return localStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeDeviceToken(token: string): void {
  try {
    localStorage.setItem(DEVICE_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota issues
  }
}

export function getOfflineQueue<T>(): T[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue<T>(items: T[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  const deviceToken = getStoredDeviceToken();
  if (deviceToken) {
    headers.set('X-Device-Token', deviceToken);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response = await fetch(url, { ...init, headers });
  if (response.status === 401 && sessionRefreshToken && !url.startsWith('/api/auth/')) {
    const refreshed = await refreshMemorySession();
    if (refreshed && sessionToken) {
      headers.set('Authorization', `Bearer ${sessionToken}`);
      response = await fetch(url, { ...init, headers });
    }
  }
  const text = await response.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errObj = data as { error?: string; code?: string };
    const err = new Error(errObj?.error || `Request failed (${response.status})`) as Error & {
      status?: number;
      code?: string;
      payload?: unknown;
    };
    err.status = response.status;
    err.code = errObj?.code;
    err.payload = data;
    throw err;
  }

  return data as T;
}

export function formatMoney(amount: number, currency = 'KSh'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString('en-KE', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-KE', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escape = (val: string | number | null | undefined) => {
    const s = val === null || val === undefined ? '' : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
