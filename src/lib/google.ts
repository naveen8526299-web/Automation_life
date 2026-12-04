import { readStore, updateStore } from './store.ts';

export interface GmailMessageDetail {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  dateHeader: string;
  snippet: string;
  bodyText: string;
  labelIds: string[];
}

const GOOGLE_OAUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

async function fetchWithRetry(url: string, init?: RequestInit, retries = 3): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status === 503) && attempt < retries) {
      const waitMs = 1500 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
      attempt += 1;
      continue;
    }
    return res;
  }
}

export function buildGoogleAuthUrl(
  clientId: string,
  redirectUri: string,
  state: string,
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    scope: [
      'https://www.googleapis.com/auth/gmail.modify',
      'https://www.googleapis.com/auth/calendar.events',
      'https://www.googleapis.com/auth/userinfo.email',
    ].join(' '),
    state,
  });
  return `${GOOGLE_OAUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(params: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirectUri: string;
}) {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Google OAuth token exchange failed (${res.status})`,
    );
  }

  let email = '';
  try {
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (userRes.ok) {
      const userJson = (await userRes.json()) as { email?: string };
      email = userJson.email || '';
    }
  } catch {
    // Optional metadata
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiryDate: Date.now() + (data.expires_in ?? 3600) * 1000,
    email,
  };
}

export async function getValidGoogleAccessToken(): Promise<string> {
  const store = await readStore();
  const { google } = store.settings;

  if (!google.connected || (!google.accessToken && !google.refreshToken)) {
    throw new Error('Google account is not connected. Connect Gmail & Calendar in Settings.');
  }

  // Return current token if still valid for at least 60 seconds
  if (google.accessToken && google.expiryDate > Date.now() + 60_000) {
    return google.accessToken;
  }

  if (!google.refreshToken || !google.clientId || !google.clientSecret) {
    throw new Error(
      'Google OAuth session expired. Open Settings and click Reconnect Google (Testing mode tokens expire every 7 days).',
    );
  }

  const body = new URLSearchParams({
    client_id: google.clientId,
    client_secret: google.clientSecret,
    refresh_token: google.refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    if (data.error === 'invalid_grant') {
      await updateStore((s) => ({
        ...s,
        settings: {
          ...s.settings,
          google: { ...s.settings.google, connected: false, accessToken: '' },
        },
      }));
      throw new Error(
        'Google Testing-mode authorization expired (7-day limit). Click Reconnect in Google OAuth settings.',
      );
    }
    throw new Error(data.error_description || data.error || 'Failed to refresh Google access token');
  }

  const newExpiry = Date.now() + (data.expires_in ?? 3600) * 1000;
  await updateStore((s) => ({
    ...s,
    settings: {
      ...s.settings,
      google: {
        ...s.settings.google,
        accessToken: data.access_token!,
        expiryDate: newExpiry,
      },
    },
  }));

  return data.access_token;
}

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function extractPlainTextFromPayload(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const p = payload as {
    mimeType?: string;
    body?: { data?: string };
    parts?: unknown[];
  };
  if (p.mimeType === 'text/plain' && p.body?.data) {
    return decodeBase64Url(p.body.data);
  }
  if (Array.isArray(p.parts)) {
    for (const part of p.parts) {
      const text = extractPlainTextFromPayload(part);
      if (text) return text;
    }
  }
  if (p.body?.data) {
    return decodeBase64Url(p.body.data).replace(/<[^>]+>/g, ' ');
  }
  return '';
}

export async function gmailListMessages(
  accessToken: string,
  query: string,
  maxResults = 20,
): Promise<Array<{ id: string; threadId: string }>> {
  const results: Array<{ id: string; threadId: string }> = [];
  let pageToken: string | undefined;

  while (results.length < maxResults) {
    const remaining = Math.min(100, maxResults - results.length);
    const params = new URLSearchParams({
      q: query,
      maxResults: String(remaining),
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await fetchWithRetry(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = (await res.json()) as {
      messages?: Array<{ id: string; threadId: string }>;
      nextPageToken?: string;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message || `Gmail list failed (${res.status})`);
    }
    if (Array.isArray(data.messages)) {
      results.push(...data.messages);
    }
    if (!data.nextPageToken || !data.messages?.length) break;
    pageToken = data.nextPageToken;
  }

  return results.slice(0, maxResults);
}

export async function gmailGetMessage(
  accessToken: string,
  messageId: string,
  format: 'full' | 'metadata' = 'full',
): Promise<GmailMessageDetail> {
  const query =
    format === 'metadata'
      ? 'format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date'
      : 'format=full';
  const res = await fetchWithRetry(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}?${query}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  const data = (await res.json()) as {
    id: string;
    threadId: string;
    snippet?: string;
    labelIds?: string[];
    payload?: {
      headers?: Array<{ name: string; value: string }>;
    };
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || `Gmail get message failed (${res.status})`);
  }

  const headers = data.payload?.headers || [];
  const findHeader = (name: string) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  return {
    id: data.id,
    threadId: data.threadId,
    subject: findHeader('Subject') || '(No subject)',
    from: findHeader('From') || 'Unknown sender',
    dateHeader: findHeader('Date'),
    snippet: data.snippet || '',
    bodyText: format === 'full' ? extractPlainTextFromPayload(data.payload).slice(0, 4000) : '',
    labelIds: data.labelIds || [],
  };
}

export async function gmailBatchTrash(
  accessToken: string,
  messageIds: string[],
): Promise<void> {
  for (let i = 0; i < messageIds.length; i += 1000) {
    const chunk = messageIds.slice(i, i + 1000);
    const res = await fetchWithRetry(`${GMAIL_API_BASE}/messages/batchModify`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ids: chunk,
        addLabelIds: ['TRASH'],
        removeLabelIds: ['INBOX'],
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(err.error?.message || `Gmail batch trash failed (${res.status})`);
    }
  }
}

export async function gmailAddLabel(
  accessToken: string,
  messageId: string,
  labelId: 'TRASH' | 'STARRED',
): Promise<void> {
  const endpoint =
    labelId === 'TRASH'
      ? `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/trash`
      : `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/modify`;

  const res = await fetchWithRetry(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: labelId === 'TRASH' ? undefined : JSON.stringify({ addLabelIds: [labelId] }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Gmail ${labelId} action failed (${res.status})`);
  }
}

export async function gmailDeleteMessagePermanent(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Gmail delete failed (${res.status})`);
  }
}

export async function calendarCreateEvent(params: {
  accessToken: string;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  timeZone: string;
  reminderMinutes: number;
}): Promise<{ id: string; htmlLink?: string }> {
  const res = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      description: params.description,
      start: {
        dateTime: params.startIso,
        timeZone: params.timeZone,
      },
      end: {
        dateTime: params.endIso,
        timeZone: params.timeZone,
      },
      reminders: {
        useDefault: false,
        overrides: [{ method: 'popup', minutes: params.reminderMinutes }],
      },
    }),
  });

  const data = (await res.json()) as {
    id?: string;
    htmlLink?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Google Calendar create event failed (${res.status})`);
  }

  return { id: data.id, htmlLink: data.htmlLink };
}
