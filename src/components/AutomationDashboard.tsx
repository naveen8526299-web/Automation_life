'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Briefcase,
  CheckCircle2,
  Clock,
  FileJson,
  LayoutDashboard,
  Mail,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Settings,
  XCircle,
} from 'lucide-react';
import type {
  ErrorRecord,
  ExecutionMode,
  GmailActionLog,
  JobRecord,
  PublicSettings,
  RunHistoryItem,
  SchedulerState,
  SkillRecord,
} from '@/lib/types';
import { CareerRadarTab } from './CareerRadarTab';
import { GmailAgentTab } from './GmailAgentTab';
import { N8nExportTab } from './N8nExportTab';
import { OverviewTab } from './OverviewTab';
import { SettingsTab } from './SettingsTab';

type TabKey = 'overview' | 'gmail' | 'careerradar' | 'settings' | 'n8n';

interface AppStatePayload {
  settings: PublicSettings;
  skills: SkillRecord[];
  jobs: JobRecord[];
  errors: ErrorRecord[];
  gmailLogs: GmailActionLog[];
  runHistory: RunHistoryItem[];
  scheduler: SchedulerState;
}

export function AutomationDashboard({
  initialData,
  initialNotice = null,
}: {
  initialData: AppStatePayload;
  initialNotice?: { text: string; isError?: boolean } | null;
}) {
  const [data, setData] = useState<AppStatePayload>(initialData);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(initialNotice);

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const refreshState = useCallback(async () => {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (res.ok) {
      const next = (await res.json()) as AppStatePayload;
      setData(next);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('google') || params.has('google_error')) {
      window.history.replaceState({}, '', '/');
    }
  }, []);

  async function handleSaveSettings(patch: Record<string, unknown>) {
    setBusyKey('settings');
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        settings?: PublicSettings;
        scheduler?: SchedulerState;
        error?: string;
      };
      if (!res.ok) {
        notify(json.error || 'Failed to save settings', true);
        return;
      }
      await refreshState();
      notify('Settings saved');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunGmail(
    flow: 'clean_promotions' | 'deep_cleanup' | 'star_and_remind',
    mode?: ExecutionMode,
    dryRun?: boolean,
    extra?: Record<string, unknown>,
  ) {
    setBusyKey(`gmail:${flow}`);
    try {
      const res = await fetch('/api/gmail/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flow, mode, dryRun, ...extra }),
      });
      const json = (await res.json()) as { run?: RunHistoryItem; error?: string };
      await refreshState();
      if (!res.ok) {
        notify(json.error || 'Gmail workflow failed', true);
        return;
      }
      notify(json.run?.summary || 'Gmail workflow completed');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunCareerRadar(
    branch: 'build_profile' | 'match_jobs',
    mode?: ExecutionMode,
    extra?: Record<string, unknown>,
  ) {
    setBusyKey(`cr:${branch}`);
    try {
      const res = await fetch('/api/careerradar/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branch, mode, ...extra }),
      });
      const json = (await res.json()) as { run?: RunHistoryItem; error?: string };
      await refreshState();
      if (!res.ok) {
        notify(json.error || 'CareerRadar workflow failed', true);
        return;
      }
      notify(json.run?.summary || 'CareerRadar completed');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleScheduler() {
    await handleSaveSettings({ scheduler: { active: !data.scheduler.active } });
  }

  async function handleManualTick() {
    setBusyKey('tick');
    try {
      const res = await fetch('/api/cron/tick');
      const json = (await res.json()) as { triggered?: string[] };
      await refreshState();
      notify(
        json.triggered?.length
          ? `Triggered: ${json.triggered.join(', ')}`
          : 'Scheduler checked — no scheduled workflows due right now.',
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClearGmailLogs() {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_gmail_logs' }),
    });
    await refreshState();
    notify('Cleared Gmail logs');
  }

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'gmail', label: 'Gmail & Calendar', icon: <Mail className="h-4 w-4" /> },
    { key: 'careerradar', label: 'CareerRadar', icon: <Briefcase className="h-4 w-4" /> },
    { key: 'settings', label: 'Settings & Keys', icon: <Settings className="h-4 w-4" /> },
    { key: 'n8n', label: 'n8n Export & Docs', icon: <FileJson className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Automation Life
                </h1>
                <p className="text-xs text-slate-500">
                  Gmail Cleanup &amp; Calendar Reminder Agent + CareerRadar Job Matcher
                </p>
              </div>
            </div>

            {/* Live Status Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleToggleScheduler}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                  data.scheduler.active
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-slate-100 text-slate-600 ring-slate-200'
                }`}
                title="Toggle always-on background scheduler"
              >
                {data.scheduler.active ? (
                  <PlayCircle className="h-3.5 w-3.5" />
                ) : (
                  <PauseCircle className="h-3.5 w-3.5" />
                )}
                Scheduler: {data.scheduler.active ? 'On' : 'Paused'}
              </button>

              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                {data.settings.timezone}
              </span>

              <button
                onClick={() => setActiveTab('settings')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                  data.settings.google.connected
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                Google: {data.settings.google.connected ? 'Connected' : 'Simulation'}
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                  data.settings.gemini.hasApiKey
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                Gemini: {data.settings.gemini.hasApiKey ? data.settings.gemini.model : 'Simulation'}
              </button>

              <button
                disabled={busyKey !== null}
                onClick={handleManualTick}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyKey ? 'animate-spin' : ''}`} />
                Tick
              </button>
            </div>
          </div>

          {/* Navigation */}
          <nav className="mt-4 flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
              toast.isError
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {toast.isError ? (
              <XCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'overview' && (
          <OverviewTab
            settings={data.settings}
            skills={data.skills}
            jobs={data.jobs}
            errors={data.errors}
            gmailLogs={data.gmailLogs}
            runHistory={data.runHistory}
            scheduler={data.scheduler}
            busyKey={busyKey}
            onRunGmail={handleRunGmail}
            onRunCareerRadar={handleRunCareerRadar}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'gmail' && (
          <GmailAgentTab
            settings={data.settings}
            gmailLogs={data.gmailLogs}
            busyKey={busyKey}
            onRunGmail={handleRunGmail}
            onSaveSettings={handleSaveSettings}
            onClearLogs={handleClearGmailLogs}
          />
        )}

        {activeTab === 'careerradar' && (
          <CareerRadarTab
            settings={data.settings}
            skills={data.skills}
            jobs={data.jobs}
            errors={data.errors}
            busyKey={busyKey}
            onRunCareerRadar={handleRunCareerRadar}
            onSaveSettings={handleSaveSettings}
            onRefresh={refreshState}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={data.settings}
            onSaveSettings={handleSaveSettings}
            onRefresh={refreshState}
            onNotify={notify}
          />
        )}

        {activeTab === 'n8n' && (
          <N8nExportTab
            githubUsername={data.settings.github.username}
            onNotify={notify}
          />
        )}
      </main>
    </div>
  );
}
