import { NextResponse } from 'next/server';
import {
  buildCareerRadarWorkflowJson,
  GMAIL_WORKFLOW_JSON,
} from '@/lib/n8n-workflows';
import { readStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      n8nUrl?: string;
      apiKey?: string;
      workflow?: 'gmail' | 'careerradar' | 'both';
    };

    const baseUrl = String(body.n8nUrl || '').trim().replace(/\/+$/, '');
    const apiKey = String(body.apiKey || '').trim();
    const target = body.workflow || 'both';

    if (!baseUrl || !apiKey) {
      return NextResponse.json(
        { error: 'n8n URL and n8n API Key are required.' },
        { status: 400 },
      );
    }

    const store = await readStore();
    const ghUser = store.settings.github.username || 'naveen8526299-web';
    const workflowsToPush = [
      ...(target === 'gmail' || target === 'both' ? [GMAIL_WORKFLOW_JSON] : []),
      ...(target === 'careerradar' || target === 'both'
        ? [buildCareerRadarWorkflowJson(ghUser)]
        : []),
    ];

    const created: Array<{ id: string; name: string }> = [];

    for (const wf of workflowsToPush) {
      const res = await fetch(`${baseUrl}/api/v1/workflows`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-N8N-API-KEY': apiKey,
        },
        body: JSON.stringify(wf),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        name?: string;
        message?: string;
      };
      if (!res.ok || !json.id) {
        throw new Error(
          json.message || `n8n API returned HTTP ${res.status} for "${wf.name}"`,
        );
      }
      created.push({ id: String(json.id), name: json.name || wf.name });
    }

    return NextResponse.json({ ok: true, created });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to push workflows to n8n' },
      { status: 500 },
    );
  }
}
