import {
  logErrorToAirtable,
  syncSkillsToAirtable,
  upsertJobsToAirtable,
} from './airtable.ts';
import { callGeminiText } from './gemini.ts';
import {
  calendarCreateEvent,
  getValidGoogleAccessToken,
  gmailAddLabel,
  gmailBatchTrash,
  gmailDeleteMessagePermanent,
  gmailGetMessage,
  gmailListMessages,
  type GmailMessageDetail,
} from './google.ts';
import {
  isMeetingEmail,
  parseGeminiJobs,
  parseGeminiSkills,
  parseMeetingDateTime,
  shapeJobicyJobs,
  summarizeGitHubRepos,
  type GitHubRepoInput,
  type JobicyRawJob,
} from './parsers.ts';
import {
  appendErrorRecord,
  appendGmailLogs,
  appendRunHistory,
  readStore,
  updateStore,
  upsertJobsByLink,
  upsertSkills,
} from './store.ts';
import type {
  ExecutionMode,
  GmailActionLog,
  JobRecord,
  RunHistoryItem,
  SkillRecord,
} from './types.ts';

const SAMPLE_PROMO_EMAILS: GmailMessageDetail[] = [
  {
    id: 'sim-promo-1',
    threadId: 'sim-t-1',
    subject: 'Flash Sale: 60% off Cloud Hosting this weekend!',
    from: 'deals@cloudhost.example',
    dateHeader: 'Tue, 01 Dec 2026 09:00:00 +0530',
    snippet: 'Limited time offer for developers. Unsubscribe anytime.',
    bodyText: 'Claim 60% off promotional credits before midnight.',
    labelIds: ['CATEGORY_PROMOTIONS', 'INBOX'],
  },
  {
    id: 'sim-promo-2',
    threadId: 'sim-t-2',
    subject: 'Weekly Newsletter: Top AI Gadgets & Deals',
    from: 'newsletter@techdeals.example',
    dateHeader: 'Wed, 02 Dec 2026 11:30:00 +0530',
    snippet: 'Check out our curated holiday promotions.',
    bodyText: 'Top promotional picks for December.',
    labelIds: ['CATEGORY_PROMOTIONS', 'INBOX'],
  },
  {
    id: 'sim-promo-3',
    threadId: 'sim-t-3',
    subject: 'Special Upgrade Promo: Pro Plan 50% Discount',
    from: 'marketing@devtools.example',
    dateHeader: 'Thu, 03 Dec 2026 14:15:00 +0530',
    snippet: 'Exclusive promo code inside.',
    bodyText: 'Use code WINTER50 at checkout.',
    labelIds: ['CATEGORY_PROMOTIONS', 'INBOX'],
  },
];

const SAMPLE_IMPORTANT_MEETING_EMAILS: GmailMessageDetail[] = [
  {
    id: 'sim-meet-1',
    threadId: 'sim-mt-1',
    subject: 'Meeting Invitation - Google Meet: Backend Engineering Interview',
    from: 'talent@acme-ai.example',
    dateHeader: 'Fri, 04 Dec 2026 10:00:00 +0530',
    snippet: 'Date: 06-12-2026 Time: 5.00pm-6.00pm. Join with Google Meet.',
    bodyText:
      'Hi Naveen,\n\nWe are excited to invite you to the technical round.\nDate: 06-12-2026\nTime: 5.00pm-6.00pm\nLink: https://meet.google.com/abc-defg-hij',
    labelIds: ['IMPORTANT', 'INBOX'],
  },
  {
    id: 'sim-imp-2',
    threadId: 'sim-mt-2',
    subject: 'Action Required: Your AWS Billing Statement is Ready',
    from: 'billing@aws.example',
    dateHeader: 'Fri, 04 Dec 2026 12:30:00 +0530',
    snippet: 'Your monthly invoice for November is available.',
    bodyText: 'Please review your monthly cloud billing statement in the console.',
    labelIds: ['IMPORTANT', 'INBOX'],
  },
  {
    id: 'sim-meet-3',
    threadId: 'sim-mt-3',
    subject: 'Invitation: CareerRadar Architecture Sync',
    from: 'mentor@devclub.example',
    dateHeader: 'Fri, 04 Dec 2026 16:00:00 +0530',
    snippet: 'Date: 07-12-2026 Time: 10:30am-11:15am IST',
    bodyText: 'Let us review the workflow automation setup.\nDate: 07-12-2026\nTime: 10:30am-11:15am',
    labelIds: ['INBOX'],
  },
];

