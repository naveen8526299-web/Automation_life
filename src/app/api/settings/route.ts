import { NextResponse } from 'next/server';
import { testAirtableConnection } from '@/lib/airtable';
import { readStore, toPublicSettings, updateStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const origin = new URL(request.url).origin;

    const updated = await updateStore((current) => {
      const s = structuredClone(current);

      if (typeof body.timezone === 'string' && body.timezone.trim()) {
        s.settings.timezone = body.timezone.trim();
      }
      if (typeof body.appBaseUrl === 'string' && body.appBaseUrl.trim()) {
        s.settings.appBaseUrl = body.appBaseUrl.trim().replace(/\/+$/, '');
      }

      if (body.google && typeof body.google === 'object') {
        const g = body.google as Record<string, unknown>;
        if (typeof g.clientId === 'string') s.settings.google.clientId = g.clientId.trim();
        if (typeof g.clientSecret === 'string' && g.clientSecret.trim()) {
          s.settings.google.clientSecret = g.clientSecret.trim();
        }
        if (typeof g.testingMode === 'boolean') s.settings.google.testingMode = g.testingMode;
      }

      if (body.gemini && typeof body.gemini === 'object') {
        const gm = body.gemini as Record<string, unknown>;
        if (typeof gm.apiKey === 'string' && gm.apiKey.trim()) {
          s.settings.gemini.apiKey = gm.apiKey.trim();
        }
        if (typeof gm.model === 'string' && gm.model.trim()) {
          s.settings.gemini.model = gm.model.trim();
        }
      }

      if (body.github && typeof body.github === 'object') {
        const gh = body.github as Record<string, unknown>;
        if (typeof gh.username === 'string') s.settings.github.username = gh.username.trim();
      }

      if (body.airtable && typeof body.airtable === 'object') {
        const at = body.airtable as Record<string, unknown>;
        if (typeof at.token === 'string' && at.token.trim()) {
          s.settings.airtable.token = at.token.trim();
        }
        if (typeof at.baseId === 'string') s.settings.airtable.baseId = at.baseId.trim();
        if (typeof at.enabled === 'boolean') s.settings.airtable.enabled = at.enabled;
      }

      if (body.gmailFlow1 && typeof body.gmailFlow1 === 'object') {
        const f1 = body.gmailFlow1 as Record<string, unknown>;
        if (typeof f1.enabled === 'boolean') s.settings.gmailFlow1.enabled = f1.enabled;
        if (typeof f1.hour === 'number') s.settings.gmailFlow1.hour = Math.min(23, Math.max(0, f1.hour));
        if (typeof f1.minute === 'number') s.settings.gmailFlow1.minute = Math.min(59, Math.max(0, f1.minute));
        if (typeof f1.query === 'string' && f1.query.trim()) s.settings.gmailFlow1.query = f1.query.trim();
        if (typeof f1.olderThanDays === 'number') s.settings.gmailFlow1.olderThanDays = Math.max(1, f1.olderThanDays);
        if (typeof f1.maxPerRun === 'number') s.settings.gmailFlow1.maxPerRun = Math.min(1000, Math.max(1, f1.maxPerRun));
      }

      if (body.gmailFlow2 && typeof body.gmailFlow2 === 'object') {
        const f2 = body.gmailFlow2 as Record<string, unknown>;
        if (typeof f2.enabled === 'boolean') s.settings.gmailFlow2.enabled = f2.enabled;
        if (typeof f2.intervalMinutes === 'number') {
          s.settings.gmailFlow2.intervalMinutes = Math.max(5, f2.intervalMinutes);
        }
        if (typeof f2.query === 'string' && f2.query.trim()) s.settings.gmailFlow2.query = f2.query.trim();
        if (typeof f2.maxPerRun === 'number') s.settings.gmailFlow2.maxPerRun = Math.min(200, Math.max(1, f2.maxPerRun));
        if (typeof f2.reminderMinutes === 'number') s.settings.gmailFlow2.reminderMinutes = Math.max(0, f2.reminderMinutes);
        if (typeof f2.onlyCreateEventsForMeetings === 'boolean') {
          s.settings.gmailFlow2.onlyCreateEventsForMeetings = f2.onlyCreateEventsForMeetings;
        }
        if (typeof f2.defaultDurationMinutes === 'number') {
          s.settings.gmailFlow2.defaultDurationMinutes = Math.max(15, f2.defaultDurationMinutes);
        }
      }

      if (body.careerRadar && typeof body.careerRadar === 'object') {
        const cr = body.careerRadar as Record<string, unknown>;
        if (typeof cr.enabled === 'boolean') s.settings.careerRadar.enabled = cr.enabled;
        if (typeof cr.hour === 'number') s.settings.careerRadar.hour = Math.min(23, Math.max(0, cr.hour));
        if (typeof cr.minute === 'number') s.settings.careerRadar.minute = Math.min(59, Math.max(0, cr.minute));
        if (typeof cr.jobTag === 'string' && cr.jobTag.trim()) s.settings.careerRadar.jobTag = cr.jobTag.trim();
        if (typeof cr.jobCount === 'number') s.settings.careerRadar.jobCount = Math.min(50, Math.max(1, cr.jobCount));
        if (typeof cr.jobLimitForAi === 'number') s.settings.careerRadar.jobLimitForAi = Math.min(25, Math.max(1, cr.jobLimitForAi));
        if (typeof cr.minScoreToApply === 'number') s.settings.careerRadar.minScoreToApply = Math.min(100, Math.max(0, cr.minScoreToApply));
      }

      if (body.scheduler && typeof body.scheduler === 'object') {
        const sc = body.scheduler as Record<string, unknown>;
        if (typeof sc.active === 'boolean') s.scheduler.active = sc.active;
      }

      return s;
    });

    return NextResponse.json({
      settings: toPublicSettings(updated.settings, origin),
      scheduler: updated.scheduler,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update settings' },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { action?: string };
    const store = await readStore();

    if (body.action === 'disconnect_google') {
      const updated = await updateStore((s) => ({
        ...s,
        settings: {
          ...s.settings,
          google: {
            ...s.settings.google,
            connected: false,
            accessToken: '',
            refreshToken: '',
            email: '',
            expiryDate: 0,
            connectedAt: null,
          },
        },
      }));
      return NextResponse.json({
        ok: true,
        settings: toPublicSettings(updated.settings, new URL(request.url).origin),
      });
    }

    if (body.action === 'test_airtable') {
      if (!store.settings.airtable.token || !store.settings.airtable.baseId) {
        return NextResponse.json(
          { error: 'Airtable Personal Access Token and Base ID are required.' },
          { status: 400 },
        );
      }
      const tables = await testAirtableConnection(
        store.settings.airtable.token,
        store.settings.airtable.baseId,
      );
      return NextResponse.json({ ok: true, tables });
    }

    if (body.action === 'clear_errors') {
      await updateStore((s) => ({ ...s, errors: [] }));
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'clear_gmail_logs') {
      await updateStore((s) => ({ ...s, gmailLogs: [] }));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Action failed' },
      { status: 400 },
    );
  }
}
