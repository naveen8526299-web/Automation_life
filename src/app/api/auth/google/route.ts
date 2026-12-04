import { NextResponse } from 'next/server';
import { buildGoogleAuthUrl } from '@/lib/google';
import { readStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const store = await readStore();
  const origin = new URL(request.url).origin;
  const baseUrl = (store.settings.appBaseUrl || origin).replace(/\/+$/, '');
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  if (!store.settings.google.clientId || !store.settings.google.clientSecret) {
    return NextResponse.redirect(
      `${origin}/?google_error=${encodeURIComponent(
        'Save your Google Client ID and Client Secret in Settings first.',
      )}`,
    );
  }

  const state = Buffer.from(JSON.stringify({ ts: Date.now() })).toString('base64url');
  const authUrl = buildGoogleAuthUrl(store.settings.google.clientId, redirectUri, state);
  return NextResponse.redirect(authUrl);
}