const SAMPLE_GITHUB_REPOS: GitHubRepoInput[] = [
  {
    name: 'Automation_life',
    fork: false,
    language: 'TypeScript',
    topics: ['nextjs', 'n8n', 'automation', 'gemini'],
    description: 'Gmail cleanup, calendar reminder, and CareerRadar automation platform',
  },
  {
    name: 'python-job-scraper',
    fork: false,
    language: 'Python',
    topics: ['python', 'fastapi', 'rest-api', 'docker'],
    description: 'Async FastAPI service for scraping and filtering remote jobs',
  },
  {
    name: 'react-task-board',
    fork: false,
    language: 'JavaScript',
    topics: ['react', 'tailwindcss', 'sqlite'],
    description: 'Kanban productivity tracker built with React and Node.js',
  },
];

const SAMPLE_JOBICY_JOBS: JobicyRawJob[] = [
  {
    companyName: 'VectorFlow AI',
    jobTitle: 'Junior Python & Automation Engineer',
    url: 'https://jobicy.com/jobs/sim-python-automation-engineer',
    jobLevel: 'Junior / Mid',
    jobExcerpt:
      'Build REST API workflows using Python, FastAPI, Docker, TypeScript, and LLM integrations.',
  },
  {
    companyName: 'CloudScale Ops',
    jobTitle: 'Senior Kubernetes & Go Platform Engineer',
    url: 'https://jobicy.com/jobs/sim-k8s-go-platform',
    jobLevel: 'Senior',
    jobExcerpt:
      'Architect multi-region Kubernetes clusters in Go, Terraform, AWS EKS, and Kafka.',
  },
  {
    companyName: 'LaunchPad Labs',
    jobTitle: 'Full-Stack TypeScript & AI Developer',
    url: 'https://jobicy.com/jobs/sim-fullstack-ts-ai',
    jobLevel: 'Mid',
    jobExcerpt:
      'Ship Next.js, TypeScript, React, Tailwind CSS, and Gemini API developer tools.',
  },
];

function deterministicExtractSkills(repos: GitHubRepoInput[]) {
  const counts = new Map<string, { level: number; evidence: string[] }>();

  const add = (skill: string, proof: string, bump = 1) => {
    const existing = counts.get(skill);
    if (existing) {
      existing.level = Math.min(3, existing.level + bump);
      if (existing.evidence.length < 2) existing.evidence.push(proof);
    } else {
      counts.set(skill, { level: Math.min(3, Math.max(1, bump)), evidence: [proof] });
    }
  };

  for (const r of repos) {
    if (r.fork) continue;
    if (r.language) add(r.language, `Primary language in ${r.name}`);
    for (const topic of r.topics || []) {
      const normalized = topic
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      add(normalized, `Topic on ${r.name}`);
    }
    const desc = (r.description || '').toLowerCase();
    if (desc.includes('docker')) add('Docker', `Mentioned in ${r.name}`);
    if (desc.includes('api') || desc.includes('rest')) add('REST APIs', `Mentioned in ${r.name}`);
    if (desc.includes('react')) add('React', `Mentioned in ${r.name}`);
    if (desc.includes('fastapi')) add('FastAPI', `Mentioned in ${r.name}`);
    if (desc.includes('next')) add('Next.js', `Mentioned in ${r.name}`);
  }

  return [...counts.entries()].map(([skill, info]) => ({
    skill,
    level: info.level,
    evidence: info.evidence.join('; ').slice(0, 250),
  }));
}

