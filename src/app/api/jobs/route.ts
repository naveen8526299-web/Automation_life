import { NextResponse } from 'next/server';
import { readStore, updateStore } from '@/lib/store';
import type { JobStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ jobs: store.jobs });
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      status?: JobStatus;
      deadline?: string;
    };
    if (!body.id) {
      return NextResponse.json({ error: 'Job ID is required' }, { status: 400 });
    }

    const updated = await updateStore((s) => ({
      ...s,
      jobs: s.jobs.map((job) =>
        job.id === body.id
          ? {
              ...job,
              status: body.status ?? job.status,
              deadline: typeof body.deadline === 'string' ? body.deadline : job.deadline,
              updatedAt: new Date().toISOString(),
            }
          : job,
      ),
    }));

    return NextResponse.json({ jobs: updated.jobs });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update job' },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');

  const updated = await updateStore((s) => ({
    ...s,
    jobs: id ? s.jobs.filter((item) => item.id !== id) : [],
  }));

  return NextResponse.json({ jobs: updated.jobs });
}
