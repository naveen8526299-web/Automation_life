'use client';

import { useState } from 'react';
import {
  Calendar,
  Eye,
  Mail,
  Play,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type { GmailActionLog, PublicSettings } from '@/lib/types';

interface GmailAgentTabProps {
  settings: PublicSettings;
  gmailLogs: GmailActionLog[];
  busyKey: string | null;
  onRunGmail: (
    flow: 'clean_promotions' | 'deep_cleanup' | 'star_and_remind',
    mode?: 'live' | 'simulation',
    dryRun?: boolean,
    extra?: Record<string, unknown>,
  ) => void;
  onSaveSettings: (patch: Record<string, unknown>) => Promise<void>;
  onClearLogs: () => Promise<void>;
}

export function GmailAgentTab({
  settings,
  gmailLogs,
  busyKey,
  onRunGmail,
  onSaveSettings,
  onClearLogs,
}: GmailAgentTabProps) {
  const [f1Enabled, setF1Enabled] = useState(settings.gmailFlow1.enabled);
  const [f1Hour, setF1Hour] = useState(settings.gmailFlow1.hour);
  const [f1Minute, setF1Minute] = useState(settings.gmailFlow1.minute);
  const [f1Query, setF1Query] = useState(settings.gmailFlow1.query);
  const [f1Max, setF1Max] = useState(settings.gmailFlow1.maxPerRun);

  const [f2Enabled, setF2Enabled] = useState(settings.gmailFlow2.enabled);
  const [f2Interval, setF2Interval] = useState(settings.gmailFlow2.intervalMinutes);
  const [f2Query, setF2Query] = useState(settings.gmailFlow2.query);
  const [f2Max, setF2Max] = useState(settings.gmailFlow2.maxPerRun);
  const [f2Reminder, setF2Reminder] = useState(settings.gmailFlow2.reminderMinutes);
  const [f2OnlyMeetings, setF2OnlyMeetings] = useState(
    settings.gmailFlow2.onlyCreateEventsForMeetings,
  );

  const [deepDays, setDeepDays] = useState(120);
  const [deepPermanent, setDeepPermanent] = useState(false);

  const mode = settings.google.connected ? 'live' : 'simulation';

  return (
    <div className="space-y-6">
      {!settings.google.connected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div>
            <strong>Google OAuth not connected yet.</strong> Running flows will use{' '}
            <span className="font-semibold">Simulation Mode</span> with sample promotional,
            important, and meeting emails. Connect Gmail &amp; Calendar in{' '}
            <span className="font-semibold">Settings</span> for live execution.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Flow 1 Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Flow 1: Clean Promotions
                </h2>
                <p className="text-xs text-slate-500">
                  Finds promotion emails older than 1 day and moves them to Trash (30-day recovery)
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={f1Enabled}
                onChange={(e) => setF1Enabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Daily Schedule
            </label>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">Gmail Search Query</label>
              <input
                type="text"
                value={f1Query}
                onChange={(e) => setF1Query(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">Run Hour (IST)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={f1Hour}
                  onChange={(e) => setF1Hour(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Minute</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={f1Minute}
                  onChange={(e) => setF1Minute(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Max / Run</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={f1Max}
                  onChange={(e) => setF1Max(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              onClick={() =>
                onSaveSettings({
                  gmailFlow1: {
                    enabled: f1Enabled,
                    hour: f1Hour,
                    minute: f1Minute,
                    query: f1Query,
                    maxPerRun: f1Max,
                  },
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Save Config
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('clean_promotions', mode, true, {
                  queryOverride: f1Query,
                  maxPerRunOverride: f1Max,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Eye className="h-3.5 w-3.5" />
              Dry Run Preview
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('clean_promotions', 'simulation', false, {
                  queryOverride: f1Query,
                  maxPerRunOverride: f1Max,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('clean_promotions', mode, false, {
                  queryOverride: f1Query,
                  maxPerRunOverride: f1Max,
                })
              }
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {mode === 'live' ? 'Run Live Flow 1' : 'Run Demo Flow 1'}
            </button>
          </div>
        </div>

        {/* Flow 2 Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                <Star className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Flow 2: Star &amp; Calendar Remind
                </h2>
                <p className="text-xs text-slate-500">
                  Stars important &amp; meeting emails, parses meeting Date/Time, creates 15-min popup reminder
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={f2Enabled}
                onChange={(e) => setF2Enabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Hourly Schedule
            </label>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">Gmail Search Query</label>
              <input
                type="text"
                value={f2Query}
                onChange={(e) => setF2Query(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">Interval (min)</label>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={f2Interval}
                  onChange={(e) => setF2Interval(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Popup (min before)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={f2Reminder}
                  onChange={(e) => setF2Reminder(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Max / Run</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={f2Max}
                  onChange={(e) => setF2Max(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900">
              <input
                type="checkbox"
                checked={f2OnlyMeetings}
                onChange={(e) => setF2OnlyMeetings(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600"
              />
              <span>
                <strong>Completed Improvement (If + Date Parser):</strong> Only create Calendar events for meeting/interview emails (not generic important bills), and parse real <code className="rounded bg-white px-1">Date: DD-MM-YYYY Time: 5.00pm-6.00pm</code> from the email body.
              </span>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              onClick={() =>
                onSaveSettings({
                  gmailFlow2: {
                    enabled: f2Enabled,
                    intervalMinutes: f2Interval,
                    query: f2Query,
                    maxPerRun: f2Max,
                    reminderMinutes: f2Reminder,
                    onlyCreateEventsForMeetings: f2OnlyMeetings,
                  },
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Save Config
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('star_and_remind', mode, true, {
                  queryOverride: f2Query,
                  maxPerRunOverride: f2Max,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Eye className="h-3.5 w-3.5" />
              Dry Run
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('star_and_remind', 'simulation', false, {
                  queryOverride: f2Query,
                  maxPerRunOverride: f2Max,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('star_and_remind', mode, false, {
                  queryOverride: f2Query,
                  maxPerRunOverride: f2Max,
                })
              }
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Calendar className="h-3.5 w-3.5" />
              {mode === 'live' ? 'Run Live Flow 2' : 'Run Demo Flow 2'}
            </button>
          </div>
        </div>
      </div>

      {/* Free up Gmail storage utility (Page 7 of PDF 1) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Free Up Gmail Storage (Old Promotions Cleanup)
              </h3>
              <p className="text-xs text-slate-500">
                Runs <code className="rounded bg-slate-100 px-1">category:promotions older_than:{deepDays}d</code> to reclaim mailbox space when Trash still counts toward Google storage.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              Older than
              <input
                type="number"
                min={7}
                max={3650}
                value={deepDays}
                onChange={(e) => setDeepDays(Number(e.target.value))}
                className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
              days
            </label>
            <label className="flex items-center gap-1.5 text-xs text-rose-700">
              <input
                type="checkbox"
                checked={deepPermanent}
                onChange={(e) => setDeepPermanent(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-rose-300 text-rose-600"
              />
              Permanent delete
            </label>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('deep_cleanup', mode, true, {
                  olderThanDays: deepDays,
                  permanent: deepPermanent,
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Preview
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunGmail('deep_cleanup', mode, false, {
                  olderThanDays: deepDays,
                  permanent: deepPermanent,
                })
              }
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Execute Cleanup
            </button>
          </div>
        </div>
      </div>

      {/* Gmail Action Logs */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Processed Emails &amp; Calendar Events Log
            </h3>
          </div>
          {gmailLogs.length > 0 && (
            <button
              onClick={onClearLogs}
              className="text-xs font-medium text-slate-500 hover:text-rose-600"
            >
              Clear Log
            </button>
          )}
        </div>

        {gmailLogs.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No emails processed yet. Try clicking <strong>Simulate</strong> on Flow 1 or Flow 2 to see the meeting detector and date/time parser in action.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Flow</th>
                  <th className="py-2 pr-4">Email Subject &amp; Sender</th>
                  <th className="py-2 pr-4">Meeting Check</th>
                  <th className="py-2 pr-4">Action &amp; Calendar Window</th>
                  <th className="py-2">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gmailLogs.map((log) => (
                  <tr key={log.id} className="align-top hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 whitespace-nowrap text-xs font-medium text-slate-600">
                      {log.flow.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{log.subject}</div>
                      <div className="text-xs text-slate-500">{log.from}</div>
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-xs">
                      {log.isMeeting ? (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                          Meeting Detected
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                          Non-meeting
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-700">
                      <div>{log.actionTaken}</div>
                      {log.calendarEventStart && (
                        <div className="mt-1 font-mono text-[11px] text-indigo-700">
                          {log.calendarEventStart} → {log.calendarEventEnd}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                          log.mode === 'live'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {log.mode}
                      </span>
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
