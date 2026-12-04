import { NextResponse } from 'next/server';
import { readStore, toPublicSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const store = await readStore();
  const origin = new URL(request.url).origin;

  return NextResponse.json({
    settings: toPublicSettings(store.settings, origin),
    skills: store.skills,
    jobs: store.jobs,
    errors: store.errors,
    gmailLogs: store.gmailLogs,
    runHistory: store.runHistory,
    scheduler: store.scheduler,
  });
}
