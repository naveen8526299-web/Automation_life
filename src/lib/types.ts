export type ExecutionMode = 'live' | 'simulation';

export interface GoogleSettings {
  clientId: string;
  clientSecret: string;
  connected: boolean;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  connectedAt: string | null;
  testingMode: boolean;
}

export interface GeminiSettings {
  apiKey: string;
  model: string;
}

export interface GitHubSettings {
  username: string;
}

export interface AirtableSettings {
  token: string;
  baseId: string;
  enabled: boolean;
}

export interface GmailFlow1Settings {
  enabled: boolean;
  hour: number;
  minute: number;
  query: string;
  olderThanDays: number;
  maxPerRun: number;
}

export interface GmailFlow2Settings {
  enabled: boolean;
  intervalMinutes: number;
  query: string;
  maxPerRun: number;
  reminderMinutes: number;
  onlyCreateEventsForMeetings: boolean;
  defaultDurationMinutes: number;
}

export interface CareerRadarSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  jobTag: string;
  jobCount: number;
  jobLimitForAi: number;
  minScoreToApply: number;
}

export interface AppSettings {
  timezone: string;
  appBaseUrl: string;
  google: GoogleSettings;
  gemini: GeminiSettings;
  github: GitHubSettings;
  airtable: AirtableSettings;
  gmailFlow1: GmailFlow1Settings;
  gmailFlow2: GmailFlow2Settings;
  careerRadar: CareerRadarSettings;
}

export interface SkillRecord {
  id: string;
  skill: string;
  level: number;
  evidence: string;
  updatedAt: string;
}

export type JobStatus = 'new' | 'applied' | 'learning' | 'archived';

export interface JobRecord {
  id: string;
  date: string;
  company: string;
  role: string;
  source: string;
  link: string;
  score: number;
  matched: string;
  missing: string;
  deadline: string;
  action: string;
  status: JobStatus;
  updatedAt: string;
}

export interface ErrorRecord {
  id: string;
  time: string;
  url: string;
  message: string;
  source: 'careerradar' | 'gmail' | 'calendar' | 'airtable' | 'scheduler';
}

export interface GmailActionLog {
  id: string;
  flow: 'clean_promotions' | 'deep_cleanup' | 'star_and_remind';
  messageId: string;
  subject: string;
  from: string;
  snippet: string;
  actionTaken: string;
  isMeeting: boolean;
  calendarEventId?: string;
  calendarEventLink?: string;
  calendarEventStart?: string;
  calendarEventEnd?: string;
  parsedFromEmail?: boolean;
  timestamp: string;
  mode: ExecutionMode;
}

export interface RunHistoryItem {
  id: string;
  agent: 'gmail_agent' | 'careerradar';
  flow:
    | 'clean_promotions'
    | 'deep_cleanup'
    | 'star_and_remind'
    | 'build_profile'
    | 'daily_job_match';
  status: 'success' | 'error' | 'partial';
  mode: ExecutionMode;
  startedAt: string;
  finishedAt: string;
  itemsProcessed: number;
  summary: string;
  details?: string;
}

export interface SchedulerState {
  active: boolean;
  lastPromotionsRunDate: string | null;
  lastStarRemindRunAt: string | null;
  lastCareerRadarRunDate: string | null;
}

export interface StoreData {
  settings: AppSettings;
  skills: SkillRecord[];
  jobs: JobRecord[];
  errors: ErrorRecord[];
  gmailLogs: GmailActionLog[];
  runHistory: RunHistoryItem[];
  scheduler: SchedulerState;
  processedCalendarMessageIds: string[];
}

export interface PublicSettings {
  timezone: string;
  appBaseUrl: string;
  google: {
    clientId: string;
    hasClientSecret: boolean;
    connected: boolean;
    email: string;
    expiryDate: number;
    connectedAt: string | null;
    testingMode: boolean;
    daysUntilReauthWarning: number | null;
    redirectUri: string;
  };
  gemini: {
    hasApiKey: boolean;
    maskedApiKey: string;
    model: string;
  };
  github: {
    username: string;
  };
  airtable: {
    hasToken: boolean;
    maskedToken: string;
    baseId: string;
    enabled: boolean;
  };
  gmailFlow1: GmailFlow1Settings;
  gmailFlow2: GmailFlow2Settings;
  careerRadar: CareerRadarSettings;
}
