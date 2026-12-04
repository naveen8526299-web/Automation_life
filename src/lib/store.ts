import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  AppSettings,
  ErrorRecord,
  GmailActionLog,
  JobRecord,
  PublicSettings,
  RunHistoryItem,
  SkillRecord,
  StoreData,
} from './types.ts';

function getStorePath(): string {
  return (
    process.env.AUTOMATION_LIFE_STORE_PATH ||
    path.join(process.cwd(), 'data', 'automation-life.json')
  );
}

let writeChain: Promise<void> = Promise.resolve();

function createDefaultStore(): StoreData {
  return {
    settings: {
      timezone: process.env.TZ || 'Asia/Kolkata',
      appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID || '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
        connected: false,
        email: '',
        accessToken: '',
        refreshToken: '',
        expiryDate: 0,
        connectedAt: null,
        testingMode: true,
      },
      gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      },
      github: {
        username: process.env.GITHUB_USERNAME || '',
      },
      airtable: {
        token: process.env.AIRTABLE_TOKEN || '',
        baseId: process.env.AIRTABLE_BASE_ID || '',
        enabled: Boolean(process.env.AIRTABLE_TOKEN && process.env.AIRTABLE_BASE_ID),
      },
      gmailFlow1: {
        enabled: false,
        hour: 9,
        minute: 0,
        query: 'category:promotions older_than:1d',
        olderThanDays: 1,
        maxPerRun: 50,
      },
      gmailFlow2: {
        enabled: false,
        intervalMinutes: 60,
        query:
          '(is:important OR subject:(meeting OR invitation OR interview OR "google meet")) newer_than:1d -is:starred -category:promotions',
        maxPerRun: 20,
        reminderMinutes: 15,
        onlyCreateEventsForMeetings: true,
        defaultDurationMinutes: 60,
      },
      careerRadar: {
        enabled: false,
        hour: 7,
        minute: 0,
        jobTag: 'python',
        jobCount: 20,
        jobLimitForAi: 10,
        minScoreToApply: 60,
      },
    },
    skills: [],
    jobs: [],
    errors: [],
    gmailLogs: [],
    runHistory: [],
    scheduler: {
      active: true,
      lastPromotionsRunDate: null,
      lastStarRemindRunAt: null,
      lastCareerRadarRunDate: null,
    },
    processedCalendarMessageIds: [],
  };
}

function mergeWithDefaults(raw: Partial<StoreData> | null | undefined): StoreData {
  const defaults = createDefaultStore();
  if (!raw) return defaults;

  return {
    settings: {
      timezone: raw.settings?.timezone || defaults.settings.timezone,
      appBaseUrl: raw.settings?.appBaseUrl || defaults.settings.appBaseUrl,
      google: { ...defaults.settings.google, ...raw.settings?.google },
      gemini: { ...defaults.settings.gemini, ...raw.settings?.gemini },
      github: { ...defaults.settings.github, ...raw.settings?.github },
      airtable: { ...defaults.settings.airtable, ...raw.settings?.airtable },
      gmailFlow1: { ...defaults.settings.gmailFlow1, ...raw.settings?.gmailFlow1 },
      gmailFlow2: { ...defaults.settings.gmailFlow2, ...raw.settings?.gmailFlow2 },
      careerRadar: { ...defaults.settings.careerRadar, ...raw.settings?.careerRadar },
    },
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    jobs: Array.isArray(raw.jobs) ? raw.jobs : [],
    errors: Array.isArray(raw.errors) ? raw.errors : [],
    gmailLogs: Array.isArray(raw.gmailLogs) ? raw.gmailLogs : [],
    runHistory: Array.isArray(raw.runHistory) ? raw.runHistory : [],
    scheduler: { ...defaults.scheduler, ...raw.scheduler },
    processedCalendarMessageIds: Array.isArray(raw.processedCalendarMessageIds)
      ? raw.processedCalendarMessageIds
      : [],
  };
}

export async function readStore(): Promise<StoreData> {
  const storePath = getStorePath();
  await mkdir(path.dirname(storePath), { recursive: true });
  try {
    const content = await readFile(storePath, 'utf8');
    return mergeWithDefaults(JSON.parse(content) as Partial<StoreData>);
  } catch {
    const initial = createDefaultStore();
    await writeStoreAtomic(initial);
    return initial;
  }
}

async function writeStoreAtomic(data: StoreData): Promise<void> {
  const storePath = getStorePath();
  await mkdir(path.dirname(storePath), { recursive: true });
  const tmpPath = `${storePath}.${Date.now()}.tmp`;
  await writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await rename(tmpPath, storePath);
}

export async function updateStore(
  updater: (current: StoreData) => StoreData | Promise<StoreData>,
): Promise<StoreData> {
  let result!: StoreData;
  writeChain = writeChain.then(async () => {
    const current = await readStore();
    const updated = await updater(current);
    await writeStoreAtomic(updated);
    result = updated;
  });
  await writeChain;
  return result;
}

function maskSecret(secret: string): string {
  if (!secret) return '';
  if (secret.length <= 8) return '••••••••';
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}

