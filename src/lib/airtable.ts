import type { ErrorRecord, JobRecord, SkillRecord } from './types.ts';

const AIRTABLE_API_BASE = 'https://api.airtable.com/v0';

async function airtableFetch<T>(
  path: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${AIRTABLE_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: { message?: string; type?: string };
  };
  if (!res.ok) {
    throw new Error(
      data.error?.message || data.error?.type || `Airtable API error (${res.status})`,
    );
  }
  return data;
}

export async function testAirtableConnection(token: string, baseId: string) {
  const res = await airtableFetch<{
    tables: Array<{ id: string; name: string; fields: Array<{ name: string; type: string }> }>;
  }>(`/meta/bases/${encodeURIComponent(baseId)}/tables`, token);
  return res.tables.map((t) => ({
    id: t.id,
    name: t.name,
    fields: t.fields.map((f) => f.name),
  }));
}

export async function syncSkillsToAirtable(
  token: string,
  baseId: string,
  skills: SkillRecord[],
): Promise<number> {
  if (skills.length === 0) return 0;
  let synced = 0;
  // Airtable upsert accepts max 10 records per request
  for (let i = 0; i < skills.length; i += 10) {
    const batch = skills.slice(i, i + 10);
    await airtableFetch(`/${encodeURIComponent(baseId)}/Profile`, token, {
      method: 'PATCH',
      body: JSON.stringify({
        performUpsert: { fieldsToMergeOn: ['skill'] },
        records: batch.map((s) => ({
          fields: {
            skill: s.skill,
            level: s.level,
            evidence: s.evidence,
          },
        })),
      }),
    });
    synced += batch.length;
  }
  return synced;
}

export async function upsertJobsToAirtable(
  token: string,
  baseId: string,
  jobs: JobRecord[],
): Promise<number> {
  if (jobs.length === 0) return 0;
  let synced = 0;
  for (let i = 0; i < jobs.length; i += 10) {
    const batch = jobs.slice(i, i + 10);
    await airtableFetch(`/${encodeURIComponent(baseId)}/Jobs`, token, {
      method: 'PATCH',
      body: JSON.stringify({
        performUpsert: { fieldsToMergeOn: ['link'] },
        records: batch.map((j) => ({
          fields: {
            role: j.role,
            date: j.date,
            company: j.company,
            source: j.source,
            link: j.link,
            score: j.score,
            matched: j.matched,
            missing: j.missing,
            ...(j.deadline ? { deadline: j.deadline } : {}),
            action: j.action,
          },
        })),
      }),
    });
    synced += batch.length;
  }
  return synced;
}

export async function logErrorToAirtable(
  token: string,
  baseId: string,
  err: Pick<ErrorRecord, 'time' | 'url' | 'message'>,
): Promise<void> {
  await airtableFetch(`/${encodeURIComponent(baseId)}/Errors`, token, {
    method: 'POST',
    body: JSON.stringify({
      records: [
        {
          fields: {
            time: err.time,
            url: err.url,
            message: err.message,
          },
        },
      ],
    }),
  });
}
