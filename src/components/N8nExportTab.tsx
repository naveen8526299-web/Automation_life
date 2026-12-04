'use client';

import { useState } from 'react';
import { Copy, Download, FileJson, Send, Wrench } from 'lucide-react';
import {
  buildCareerRadarWorkflowJson,
  GMAIL_WORKFLOW_JSON,
} from '@/lib/n8n-workflows';

interface N8nExportTabProps {
  githubUsername?: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TROUBLESHOOTING_ITEMS = [
  {
    problem: 'Google OAuth redirect_uri_mismatch',
    fix: 'Copy the exact Redirect URI from Settings (/api/auth/google/callback) or n8n (/rest/oauth2-credential/callback) into Google Cloud Auth Platform → Clients → Authorized redirect URIs.',
  },
  {
    problem: 'access_denied on Google Sign-in',
    fix: 'Add your Gmail address under Google Auth Platform → Audience → Test users (keep Publishing status as Testing).',
  },
  {
    problem: 'Credential error after ~7 days',
    fix: 'In Testing mode Google expires OAuth tokens weekly. Click Reconnect Google Account in Settings (or Reconnect inside n8n credentials).',
  },
  {
    problem: 'n8n 404 or Lost connection to the server',
    fix: 'Make sure n8n starts with N8N_PUSH_BACKEND=sse and N8N_SECURE_COOKIE=false (already configured in docker-compose.yml and scripts/start-n8n-codespace.sh).',
  },
  {
    problem: 'Gemini 429 rate limit',
    fix: 'Free tier allows ~5 requests/min. Wait 60 seconds and run once, or choose a Flash-Lite model in Settings.',
  },
  {
    problem: 'Codespaces sleeps after 30 minutes',
    fix: 'Run docker compose up -d on an always-on host (VPS, Railway, Render, Fly.io) so both Automation Life (:3000) and n8n (:5678) run continuously.',
  },
];

export function N8nExportTab({ githubUsername, onNotify }: N8nExportTabProps) {
  const [n8nUrl, setN8nUrl] = useState('http://localhost:5678');
  const [n8nApiKey, setN8nApiKey] = useState('');
  const [deploying, setDeploying] = useState(false);

  const careerRadarJson = buildCareerRadarWorkflowJson(
    githubUsername || 'naveen8526299-web',
  );

  async function handleDeploy(workflow: 'gmail' | 'careerradar' | 'both') {
    if (!n8nUrl.trim() || !n8nApiKey.trim()) {
      onNotify('Enter your n8n URL and n8n API Key (Settings → n8n API in n8n)', true);
      return;
    }
    setDeploying(true);
    try {
      const res = await fetch('/api/n8n/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ n8nUrl, apiKey: n8nApiKey, workflow }),
      });
      const json = (await res.json()) as {
        created?: Array<{ id: string; name: string }>;
        error?: string;
      };
      if (!res.ok) {
        onNotify(json.error || 'Failed to push workflow to n8n', true);
        return;
      }
      const names = (json.created || []).map((c) => `${c.name} (#${c.id})`).join(', ');
      onNotify(`Imported into n8n: ${names}`);
    } finally {
      setDeploying(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1-Click Deploy to n8n */}
      <div className="rounded-xl border border-indigo-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              1-Click Push Workflows to n8n (REST API)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              If your n8n instance is running (Codespaces, Docker, or cloud), create an API key in n8n (<strong>Settings → n8n API</strong>) and push both complete workflows directly.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">n8n Base URL</label>
            <input
              type="url"
              value={n8nUrl}
              onChange={(e) => setN8nUrl(e.target.value)}
              placeholder="https://your-codespace-5678.app.github.dev"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">n8n API Key</label>
            <input
              type="password"
              value={n8nApiKey}
              onChange={(e) => setN8nApiKey(e.target.value)}
              placeholder="Paste X-N8N-API-KEY"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            disabled={deploying}
            onClick={() => handleDeploy('gmail')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Push Gmail &amp; Calendar Workflow
          </button>
          <button
            disabled={deploying}
            onClick={() => handleDeploy('careerradar')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Push CareerRadar Workflow
          </button>
          <button
            disabled={deploying}
            onClick={() => handleDeploy('both')}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {deploying ? 'Pushing...' : 'Push Both Workflows to n8n'}
          </button>
        </div>
      </div>

      {/* JSON Viewers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[
          {
            title: 'Workflow 1: Gmail Cleanup, Starring & Calendar Agent',
            subtitle:
              'Complete n8n workflow with Schedule Triggers, Gmail TRASH/STARRED, If Meeting Email filter, Parse Meeting Date & Time Code node, and 15-min popup Calendar event.',
            filename: 'gmail-cleanup-calendar-agent.json',
            data: GMAIL_WORKFLOW_JSON,
          },
          {
            title: 'Workflow 2: CareerRadar Agent (Branch A + Branch B)',
            subtitle:
              'Complete n8n workflow with AI Agent, Gemini Chat Model, Get_profile Airtable tool, tolerant Code cleaners, Jobicy error path, and Airtable Profile/Jobs/Errors mappings.',
            filename: 'careerradar-agent.json',
            data: careerRadarJson,
          },
        ].map((wf) => (
          <div
            key={wf.filename}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <FileJson className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-slate-900">{wf.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{wf.subtitle}</p>
              </div>
            </div>

            <pre className="mt-4 max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">
              {JSON.stringify(wf.data, null, 2)}
            </pre>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(wf.data, null, 2));
                  onNotify(`Copied ${wf.filename}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy JSON
              </button>
              <button
                onClick={() => downloadJson(wf.filename, wf.data)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download {wf.filename}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Fixes Reference */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">Quick Fixes &amp; Setup Notes</h3>
        </div>
        <div className="mt-4 divide-y divide-slate-100">
          {TROUBLESHOOTING_ITEMS.map((item) => (
            <div key={item.problem} className="py-3">
              <div className="text-sm font-semibold text-slate-800">{item.problem}</div>
              <div className="mt-0.5 text-xs text-slate-600">{item.fix}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