export function toPublicSettings(settings: AppSettings, originOverride?: string): PublicSettings {
  const baseUrl = (originOverride || settings.appBaseUrl || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
  let daysUntilReauthWarning: number | null = null;
  if (settings.google.connected && settings.google.connectedAt && settings.google.testingMode) {
    const elapsedDays =
      (Date.now() - new Date(settings.google.connectedAt).getTime()) / (1000 * 60 * 60 * 24);
    daysUntilReauthWarning = Math.max(0, Math.ceil(7 - elapsedDays));
  }

  return {
    timezone: settings.timezone,
    appBaseUrl: baseUrl,
    google: {
      clientId: settings.google.clientId,
      hasClientSecret: Boolean(settings.google.clientSecret),
      connected: settings.google.connected,
      email: settings.google.email,
      expiryDate: settings.google.expiryDate,
      connectedAt: settings.google.connectedAt,
      testingMode: settings.google.testingMode,
      daysUntilReauthWarning,
      redirectUri: `${baseUrl}/api/auth/google/callback`,
    },
    gemini: {
      hasApiKey: Boolean(settings.gemini.apiKey),
      maskedApiKey: maskSecret(settings.gemini.apiKey),
      model: settings.gemini.model,
    },
    github: {
      username: settings.github.username,
    },
    airtable: {
      hasToken: Boolean(settings.airtable.token),
      maskedToken: maskSecret(settings.airtable.token),
      baseId: settings.airtable.baseId,
      enabled: settings.airtable.enabled,
    },
    gmailFlow1: settings.gmailFlow1,
    gmailFlow2: settings.gmailFlow2,
    careerRadar: settings.careerRadar,
  };
}

export async function appendErrorRecord(
  record: Omit<ErrorRecord, 'id'>,
): Promise<ErrorRecord> {
  const item: ErrorRecord = {
    id: crypto.randomUUID(),
    ...record,
  };
  await updateStore((s) => ({
    ...s,
    errors: [item, ...s.errors].slice(0, 200),
  }));
  return item;
}

export async function appendRunHistory(
  item: Omit<RunHistoryItem, 'id'>,
): Promise<RunHistoryItem> {
  const entry: RunHistoryItem = {
    id: crypto.randomUUID(),
    ...item,
  };
  await updateStore((s) => ({
    ...s,
    runHistory: [entry, ...s.runHistory].slice(0, 150),
  }));
  return entry;
}

export async function appendGmailLogs(
  logs: Array<Omit<GmailActionLog, 'id'>>,
): Promise<GmailActionLog[]> {
  if (logs.length === 0) return [];
  const entries = logs.map((l) => ({ id: crypto.randomUUID(), ...l }));
  await updateStore((s) => ({
    ...s,
    gmailLogs: [...entries, ...s.gmailLogs].slice(0, 300),
  }));
  return entries;
}

export async function upsertSkills(
  incoming: Array<Pick<SkillRecord, 'skill' | 'level' | 'evidence'>>,
  replaceAll = false,
): Promise<SkillRecord[]> {
  const now = new Date().toISOString();
  const updated = await updateStore((s) => {
    const existing = replaceAll ? [] : [...s.skills];
    const byName = new Map(existing.map((item) => [item.skill.toLowerCase(), item]));

    for (const row of incoming) {
      const key = row.skill.trim().toLowerCase();
      if (!key) continue;
      const prev = byName.get(key);
      if (prev) {
        byName.set(key, {
          ...prev,
          skill: row.skill.trim(),
          level: row.level,
          evidence: row.evidence,
          updatedAt: now,
        });
      } else {
        byName.set(key, {
          id: crypto.randomUUID(),
          skill: row.skill.trim(),
          level: row.level,
          evidence: row.evidence,
          updatedAt: now,
        });
      }
    }

    return {
      ...s,
      skills: [...byName.values()].sort((a, b) => b.level - a.level || a.skill.localeCompare(b.skill)),
    };
  });
  return updated.skills;
}

export async function upsertJobsByLink(
  incoming: Array<Omit<JobRecord, 'id' | 'status' | 'updatedAt'>>,
): Promise<JobRecord[]> {
  const now = new Date().toISOString();
  const updated = await updateStore((s) => {
    const byLink = new Map(s.jobs.map((j) => [j.link || `${j.company}::${j.role}`, j]));
    for (const item of incoming) {
      const key = item.link || `${item.company}::${item.role}`;
      const prev = byLink.get(key);
      if (prev) {
        byLink.set(key, {
          ...prev,
          ...item,
          status: prev.status,
          deadline: prev.deadline || item.deadline,
          updatedAt: now,
        });
      } else {
        byLink.set(key, {
          id: crypto.randomUUID(),
          ...item,
          status: 'new',
          updatedAt: now,
        });
      }
    }
    return {
      ...s,
      jobs: [...byLink.values()].sort((a, b) => b.score - a.score || b.date.localeCompare(a.date)),
    };
  });
  return updated.jobs;
}
