import { NextResponse } from 'next/server';
import { tickScheduler } from '@/lib/scheduler';

export const dynamic = 'force-dynamic';

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const auth = request.headers.get('authorization');
  return auth === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const result = await tickScheduler();
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  return GET(request);
}
