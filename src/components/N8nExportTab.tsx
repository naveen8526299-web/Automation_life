'use client';

import { Copy, Download, FileJson, Wrench } from 'lucide-react';
import {
  CAREERRADAR_WORKFLOW_JSON,
  GMAIL_WORKFLOW_JSON,
} from '@/lib/n8n-workflows';

interface N8nExportTabProps {
  onNotify: (msg: string) => void;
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
    fix: 'Copy the exact Redirect URI from Settings (/api/auth/google/callback) into Google Cloud Auth Platform → Clients → Authorized redirect URIs.',
  },
  {
    problem: 'access_denied on Google Sign-in',
    fix: 'Add your Gmail address under Google Auth Platform → Audience → Test users (keep Publishing status as Testing).',
  },
  {
    problem: 'Credential error after ~7 days',
    fix: 'In Testing mode Google expires OAuth tokens weekly. Click Reconnect Google Account in Settings.',
  },
  {
    problem: 'Gemini 429 rate limit',
    fix: 'Free tier allows ~5 requests/min. Wait 60 seconds and run once, or choose a Flash-Lite model in Settings.',
  },
  {
    problem: 'Codespaces sleeps after 30 minutes',
    fix: 'Run this web app on an always-on host (Docker, Railway, Render, Fly.io, or Vercel + Cron) so the built-in scheduler executes 7 AM & hourly runs reliably.',
  },
];

export function N8nExportTab({ onNotify }: N8nExportTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[
          {
            title: 'Workflow 1: Gmail Cleanup, Starring & Calendar Agent',
            subtitle:
              'Includes the completed If Meeting Email + Parse Meeting Date & Time Code nodes.',
            filename: 'gmail-cleanup-calendar-agent.json',
            data: GMAIL_WORKFLOW_JSON,
          },
          {
            title: 'Workflow 2: CareerRadar Agent (Branch A + Branch B)',
            subtitle:
              'Includes GitHub Summarizer, tolerant JSON cleaners, Jobicy error path, and Airtable Upsert.',
            filename: 'careerradar-agent.json',
            data: CAREERRADAR_WORKFLOW_JSON,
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