function deterministicScoreJobs(
  jobs: JobicyRawJob[],
  skills: SkillRecord[],
  minScoreToApply: number,
  timeZone: string,
): Array<Omit<JobRecord, 'id' | 'status' | 'updatedAt'>> {
  const owned = skills.filter((s) => s.level >= 2);
  const commonKeywords = [
    'Python',
    'TypeScript',
    'JavaScript',
    'React',
    'Next.js',
    'FastAPI',
    'Docker',
    'REST APIs',
    'Go',
    'Kubernetes',
    'Terraform',
    'AWS',
    'Kafka',
    'SQL',
    'Tailwind CSS',
    'Gemini',
    'LLM',
  ];
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  return jobs.map((j) => {
    const text = `${j.jobTitle || ''} ${j.jobExcerpt || ''}`.toLowerCase();
    const required = commonKeywords.filter((kw) => text.includes(kw.toLowerCase()));
    const effectiveRequired = required.length > 0 ? required : ['Python', 'REST APIs'];

    const matched: string[] = [];
    const missing: string[] = [];
    for (const req of effectiveRequired) {
      const hasIt = owned.some(
        (s) =>
          s.skill.toLowerCase() === req.toLowerCase() ||
          s.skill.toLowerCase().includes(req.toLowerCase()),
      );
      if (hasIt) matched.push(req);
      else missing.push(req);
    }

    const score = Math.round((matched.length / effectiveRequired.length) * 100);
    return {
      date: today,
      company: j.companyName || 'Unknown',
      role: j.jobTitle || 'Untitled Role',
      source: 'Jobicy',
      link: j.url || '',
      score,
      matched: matched.join(', '),
      missing: missing.join(', '),
      deadline: '',
      action: score >= minScoreToApply ? 'apply now' : 'learn the missing skills first',
    };
  });
}

async function mapInChunks<T, R>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(chunk.map(worker));
    results.push(...chunkResults);
  }
  return results;
}

