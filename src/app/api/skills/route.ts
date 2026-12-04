import { NextResponse } from 'next/server';
import { readStore, updateStore, upsertSkills } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ skills: store.skills });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      skill?: string;
      level?: number;
      evidence?: string;
    };
    const skill = String(body.skill ?? '').trim();
    const level = Math.min(5, Math.max(0, Math.round(Number(body.level ?? 1))));
    const evidence = String(body.evidence ?? '').trim().slice(0, 250);

    if (!skill) {
      return NextResponse.json({ error: 'Skill name is required' }, { status: 400 });
    }

    const skills = await upsertSkills([{ skill, level, evidence }], false);
    return NextResponse.json({ skills });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to save skill' },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      skill?: string;
      level?: number;
      evidence?: string;
    };
    if (!body.id) {
      return NextResponse.json({ error: 'Skill ID is required' }, { status: 400 });
    }

    const updated = await updateStore((s) => ({
      ...s,
      skills: s.skills.map((item) =>
        item.id === body.id
          ? {
              ...item,
              skill: typeof body.skill === 'string' && body.skill.trim() ? body.skill.trim() : item.skill,
              level:
                typeof body.level === 'number'
                  ? Math.min(5, Math.max(0, Math.round(body.level)))
                  : item.level,
              evidence:
                typeof body.evidence === 'string'
                  ? body.evidence.slice(0, 250)
                  : item.evidence,
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    }));

    return NextResponse.json({ skills: updated.skills });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update skill' },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');

  const updated = await updateStore((s) => ({
    ...s,
    skills: id ? s.skills.filter((item) => item.id !== id) : [],
  }));

  return NextResponse.json({ skills: updated.skills });
}
