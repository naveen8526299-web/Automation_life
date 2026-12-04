'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Link2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { PublicSettings } from '@/lib/types';

interface SettingsTabProps {
  settings: PublicSettings;
  onSaveSettings: (patch: Record<string, unknown>) => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SettingsTab({
  settings,
  onSaveSettings,
  onRefresh,
  onNotify,
}: SettingsTabProps) {
  const [timezone, setTimezone] = useState(settings.timezone);
  const [appBaseUrl, setAppBaseUrl] = useState(settings.appBaseUrl);

  const [clientId, setClientId] = useState(settings.google.clientId);
  const [clientSecret, setClientSecret] = useState('');
  const [testingMode, setTestingMode] = useState(settings.google.testingMode);

  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [geminiModel, setGeminiModel] = useState(settings.gemini.model);
  const [githubUsername, setGithubUsername] = useState(settings.github.username);

  const [airtableEnabled, setAirtableEnabled] = useState(settings.airtable.enabled);
  const [airtableToken, setAirtableToken] = useState('');
  const [airtableBaseId, setAirtableBaseId] = useState(settings.airtable.baseId);
  const [airtableTables, setAirtableTables] = useState<
    Array<{ name: string; fields: string[] }> | null
  >(null);

  const redirectUri = `${(appBaseUrl || settings.appBaseUrl).replace(/\/+$/, '')}/api/auth/google/callback`;

  async function handleSaveGoogle(e: React.FormEvent) {
    e.preventDefault();
    await onSaveSettings({
      timezone,
      appBaseUrl,
      google: {
        clientId,
        ...(clientSecret.trim() ? { clientSecret } : {}),
        testingMode,
      },
    });
    setClientSecret('');
  }

  async function handleDisconnectGoogle() {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disconnect_google' }),
    });
    await onRefresh();
    onNotify('Disconnected Google account');
  }

  async function handleSaveAiAndGithub(e: React.FormEvent) {
    e.preventDefault();
    await onSaveSettings({
      gemini: {
        ...(geminiApiKey.trim() ? { apiKey: geminiApiKey } : {}),
        model: geminiModel,
      },
      github: { username: githubUsername },
    });
    setGeminiApiKey('');
  }

  async function handleSaveAirtable(e: React.FormEvent) {
    e.preventDefault();
    await onSaveSettings({
      airtable: {
        enabled: airtableEnabled,
        baseId: airtableBaseId,
        ...(airtableToken.trim() ? { token: airtableToken } : {}),
      },
    });
    setAirtableToken('');
  }

  async function handleTestAirtable() {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test_airtable' }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      tables?: Array<{ name: string; fields: string[] }>;
      error?: string;
    };
    if (!res.ok) {
      onNotify(data.error || 'Airtable test failed', true);
      return;
    }
    setAirtableTables(data.tables || []);
    onNotify(`Airtable connected! Found ${data.tables?.length || 0} tables.`);
  }

  return (
    <div className="space-y-6">
      {/* Google OAuth2 */}
      <form
        onSubmit={handleSaveGoogle}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                1. Google Cloud OAuth2 (Gmail &amp; Calendar)
              </h2>
              <p className="text-xs text-slate-500">
                Connects your Gmail and Google Calendar in one OAuth login (same Google Cloud project).
              </p>
            </div>
          </div>

          {settings.google.connected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Connected: {settings.google.email || 'Google Account'}
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Not connected
            </span>
          )}
        </div>

        <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-950">
          <div className="font-semibold">Authorized Redirect URI (paste into Google Cloud Clients):</div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="rounded bg-white px-2 py-1 font-mono text-xs ring-1 ring-indigo-200">
              {redirectUri}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(redirectUri);
                onNotify('Copied Redirect URI');
              }}
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
          {settings.google.connected && settings.google.testingMode && (
            <p className="mt-2 text-indigo-800">
              Google Testing mode expires OAuth sessions after ~7 days. For long-lived tokens, switch <strong>Audience → Publishing status</strong> to <strong>In production</strong> in Google Cloud Console (or click Reconnect weekly).
              {settings.google.daysUntilReauthWarning !== null &&
                ` Estimated days remaining before reconnect: ${settings.google.daysUntilReauthWarning}.`}
            </p>
          )}
          {!settings.google.connected && (
            <p className="mt-2 text-indigo-800">
              Embedded IDE browser panes block external redirects to <code className="rounded bg-white px-1">accounts.google.com</code>. Open{' '}
              <code className="rounded bg-white px-1">{settings.appBaseUrl}</code> in <strong>Chrome or Safari</strong> to complete Google Sign-In.
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">App Base URL</label>
            <input
              type="url"
              value={appBaseUrl}
              onChange={(e) => setAppBaseUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Workflow Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Kolkata"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Google Client ID</label>
            <input
              type="text"
              placeholder="...apps.googleusercontent.com"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Google Client Secret {settings.google.hasClientSecret && '(Saved — enter new to replace)'}
            </label>
            <input
              type="password"
              placeholder={settings.google.hasClientSecret ? '••••••••••••' : 'Paste Client Secret'}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={testingMode}
            onChange={(e) => setTestingMode(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Google Auth Platform is in Testing mode (enables 7-day reconnect reminder)
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Save OAuth Credentials
          </button>
          <a
            href="/api/auth/google"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Link2 className="h-3.5 w-3.5" />
            {settings.google.connected ? 'Reconnect Google Account' : 'Connect Google Account'}
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(`${settings.appBaseUrl}/api/auth/google`);
              onNotify('Copied OAuth URL — paste in Chrome or Safari to sign in');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" /> Copy OAuth Link
          </button>
          {settings.google.connected && (
            <button
              type="button"
              onClick={handleDisconnectGoogle}
              className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              Disconnect
            </button>
          )}
        </div>
      </form>

      {/* Gemini + GitHub */}
      <form
        onSubmit={handleSaveAiAndGithub}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. Gemini AI &amp; GitHub Profile (CareerRadar)
            </h2>
            <p className="text-xs text-slate-500">
              Get a free-tier key at{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 underline"
              >
                aistudio.google.com/apikey
              </a>
              . Keys stay server-side in <code className="rounded bg-slate-100 px-1">data/automation-life.json</code>.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Gemini API Key {settings.gemini.hasApiKey && `(${settings.gemini.maskedApiKey})`}
            </label>
            <input
              type="password"
              placeholder={settings.gemini.hasApiKey ? 'Saved — enter new to replace' : 'AIza...'}
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Gemini Model ID</label>
            <input
              type="text"
              list="gemini-models"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <datalist id="gemini-models">
              <option value="gemini-2.5-flash" />
              <option value="gemini-2.5-flash-lite" />
              <option value="gemini-3.5-flash-lite" />
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">GitHub Username</label>
            <input
              type="text"
              placeholder="naveen8526299-web"
              value={githubUsername}
              onChange={(e) => setGithubUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Save Gemini &amp; GitHub Settings
          </button>
        </div>
      </form>

      {/* Optional Airtable Sync */}
      <form
        onSubmit={handleSaveAirtable}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                3. Optional Airtable Sync (CareerRadar Base)
              </h2>
              <p className="text-xs text-slate-500">
                The app persists everything locally by default. Enable this to mirror Profile, Jobs, and Errors to your Airtable base too.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={airtableEnabled}
              onChange={(e) => setAirtableEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-600"
            />
            Enable Sync
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Airtable Personal Access Token{' '}
              {settings.airtable.hasToken && `(${settings.airtable.maskedToken})`}
            </label>
            <input
              type="password"
              placeholder={settings.airtable.hasToken ? 'Saved — enter new to replace' : 'pat...'}
              value={airtableToken}
              onChange={(e) => setAirtableToken(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Airtable Base ID</label>
            <input
              type="text"
              placeholder="appXXXXXXXXXXXXXX"
              value={airtableBaseId}
              onChange={(e) => setAirtableBaseId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        {airtableTables && (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            Verified tables:{' '}
            {airtableTables.map((t) => `${t.name} (${t.fields.join(', ')})`).join(' · ')}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Save Airtable Config
          </button>
          <button
            type="button"
            onClick={handleTestAirtable}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Test Airtable Connection
          </button>
          <a
            href="https://airtable.com/create/tokens"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
          >
            Create PAT (data.records:read/write, schema.bases:read)
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </form>
    </div>
  );
}
