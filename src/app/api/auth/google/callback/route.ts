import { NextResponse } from 'next/server';
import { exchangeGoogleCode } from '@/lib/google';
import { readStore, updateStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code');
  const errParam = url.searchParams.get('error');

  if (errParam) {
    return NextResponse.redirect(
      `${origin}/?google_error=${encodeURIComponent(errParam)}`,
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/?google_error=${encodeURIComponent('Missing OAuth authorization code')}`,
    );
  }

  try {
    const store = await readStore();
    const baseUrl = (store.settings.appBaseUrl || origin).replace(/\/+$/, '');
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const tokens = await exchangeGoogleCode({
      clientId: store.settings.google.clientId,
      clientSecret: store.settings.google.clientSecret,
      code,
      redirectUri,
    });

    await updateStore((s) => ({
      ...s,
      settings: {
        ...s.settings,
        google: {
          ...s.settings.google,
          connected: true,
          email: tokens.email || s.settings.google.email,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken || s.settings.google.refreshToken,
          expiryDate: tokens.expiryDate,
          connectedAt: new Date().toISOString(),
        },
      },
    }));

    return NextResponse.redirect(`${origin}/?google=connected`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'OAuth connection failed';
    return NextResponse.redirect(
      `${origin}/?google_error=${encodeURIComponent(message)}`,
    );
  }
}
