import { NextResponse } from 'next/server';
import type { ExecutionMode } from '@/lib/types';
import {
  runCareerRadarBuildProfile,
  runCareerRadarMatchJobs,
} from '@/lib/workflows';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      branch?: 'build_profile' | 'match_jobs';
      mode?: ExecutionMode;
      githubUsernameOverride?: string;
      replaceExisting?: boolean;
      tagOverride?: string;
      countOverride?: number;
      simulateFetchError?: boolean;
    };

    if (body.branch === 'build_profile') {
      const result = await runCareerRadarBuildProfile({
        mode: body.mode,
        githubUsernameOverride: body.githubUsernameOverride,
        replaceExisting: body.replaceExisting,
      });
      return NextResponse.json(result);
    }

    if (body.branch === 'match_jobs') {
      const result = await runCareerRadarMatchJobs({
        mode: body.mode,
        tagOverride: body.tagOverride,
        countOverride: body.countOverride,
        simulateFetchError: body.simulateFetchError,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid branch name' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'CareerRadar workflow failed' },
      { status: 500 },
    );
  }
}
