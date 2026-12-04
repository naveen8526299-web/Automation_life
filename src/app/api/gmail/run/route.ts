import { NextResponse } from 'next/server';
import type { ExecutionMode } from '@/lib/types';
import {
  runGmailDeepCleanup,
  runGmailFlow1CleanPromotions,
  runGmailFlow2StarAndRemind,
} from '@/lib/workflows';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      flow?: 'clean_promotions' | 'deep_cleanup' | 'star_and_remind';
      mode?: ExecutionMode;
      dryRun?: boolean;
      queryOverride?: string;
      maxPerRunOverride?: number;
      olderThanDays?: number;
      permanent?: boolean;
    };

    if (body.flow === 'clean_promotions') {
      const result = await runGmailFlow1CleanPromotions({
        mode: body.mode,
        dryRun: body.dryRun,
        queryOverride: body.queryOverride,
        maxPerRunOverride: body.maxPerRunOverride,
      });
      return NextResponse.json(result);
    }

    if (body.flow === 'deep_cleanup') {
      const result = await runGmailDeepCleanup({
        mode: body.mode,
        olderThanDays: body.olderThanDays,
        permanent: body.permanent,
        dryRun: body.dryRun,
      });
      return NextResponse.json(result);
    }

    if (body.flow === 'star_and_remind') {
      const result = await runGmailFlow2StarAndRemind({
        mode: body.mode,
        dryRun: body.dryRun,
        queryOverride: body.queryOverride,
        maxPerRunOverride: body.maxPerRunOverride,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid flow name' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gmail workflow failed' },
      { status: 500 },
    );
  }
}