export async function runGmailFlow1CleanPromotions(options?: {
  mode?: ExecutionMode;
  dryRun?: boolean;
  queryOverride?: string;
  maxPerRunOverride?: number;
}): Promise<{ run: RunHistoryItem; logs: GmailActionLog[] }> {
  const startedAt = new Date().toISOString();
  const store = await readStore();
  const cfg = store.settings.gmailFlow1;
  const query = options?.queryOverride?.trim() || cfg.query;
  const maxPerRun = options?.maxPerRunOverride ?? cfg.maxPerRun;
  const dryRun = Boolean(options?.dryRun);
  const mode: ExecutionMode =
    options?.mode ?? (store.settings.google.connected ? 'live' : 'simulation');

  const logsToSave: Array<Omit<GmailActionLog, 'id'>> = [];

  try {
    let messages: GmailMessageDetail[] = [];

    if (mode === 'live') {
      const accessToken = await getValidGoogleAccessToken();
      const listed = await gmailListMessages(accessToken, query, maxPerRun);
      if (listed.length > 0) {
        if (!dryRun) {
          await gmailBatchTrash(
            accessToken,
            listed.map((m) => m.id),
          );
        }
        // Fetch metadata only for a sample (up to 25) to stay well within Gmail per-minute quota
        const previewItems = listed.slice(0, 25);
        const previews = await mapInChunks(previewItems, 5, (item) =>
          gmailGetMessage(accessToken, item.id, 'metadata'),
        );
        const remaining = listed.slice(25).map((item, idx) => ({
          id: item.id,
          threadId: item.threadId,
          subject: `Promotional email #${26 + idx} (${item.id})`,
          from: 'Batch cleaned via Gmail query',
          dateHeader: '',
          snippet: query,
          bodyText: '',
          labelIds: ['CATEGORY_PROMOTIONS'],
        }));
        messages = [...previews, ...remaining];
      }
    } else {
      messages = SAMPLE_PROMO_EMAILS.slice(0, maxPerRun);
    }

    const now = new Date().toISOString();
    for (const m of messages) {
      logsToSave.push({
        flow: 'clean_promotions',
        messageId: m.id,
        subject: m.subject,
        from: m.from,
        snippet: m.snippet,
        actionTaken: dryRun
          ? 'Preview only (would move to TRASH)'
          : 'Moved to TRASH (recoverable 30 days)',
        isMeeting: false,
        timestamp: now,
        mode,
      });
    }

    const savedLogs = await appendGmailLogs(logsToSave);
    const summary = dryRun
      ? `Dry-run matched ${messages.length} promotional emails for query "${query}".`
      : `Moved ${messages.length} promotional emails to Trash (${mode} mode).`;

    const run = await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'clean_promotions',
      status: 'success',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: messages.length,
      summary,
    });

    return { run, logs: savedLogs };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendErrorRecord({
      time: new Date().toISOString(),
      url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages',
      message,
      source: 'gmail',
    });
    const run = await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'clean_promotions',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Flow 1 failed: ${message}`,
    });
    throw Object.assign(new Error(message), { run });
  }
}

export async function runGmailDeepCleanup(options: {
  mode?: ExecutionMode;
  olderThanDays?: number;
  permanent?: boolean;
  dryRun?: boolean;
}): Promise<{ run: RunHistoryItem; logs: GmailActionLog[] }> {
  const startedAt = new Date().toISOString();
  const store = await readStore();
  const olderThanDays = Math.max(1, options.olderThanDays ?? 120);
  const query = `category:promotions older_than:${olderThanDays}d`;
  const dryRun = Boolean(options.dryRun);
  const permanent = Boolean(options.permanent);
  const mode: ExecutionMode =
    options.mode ?? (store.settings.google.connected ? 'live' : 'simulation');

  try {
    let messages: GmailMessageDetail[] = [];
    if (mode === 'live') {
      const accessToken = await getValidGoogleAccessToken();
      const listed = await gmailListMessages(accessToken, query, 500);
      if (listed.length > 0) {
        if (!dryRun) {
          if (permanent) {
            await mapInChunks(listed, 5, (item) =>
              gmailDeleteMessagePermanent(accessToken, item.id),
            );
          } else {
            await gmailBatchTrash(
              accessToken,
              listed.map((m) => m.id),
            );
          }
        }
        const previewItems = listed.slice(0, 25);
        const previews = await mapInChunks(previewItems, 5, (item) =>
          gmailGetMessage(accessToken, item.id, 'metadata'),
        );
        const remaining = listed.slice(25).map((item, idx) => ({
          id: item.id,
          threadId: item.threadId,
          subject: `Old promotional email #${26 + idx} (${item.id})`,
          from: 'Batch cleaned via Gmail query',
          dateHeader: '',
          snippet: query,
          bodyText: '',
          labelIds: ['CATEGORY_PROMOTIONS'],
        }));
        messages = [...previews, ...remaining];
      }
    } else {
      messages = SAMPLE_PROMO_EMAILS;
    }

    const now = new Date().toISOString();
    const savedLogs = await appendGmailLogs(
      messages.map((m) => ({
        flow: 'deep_cleanup' as const,
        messageId: m.id,
        subject: m.subject,
        from: m.from,
        snippet: m.snippet,
        actionTaken: dryRun
          ? `Preview only (${query})`
          : permanent
            ? 'Permanently deleted to free Gmail storage'
            : 'Moved to TRASH',
        isMeeting: false,
        timestamp: now,
        mode,
      })),
    );

    const run = await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'deep_cleanup',
      status: 'success',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: messages.length,
      summary: dryRun
        ? `Deep cleanup preview matched ${messages.length} emails (${query}).`
        : `${permanent ? 'Permanently deleted' : 'Trashed'} ${messages.length} old promotional emails (${query}).`,
    });

    return { run, logs: savedLogs };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendErrorRecord({
      time: new Date().toISOString(),
      url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages',
      message,
      source: 'gmail',
    });
    await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'deep_cleanup',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Deep cleanup failed: ${message}`,
    });
    throw error;
  }
}

export async function runGmailFlow2StarAndRemind(options?: {
  mode?: ExecutionMode;
  dryRun?: boolean;
  queryOverride?: string;
  maxPerRunOverride?: number;
}): Promise<{ run: RunHistoryItem; logs: GmailActionLog[] }> {
  const startedAt = new Date().toISOString();
  const store = await readStore();
  const cfg = store.settings.gmailFlow2;
  const timeZone = store.settings.timezone || 'Asia/Kolkata';
  const query = options?.queryOverride?.trim() || cfg.query;
  const maxPerRun = options?.maxPerRunOverride ?? cfg.maxPerRun;
  const dryRun = Boolean(options?.dryRun);
  const mode: ExecutionMode =
    options?.mode ?? (store.settings.google.connected ? 'live' : 'simulation');

  const logsToSave: Array<Omit<GmailActionLog, 'id'>> = [];
  const newlyProcessedCalendarIds: string[] = [];

  try {
    let accessToken = '';
    let messages: GmailMessageDetail[] = [];

    if (mode === 'live') {
      accessToken = await getValidGoogleAccessToken();
      const listed = await gmailListMessages(accessToken, query, maxPerRun);
      for (const item of listed) {
        const detail = await gmailGetMessage(accessToken, item.id);
        messages.push(detail);
      }
    } else {
      messages = SAMPLE_IMPORTANT_MEETING_EMAILS.slice(0, maxPerRun);
    }

    const alreadyCalendarized = new Set(store.processedCalendarMessageIds);
    let starredCount = 0;
    let calendarCount = 0;

    for (const msg of messages) {
      if (mode === 'live' && !dryRun) {
        await gmailAddLabel(accessToken, msg.id, 'STARRED');
      }
      starredCount += 1;

      const meetingMatch = isMeetingEmail(msg.subject, `${msg.snippet}\n${msg.bodyText}`);
      const shouldCreateCalendar =
        !cfg.onlyCreateEventsForMeetings || meetingMatch;

      let actionTaken = dryRun ? 'Would star email' : 'Starred (STARRED label added)';
      let calendarEventId: string | undefined;
      let calendarEventLink: string | undefined;
      let calendarEventStart: string | undefined;
      let calendarEventEnd: string | undefined;
      let parsedFromEmail: boolean | undefined;

      if (!shouldCreateCalendar) {
        actionTaken = dryRun
          ? 'Would star only (non-meeting email filtered out by Meeting If-check)'
          : 'Starred only (non-meeting email skipped Calendar event)';
      } else if (alreadyCalendarized.has(msg.id) && !dryRun) {
        actionTaken = 'Starred (Calendar event already created previously)';
      } else {
        const window = parseMeetingDateTime(
          msg.subject,
          `${msg.snippet}\n${msg.bodyText}`,
          {
            timeZone,
            defaultDurationMinutes: cfg.defaultDurationMinutes,
          },
        );
        calendarEventStart = window.startIso;
        calendarEventEnd = window.endIso;
        parsedFromEmail = window.parsedFromEmail;

        if (mode === 'live' && !dryRun) {
          const created = await calendarCreateEvent({
            accessToken,
            summary: msg.subject,
            description: `From: ${msg.from}\n\n${msg.snippet}\n\nCreated automatically by Automation Life (Gmail Flow 2).`,
            startIso: window.startIso,
            endIso: window.endIso,
            timeZone,
            reminderMinutes: cfg.reminderMinutes,
          });
          calendarEventId = created.id;
          calendarEventLink = created.htmlLink;
          newlyProcessedCalendarIds.push(msg.id);
        } else {
          calendarEventId = dryRun ? undefined : `sim-evt-${msg.id}`;
        }

        calendarCount += 1;
        actionTaken = dryRun
          ? `Would star + create ${cfg.reminderMinutes}m popup event (${window.parsedFromEmail ? 'parsed email time' : 'fallback +1h'})`
          : `Starred + Calendar event created (${cfg.reminderMinutes}m popup, ${window.parsedFromEmail ? 'parsed date/time' : 'fallback +1h'})`;
      }

      logsToSave.push({
        flow: 'star_and_remind',
        messageId: msg.id,
        subject: msg.subject,
        from: msg.from,
        snippet: msg.snippet,
        actionTaken,
        isMeeting: meetingMatch,
        calendarEventId,
        calendarEventLink,
        calendarEventStart,
        calendarEventEnd,
        parsedFromEmail,
        timestamp: new Date().toISOString(),
        mode,
      });
    }

    if (newlyProcessedCalendarIds.length > 0) {
      await updateStore((s) => ({
        ...s,
        processedCalendarMessageIds: [
          ...new Set([...s.processedCalendarMessageIds, ...newlyProcessedCalendarIds]),
        ].slice(-1000),
      }));
    }

    const savedLogs = await appendGmailLogs(logsToSave);
    const run = await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'star_and_remind',
      status: 'success',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: messages.length,
      summary:
        messages.length === 0
          ? 'No new matching important or meeting emails found.'
          : `${dryRun ? '[Dry-run] ' : ''}Processed ${starredCount} emails and ${dryRun ? 'planned' : 'created'} ${calendarCount} Calendar reminders (${cfg.reminderMinutes}m popup).`,
    });

    return { run, logs: savedLogs };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendErrorRecord({
      time: new Date().toISOString(),
      url: 'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      message,
      source: 'calendar',
    });
    await appendRunHistory({
      agent: 'gmail_agent',
      flow: 'star_and_remind',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Flow 2 failed: ${message}`,
    });
    throw error;
  }
}

