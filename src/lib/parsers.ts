import type { JobRecord, SkillRecord } from './types.ts';

export interface GitHubRepoInput {
  name: string;
  fork?: boolean;
  language?: string | null;
  topics?: string[];
  description?: string | null;
}

export interface ParsedMeetingWindow {
  startIso: string;
  endIso: string;
  parsedFromEmail: boolean;
  matchedText: string | null;
}

/**
 * Formats a Date into YYYY-MM-DD in the given IANA timezone (defaults to Asia/Kolkata).
 */
export function formatDateInTimezone(date: Date, timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Returns { year, month, day, hour, minute } in the target IANA timezone.
 */
export function getZonedParts(date: Date, timeZone = 'Asia/Kolkata') {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Resolves the numeric UTC offset string (e.g. "+05:30") for a given IANA timezone at a given date.
 */
export function getTimezoneOffsetString(date: Date, timeZone = 'Asia/Kolkata'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    });
    const tzName = formatter
      .formatToParts(date)
      .find((p) => p.type === 'timeZoneName')?.value;
    if (tzName && tzName.startsWith('GMT')) {
      const rest = tzName.slice(3);
      if (!rest) return '+00:00';
      return rest;
    }
  } catch {
    // Fallback below
  }
  return '+05:30';
}

export function formatIsoInTimezone(date: Date, timeZone = 'Asia/Kolkata'): string {
  const p = getZonedParts(date, timeZone);
  const offset = getTimezoneOffsetString(date, timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${offset}`;
}

/**
 * Implements the "If node" improvement from PDF 1 (Page 6):
 * Filters out non-meeting important emails so only real meeting/interview/invite emails
 * create Google Calendar events, while still allowing non-meeting important emails to get starred.
 */
export function isMeetingEmail(subject: string, bodyOrSnippet: string): boolean {
  const haystack = `${subject}\n${bodyOrSnippet}`.toLowerCase();
  const hasMeetingKeyword =
    /\b(meeting|invitation|invite|interview|google\s*meet|zoom|microsoft\s*teams|webex|calendar\s*event|standup|sync|call\s+with)\b/i.test(
      haystack,
    );
  const hasExplicitDateTime =
    /\bdate\s*:\s*\d{1,2}[-/]\d{1,2}[-/]\d{4}/i.test(haystack) ||
    /\btime\s*:\s*\d{1,2}([:.]\d{2})?\s*(am|pm)?/i.test(haystack) ||
    /meet\.google\.com\/[a-z-]+/i.test(haystack);

  return hasMeetingKeyword || hasExplicitDateTime;
}

function parseClockTime(raw: string): { hour: number; minute: number } | null {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, '');
  const match = clean.match(/^(\d{1,2})(?:[:.](\d{2}))?(am|pm)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? '0');
  const meridiem = match[3]?.toLowerCase();
  if (hour > 23 || minute > 59) return null;

  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  return { hour, minute };
}

/**
 * Implements the "Code node" improvement from PDF 1 (Page 6):
 * Parses formats like `Date: 04-12-2026 Time: 5.00pm-6.00pm` (DD-MM-YYYY or YYYY-MM-DD),
 * producing timezone-aware ISO timestamps. Falls back to `now + 1h`..`now + 2h` if no date/time found.
 */
export function parseMeetingDateTime(
  subject: string,
  bodyOrSnippet: string,
  options?: {
    now?: Date;
    timeZone?: string;
    defaultDurationMinutes?: number;
  },
): ParsedMeetingWindow {
  const now = options?.now ?? new Date();
  const timeZone = options?.timeZone ?? 'Asia/Kolkata';
  const defaultDurationMinutes = options?.defaultDurationMinutes ?? 60;
  const text = `${subject}\n${bodyOrSnippet}`;

  // Match DD-MM-YYYY or DD/MM/YYYY or YYYY-MM-DD
  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;
  let matchedDateStr = '';

  const dmyMatch = text.match(
    /(?:date\s*:\s*)?(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i,
  );
  const ymdMatch = text.match(
    /(?:date\s*:\s*)?(\d{4})[-/](\d{1,2})[-/](\d{1,2})/i,
  );

  if (ymdMatch) {
    year = Number(ymdMatch[1]);
    month = Number(ymdMatch[2]);
    day = Number(ymdMatch[3]);
    matchedDateStr = ymdMatch[0];
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
    matchedDateStr = dmyMatch[0];
  }

  const textWithoutDate = matchedDateStr ? text.replace(matchedDateStr, ' ') : text;

  // Match Time: 5.00pm-6.00pm or 5:00 pm - 6:00 pm or 17:00-18:00 or 5-6pm or single time
  const rangeMatch = textWithoutDate.match(
    /(?:time\s*:\s*)?(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\s*(?:-|to|–)\s*(\d{1,2}(?:[:.]\d{2}\s*(?:am|pm)?|\s*(?:am|pm)))/i,
  );
  const singleTimeMatch = textWithoutDate.match(
    /(?:time|at)\s*:?\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm))/i,
  );

  let startClock: { hour: number; minute: number } | null = null;
  let endClock: { hour: number; minute: number } | null = null;
  let matchedTimeStr = '';

  if (rangeMatch) {
    startClock = parseClockTime(rangeMatch[1]);
    endClock = parseClockTime(rangeMatch[2]);
    // If start omitted am/pm while end has am/pm (e.g. "5.00-6.00pm"), infer meridiem from end
    if (
      startClock &&
      endClock &&
      !/am|pm/i.test(rangeMatch[1]) &&
      /pm/i.test(rangeMatch[2]) &&
      startClock.hour < 12 &&
      startClock.hour <= (endClock.hour % 12 || 12)
    ) {
      startClock.hour += 12;
    }
    matchedTimeStr = rangeMatch[0];
  } else if (singleTimeMatch) {
    startClock = parseClockTime(singleTimeMatch[1]);
    matchedTimeStr = singleTimeMatch[0];
  }

  if (
    year &&
    month &&
    day &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31 &&
    startClock
  ) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const approxDate = new Date(Date.UTC(year, month - 1, day, startClock.hour, startClock.minute));
    const offset = getTimezoneOffsetString(approxDate, timeZone);

    const startIso = `${year}-${pad(month)}-${pad(day)}T${pad(startClock.hour)}:${pad(startClock.minute)}:00${offset}`;
    let endIso: string;
    if (endClock) {
      const endMinutesTotal = endClock.hour * 60 + endClock.minute;
      const startMinutesTotal = startClock.hour * 60 + startClock.minute;
      if (endMinutesTotal > startMinutesTotal) {
        endIso = `${year}-${pad(month)}-${pad(day)}T${pad(endClock.hour)}:${pad(endClock.minute)}:00${offset}`;
      } else {
        const endDate = new Date(new Date(startIso).getTime() + defaultDurationMinutes * 60_000);
        endIso = formatIsoInTimezone(endDate, timeZone);
      }
    } else {
      const endDate = new Date(new Date(startIso).getTime() + defaultDurationMinutes * 60_000);
      endIso = formatIsoInTimezone(endDate, timeZone);
    }

    return {
      startIso,
      endIso,
      parsedFromEmail: true,
      matchedText: [matchedDateStr, matchedTimeStr].filter(Boolean).join(' ').trim(),
    };
  }

  // Fallback matching PDF 1 Step 7.4: $now.plus(1, 'hour') to $now.plus(2, 'hour')
  const fallbackStart = new Date(now.getTime() + 60 * 60_000);
  const fallbackEnd = new Date(
    fallbackStart.getTime() + defaultDurationMinutes * 60_000,
  );
  return {
    startIso: formatIsoInTimezone(fallbackStart, timeZone),
    endIso: formatIsoInTimezone(fallbackEnd, timeZone),
    parsedFromEmail: false,
    matchedText: null,
  };
}

/**
 * Exact GitHub repo summarization logic from CareerRadar PDF Step 7.2.
 */
export function summarizeGitHubRepos(repos: GitHubRepoInput[]): {
  summary: string;
  repoCount: number;
  nonForkCount: number;
  languages: Record<string, number>;
  topics: string[];
} {
  const languages: Record<string, number> = {};
  const topics = new Set<string>();
  const lines: string[] = [];
  let nonForkCount = 0;

  for (const r of repos) {
    if (r.fork) continue;
    nonForkCount += 1;
    if (r.language) {
      languages[r.language] = (languages[r.language] || 0) + 1;
    }
    (r.topics || []).forEach((t) => topics.add(t));
    lines.push(`${r.name}: ${r.language || 'n/a'} - ${r.description || 'no description'}`);
  }

  const langText = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .map(([l, n]) => `${l}: ${n} repos`)
    .join('\n');

  const topicList = [...topics];
  const summary = `Languages:\n${langText}\n\nTopics: ${topicList.join(', ')}\n\nRepos:\n${lines.join('\n')}`;
  return {
    summary,
    repoCount: repos.length,
    nonForkCount,
    languages,
    topics: topicList,
  };
}

/**
 * Exact tolerant per-object parser from CareerRadar PDF Step 7.4.
 */
export function parseGeminiSkills(
  text: string,
): Array<Pick<SkillRecord, 'skill' | 'level' | 'evidence'>> {
  const chunks = text.match(/\{[^{}]*\}/g) || [];
  const seen = new Set<string>();
  const out: Array<Pick<SkillRecord, 'skill' | 'level' | 'evidence'>> = [];

  for (const chunk of chunks) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(chunk) as Record<string, unknown>;
    } catch {
      continue;
    }
    const name = String(parsed.skill ?? '').trim();
    const level = Math.round(Number(parsed.level));
    if (!name || seen.has(name.toLowerCase())) continue;
    if (Number.isNaN(level) || level < 0 || level > 5) continue;
    seen.add(name.toLowerCase());
    out.push({
      skill: name,
      level,
      evidence: String(parsed.evidence ?? '').slice(0, 250),
    });
  }

  return out;
}

export interface JobicyRawJob {
  id?: number | string;
  companyName?: string;
  jobTitle?: string;
  url?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  pubDate?: string;
}

/**
 * Exact Jobicy job shaper from CareerRadar PDF Step 8.2.
 */
export function shapeJobicyJobs(jobs: JobicyRawJob[], limit = 10): string {
  return jobs
    .slice(0, limit)
    .map(
      (j, i) =>
        `${i + 1}. Company: ${j.companyName ?? 'Unknown'} | Role: ${j.jobTitle ?? 'Untitled'} | Link: ${j.url ?? ''} | ` +
        `Level: ${j.jobLevel ?? 'Any'} | Details: ${String(j.jobExcerpt ?? '').slice(0, 300)}`,
    )
    .join('\n');
}

/**
 * Exact tolerant job JSON parser from CareerRadar PDF Step 8.4.
 */
export function parseGeminiJobs(
  text: string,
  options?: { timeZone?: string; minScoreToApply?: number; source?: string },
): Array<Omit<JobRecord, 'id' | 'status' | 'updatedAt'>> {
  const timeZone = options?.timeZone ?? 'Asia/Kolkata';
  const minScoreToApply = options?.minScoreToApply ?? 60;
  const source = options?.source ?? 'Jobicy';
  const today = formatDateInTimezone(new Date(), timeZone);
  const chunks = text.match(/\{[^{}]*\}/g) || [];
  const out: Array<Omit<JobRecord, 'id' | 'status' | 'updatedAt'>> = [];

  const stringifyField = (v: unknown) =>
    Array.isArray(v) ? v.map(String).join(', ') : String(v ?? '');

  for (const chunk of chunks) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(chunk) as Record<string, unknown>;
    } catch {
      continue;
    }
    const role = stringifyField(parsed.role).trim();
    const company = stringifyField(parsed.company).trim();
    const link = stringifyField(parsed.link).trim();
    if (!role && !company && !link) continue;

    const rawScore = Number(parsed.score);
    const score = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 0;
    const action =
      stringifyField(parsed.action).trim() ||
      (score >= minScoreToApply ? 'apply now' : 'learn the missing skills first');

    out.push({
      date: today,
      company,
      role,
      source,
      link,
      score,
      matched: stringifyField(parsed.matched),
      missing: stringifyField(parsed.missing),
      deadline: '',
      action,
    });
  }

  return out;
}
