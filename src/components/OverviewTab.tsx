'use client';

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  GitBranch,
  Mail,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ErrorRecord,
  GmailActionLog,
  JobRecord,
  PublicSettings,
  RunHistoryItem,
  SchedulerState,
  SkillRecord,
} from '@/lib/types';

interface OverviewTabProps {
  settings: PublicSettings;
  skills: SkillRecord[];
  jobs: JobRecord[];
  errors: ErrorRecord[];
  gmailLogs: GmailActionLog[];
  runHistory: RunHistoryItem[];
  scheduler: SchedulerState;
  busyKey: string | null;
  onRunGmail: (flow: 'clean_promotions' | 'star_and_remind', mode?: 'live' | 'simulation', dryRun?: boolean) => void;
  onRunCareerRadar: (branch: 'build_profile' | 'match_jobs', mode?: 'live' | 'simulation') => void;
  onNavigate: (tab: 'overview' | 'gmail' | 'careerradar' | 'settings' | 'n8n') => void;
}

function formatRunTimestamp(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

export function OverviewTab({
  settings,
  skills,
  jobs,
  errors,
  gmailLogs,
  runHistory,
  scheduler,
  busyKey,
  onRunGmail,
  onRunCareerRadar,
  onNavigate,
}: OverviewTabProps) {
  const applyNowJobs = jobs.filter((j) => j.score >= settings.careerRadar.minScoreToApply);
  const calendarReminders = gmailLogs.filter((l) => l.calendarEventId);
  const trashedCount = gmailLogs.filter(
    (l) => l.flow === 'clean_promotions' || l.flow === 'deep_cleanup',
  ).length;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Promotions Cleaned
            </span>
            <Trash2 className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{trashedCount}</div>
          <p className="mt-1 text-xs text-slate-500">
            Flow 1 · {settings.gmailFlow1.enabled ? `Daily ${String(settings.gmailFlow1.hour).padStart(2, '0')}:${String(settings.gmailFlow1.minute).padStart(2, '0')}` : 'Manual / Paused'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Calendar Reminders
            </span>
            <Calendar className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{calendarReminders.length}</div>
          <p className="mt-1 text-xs text-slate-500">
            Flow 2 · {settings.gmailFlow2.reminderMinutes}m popup · Meeting filter {settings.gmailFlow2.onlyCreateEventsForMeetings ? 'ON' : 'OFF'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Verified Skills
            </span>
            <GitBranch className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{skills.length}</div>
          <p className="mt-1 text-xs text-slate-500">
            {skills.filter((s) => s.level >= 2).length} active skills (level ≥ 2)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Matched Jobs (Apply Now)
            </span>
            <Briefcase className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {applyNowJobs.length}{' '}
            <span className="text-sm font-normal text-slate-400">/ {jobs.length}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Threshold ≥ {settings.careerRadar.minScoreToApply}% · {errors.length} logged errors
          </p>
        </div>
      </div>

      {/* Live Pipeline Diagrams */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Agent 1 Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Agent 1: Gmail Cleanup, Starring & Calendar
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Includes completed Meeting-Only If-Filter & DD-MM-YYYY Time Parser ({settings.timezone})
              </p>
            </div>
            <button
              onClick={() => onNavigate('gmail')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open Workspace →
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {/* Flow 1 Diagram */}
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Flow 1 · Clean Promotions (Daily)
                </span>
                <div className="flex gap-1.5">
                  <button
                    disabled={busyKey !== null}
                    onClick={() => onRunGmail('clean_promotions', 'simulation', false)}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    Simulate
                  </button>
                  <button
                    disabled={busyKey !== null}
                    onClick={() =>
                      onRunGmail(
                        'clean_promotions',
                        settings.google.connected ? 'live' : 'simulation',
                        false,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Run
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-white px-2.5 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  <Clock className="mr-1 inline h-3.5 w-3.5 text-slate-500" />
                  Schedule (Daily)
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-white px-2.5 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  Get Promotions (&gt;1d)
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-rose-50 px-2.5 py-1.5 font-medium text-rose-700 ring-1 ring-rose-200">
                  Add Label: TRASH
                </span>
              </div>
            </div>

            {/* Flow 2 Diagram */}
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Flow 2 · Star & Calendar Remind (Hourly)
                </span>
                <div className="flex gap-1.5">
                  <button
                    disabled={busyKey !== null}
                    onClick={() => onRunGmail('star_and_remind', 'simulation', false)}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    Simulate
                  </button>
                  <button
                    disabled={busyKey !== null}
                    onClick={() =>
                      onRunGmail(
                        'star_and_remind',
                        settings.google.connected ? 'live' : 'simulation',
                        false,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Run
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-white px-2 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  Hourly
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-white px-2 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  Important / Meeting
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-amber-50 px-2 py-1.5 font-medium text-amber-800 ring-1 ring-amber-200">
                  STARRED
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-emerald-50 px-2 py-1.5 font-medium text-emerald-700 ring-1 ring-emerald-200">
                  If Meeting → Parse Date/Time
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-indigo-50 px-2.5 py-1.5 font-medium text-indigo-700 ring-1 ring-indigo-200">
                  Calendar ({settings.gmailFlow2.reminderMinutes}m Popup)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Agent 2 Card: CareerRadar */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Agent 2: CareerRadar (GitHub + Gemini + Jobicy)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Daily 7:00 AM job matcher with Profile & Errors tracking + optional Airtable sync
              </p>
            </div>
            <button
              onClick={() => onNavigate('careerradar')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open Workspace →
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {/* Branch B */}
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Branch B · Build Skill Profile (On-Demand)
                </span>
                <div className="flex gap-1.5">
                  <button
                    disabled={busyKey !== null}
                    onClick={() => onRunCareerRadar('build_profile', 'simulation')}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    Simulate
                  </button>
                  <button
                    disabled={busyKey !== null}
                    onClick={() =>
                      onRunCareerRadar(
                        'build_profile',
                        settings.github.username && settings.gemini.hasApiKey
                          ? 'live'
                          : 'simulation',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Build
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-white px-2 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  GitHub Repos
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-white px-2 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  Summarize
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-sky-50 px-2 py-1.5 font-medium text-sky-700 ring-1 ring-sky-200">
                  Gemini JSON + Clean
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-emerald-50 px-2 py-1.5 font-medium text-emerald-700 ring-1 ring-emerald-200">
                  <Database className="mr-1 inline h-3 w-3" />
                  Save Profile
                </span>
              </div>
            </div>

            {/* Branch A */}
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Branch A · Daily Job Matching (7:00 AM {settings.timezone})
                </span>
                <div className="flex gap-1.5">
                  <button
                    disabled={busyKey !== null}
                    onClick={() => onRunCareerRadar('match_jobs', 'simulation')}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    Simulate
                  </button>
                  <button
                    disabled={busyKey !== null}
                    onClick={() =>
                      onRunCareerRadar(
                        'match_jobs',
                        settings.gemini.hasApiKey ? 'live' : 'simulation',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    Match
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-white px-2 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200">
                  Fetch Jobicy ({settings.careerRadar.jobTag})
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-sky-50 px-2 py-1.5 font-medium text-sky-700 ring-1 ring-sky-200">
                  AI Agent + Get_profile
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-emerald-50 px-2 py-1.5 font-medium text-emerald-700 ring-1 ring-emerald-200">
                  Upsert Jobs
                </span>
                <span className="rounded-md bg-rose-50 px-2 py-1.5 font-medium text-rose-700 ring-1 ring-rose-200">
                  On Error → Errors Table
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scheduler + Recent Runs */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">Recent Automation Runs</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>Scheduler: {scheduler.active ? 'Always-On Running' : 'Paused'}</span>
            <span>·</span>
            <span>Last Promotions Run: {scheduler.lastPromotionsRunDate || 'Never'}</span>
            <span>·</span>
            <span>Last CareerRadar Run: {scheduler.lastCareerRadarRunDate || 'Never'}</span>
          </div>
        </div>

        {runHistory.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No workflow runs yet. Click <strong>Simulate</strong> on any flow above to test the full pipeline immediately, or connect your API keys in <strong>Settings</strong>.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Agent / Flow</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">Items</th>
                  <th className="py-2 pr-4">Summary</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runHistory.slice(0, 12).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4">
                      {run.status === 'success' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Success
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                          <AlertTriangle className="h-3 w-3" /> Error
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">
                      {run.flow.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                          run.mode === 'live'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {run.mode}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{run.itemsProcessed}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{run.summary}</td>
                    <td className="py-2.5 whitespace-nowrap font-mono text-xs text-slate-400">
                      {formatRunTimestamp(run.finishedAt, settings.timezone)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