export async function runCareerRadarBuildProfile(options?: {
  mode?: ExecutionMode;
  githubUsernameOverride?: string;
  replaceExisting?: boolean;
}): Promise<{
  run: RunHistoryItem;
  skills: SkillRecord[];
  githubSummary: string;
  repoCount: number;
  airtableSynced: number;
}> {
  const startedAt = new Date().toISOString();
  const store = await readStore();
  const username = (
    options?.githubUsernameOverride ?? store.settings.github.username
  ).trim();
  const hasGemini = Boolean(store.settings.gemini.apiKey);
  const mode: ExecutionMode =
    options?.mode ?? (username && hasGemini ? 'live' : 'simulation');

  let repos: GitHubRepoInput[] = [];
  let usedSampleRepos = false;

  try {
    if (username) {
      const ghUrl = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100`;
      const ghRes = await fetch(ghUrl, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Automation-Life-CareerRadar',
        },
      });
      if (!ghRes.ok) {
        throw new Error(`GitHub API error (${ghRes.status}) for user "${username}"`);
      }
      repos = (await ghRes.json()) as GitHubRepoInput[];
    } else if (mode === 'simulation') {
      repos = SAMPLE_GITHUB_REPOS;
      usedSampleRepos = true;
    } else {
      throw new Error('GitHub username is required in CareerRadar Settings.');
    }

    const { summary, nonForkCount } = summarizeGitHubRepos(repos);

    let extracted: Array<Pick<SkillRecord, 'skill' | 'level' | 'evidence'>> = [];

    if (mode === 'live') {
      if (!hasGemini) {
        throw new Error('Gemini API key is missing. Add it in Settings or run in Simulation mode.');
      }
      const prompt =
        'Using this GitHub summary, return JSON only in the form ' +
        '{"skills":[{"skill":"name","level":0-5,"evidence":"short proof"}]}. ' +
        'Give a level only when there is evidence in the summary. Be conservative, most levels should be 1 to 3. ' +
        'Do not invent skills.\n\n' +
        summary;

      const raw = await callGeminiText({
        apiKey: store.settings.gemini.apiKey,
        model: store.settings.gemini.model,
        prompt,
        jsonMode: true,
      });

      extracted = parseGeminiSkills(raw);
      if (extracted.length === 0) {
        throw new Error(`No skills found in Gemini response. Preview: ${raw.slice(0, 150)}`);
      }
    } else {
      extracted = deterministicExtractSkills(repos);
    }

    const skills = await upsertSkills(extracted, Boolean(options?.replaceExisting));

    let airtableSynced = 0;
    if (
      mode === 'live' &&
      store.settings.airtable.enabled &&
      store.settings.airtable.token &&
      store.settings.airtable.baseId
    ) {
      airtableSynced = await syncSkillsToAirtable(
        store.settings.airtable.token,
        store.settings.airtable.baseId,
        skills,
      );
    }

    const run = await appendRunHistory({
      agent: 'careerradar',
      flow: 'build_profile',
      status: 'success',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: extracted.length,
      summary: `Extracted ${extracted.length} skills from ${nonForkCount} ${
        usedSampleRepos ? 'sample' : `@${username}`
      } GitHub repos${airtableSynced ? ` & synced ${airtableSynced} to Airtable` : ''}.`,
    });

    return {
      run,
      skills,
      githubSummary: summary,
      repoCount: nonForkCount,
      airtableSynced,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendErrorRecord({
      time: new Date().toISOString(),
      url: username
        ? `https://api.github.com/users/${username}/repos?per_page=100`
        : 'careerradar:build_profile',
      message,
      source: 'careerradar',
    });
    await appendRunHistory({
      agent: 'careerradar',
      flow: 'build_profile',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Branch B failed: ${message}`,
    });
    throw error;
  }
}

export async function runCareerRadarMatchJobs(options?: {
  mode?: ExecutionMode;
  tagOverride?: string;
  countOverride?: number;
  simulateFetchError?: boolean;
}): Promise<{
  run: RunHistoryItem;
  jobs: JobRecord[];
  matchedCount: number;
  airtableSynced: number;
}> {
  const startedAt = new Date().toISOString();
  const store = await readStore();
  const cfg = store.settings.careerRadar;
  const timeZone = store.settings.timezone || 'Asia/Kolkata';
  const tag = (options?.tagOverride ?? cfg.jobTag).trim() || 'python';
  const count = options?.countOverride ?? cfg.jobCount;
  const hasGemini = Boolean(store.settings.gemini.apiKey);
  const mode: ExecutionMode = options?.mode ?? (hasGemini ? 'live' : 'simulation');

  const jobicyUrl = `https://jobicy.com/api/v2/remote-jobs?count=${encodeURIComponent(
    String(count),
  )}&tag=${encodeURIComponent(tag)}`;

  let skills = store.skills;
  if (skills.length === 0) {
    if (mode === 'simulation') {
      skills = await upsertSkills(deterministicExtractSkills(SAMPLE_GITHUB_REPOS), false);
    } else {
      throw new Error(
        'Skill Profile is empty. Run Branch B (Build Skill Profile) or add skills before matching jobs.',
      );
    }
  }

  let rawJobs: JobicyRawJob[] = [];

  try {
    if (options?.simulateFetchError) {
      throw new Error('Simulated Jobicy fetch failure (testing error output path -> Errors table)');
    }

    try {
      const res = await fetch(jobicyUrl, {
        headers: { 'User-Agent': 'Automation-Life-CareerRadar' },
      });
      if (!res.ok) {
        throw new Error(`Jobicy API returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as { jobs?: JobicyRawJob[] };
      rawJobs = Array.isArray(data.jobs) ? data.jobs : [];
    } catch (fetchErr) {
      if (mode === 'simulation') {
        rawJobs = SAMPLE_JOBICY_JOBS;
      } else {
        throw fetchErr;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const errRecord = await appendErrorRecord({
      time: new Date().toISOString(),
      url: jobicyUrl,
      message,
      source: 'careerradar',
    });

    if (
      store.settings.airtable.enabled &&
      store.settings.airtable.token &&
      store.settings.airtable.baseId
    ) {
      await logErrorToAirtable(
        store.settings.airtable.token,
        store.settings.airtable.baseId,
        errRecord,
      ).catch(() => undefined);
    }

    const run = await appendRunHistory({
      agent: 'careerradar',
      flow: 'daily_job_match',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Fetch jobs error logged to Errors table: ${message}`,
    });
    throw Object.assign(new Error(message), { run });
  }

  try {
    const shapedText = shapeJobicyJobs(rawJobs, cfg.jobLimitForAi);
    const haveSkills = skills.filter((s) => s.level >= 2);
    const profileLines = haveSkills
      .map((s) => `- ${s.skill} (level ${s.level}/5): ${s.evidence}`)
      .join('\n');

    let parsedJobs: Array<Omit<JobRecord, 'id' | 'status' | 'updatedAt'>> = [];

    if (mode === 'live') {
      const prompt =
        `You are CareerRadar, a job-matching agent.\n` +
        `1. My verified profile skills (level 2 or more counts as "have it"):\n${profileLines || '(none)'}\n\n` +
        `2. Score every job below against my skills (score = percent of required skills I have, integer 0-100).\n` +
        `3. Reply with JSON objects only, one per job, in this form:\n` +
        `{"company":"","role":"","link":"","score":0,"matched":"","missing":"","action":""}\n` +
        `Action: "apply now" if score is ${cfg.minScoreToApply} or more, otherwise "learn the missing skills first".\n` +
        `Do not invent skills that are not in my profile.\n\n` +
        `Jobs:\n${shapedText}`;

      const raw = await callGeminiText({
        apiKey: store.settings.gemini.apiKey,
        model: store.settings.gemini.model,
        prompt,
        jsonMode: false,
      });

      parsedJobs = parseGeminiJobs(raw, {
        timeZone,
        minScoreToApply: cfg.minScoreToApply,
        source: 'Jobicy',
      });
    } else {
      parsedJobs = deterministicScoreJobs(
        rawJobs.slice(0, cfg.jobLimitForAi),
        skills,
        cfg.minScoreToApply,
        timeZone,
      );
    }

    const allJobs = await upsertJobsByLink(parsedJobs);

    let airtableSynced = 0;
    if (
      mode === 'live' &&
      store.settings.airtable.enabled &&
      store.settings.airtable.token &&
      store.settings.airtable.baseId &&
      parsedJobs.length > 0
    ) {
      const justUpserted = allJobs.filter((j) =>
        parsedJobs.some((p) => p.link === j.link),
      );
      airtableSynced = await upsertJobsToAirtable(
        store.settings.airtable.token,
        store.settings.airtable.baseId,
        justUpserted,
      );
    }

    const run = await appendRunHistory({
      agent: 'careerradar',
      flow: 'daily_job_match',
      status: 'success',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: parsedJobs.length,
      summary: `Scored ${parsedJobs.length} Jobicy (${tag}) jobs against ${haveSkills.length} profile skills${
        airtableSynced ? ` & upserted ${airtableSynced} to Airtable` : ''
      }.`,
    });

    return {
      run,
      jobs: allJobs,
      matchedCount: parsedJobs.length,
      airtableSynced,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendErrorRecord({
      time: new Date().toISOString(),
      url: jobicyUrl,
      message,
      source: 'careerradar',
    });
    await appendRunHistory({
      agent: 'careerradar',
      flow: 'daily_job_match',
      status: 'error',
      mode,
      startedAt,
      finishedAt: new Date().toISOString(),
      itemsProcessed: 0,
      summary: `Job matching failed: ${message}`,
    });
    throw error;
  }
}
