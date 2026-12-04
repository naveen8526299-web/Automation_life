'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  ExternalLink,
  GitBranch,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ErrorRecord,
  JobRecord,
  JobStatus,
  PublicSettings,
  SkillRecord,
} from '@/lib/types';

interface CareerRadarTabProps {
  settings: PublicSettings;
  skills: SkillRecord[];
  jobs: JobRecord[];
  errors: ErrorRecord[];
  busyKey: string | null;
  onRunCareerRadar: (
    branch: 'build_profile' | 'match_jobs',
    mode?: 'live' | 'simulation',
    extra?: Record<string, unknown>,
  ) => void;
  onSaveSettings: (patch: Record<string, unknown>) => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CareerRadarTab({
  settings,
  skills,
  jobs,
  errors,
  busyKey,
  onRunCareerRadar,
  onSaveSettings,
  onRefresh,
  onNotify,
}: CareerRadarTabProps) {
  const [ghUsername, setGhUsername] = useState(settings.github.username);
  const [replaceExisting, setReplaceExisting] = useState(true);

  const [crEnabled, setCrEnabled] = useState(settings.careerRadar.enabled);
  const [crHour, setCrHour] = useState(settings.careerRadar.hour);
  const [crMinute, setCrMinute] = useState(settings.careerRadar.minute);
  const [jobTag, setJobTag] = useState(settings.careerRadar.jobTag);
  const [jobCount, setJobCount] = useState(settings.careerRadar.jobCount);
  const [minScore, setMinScore] = useState(settings.careerRadar.minScoreToApply);

  const [newSkill, setNewSkill] = useState('');
  const [newLevel, setNewLevel] = useState(2);
  const [newEvidence, setNewEvidence] = useState('');

  const [jobFilter, setJobFilter] = useState<'all' | 'apply' | 'learn' | 'applied'>('all');

  const hasLiveBranchB = Boolean(ghUsername.trim() && settings.gemini.hasApiKey);
  const hasLiveBranchA = Boolean(settings.gemini.hasApiKey);

  const filteredJobs = jobs.filter((job) => {
    if (jobFilter === 'apply') return job.score >= minScore;
    if (jobFilter === 'learn') return job.score < minScore;
    if (jobFilter === 'applied') return job.status === 'applied';
    return true;
  });

  async function handleAddSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!newSkill.trim()) return;
    const res = await fetch('/api/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skill: newSkill.trim(),
        level: newLevel,
        evidence: newEvidence.trim() || 'Added manually',
      }),
    });
    if (!res.ok) {
      onNotify('Failed to add skill', true);
      return;
    }
    setNewSkill('');
    setNewLevel(2);
    setNewEvidence('');
    await onRefresh();
    onNotify('Skill added to Profile');
  }

  async function handleUpdateSkillLevel(id: string, level: number) {
    await fetch('/api/skills', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, level }),
    });
    await onRefresh();
  }

  async function handleDeleteSkill(id: string) {
    await fetch(`/api/skills?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleUpdateJob(id: string, patch: { status?: JobStatus; deadline?: string }) {
    await fetch('/api/jobs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    await onRefresh();
  }

  async function handleClearErrors() {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_errors' }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* Branch B & Branch A Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Branch B */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Branch B: Build Skill Profile from GitHub
              </h2>
              <p className="text-xs text-slate-500">
                Fetches public repos (<code className="rounded bg-slate-100 px-1">api.github.com</code>), skips forks, extracts conservative 0–5 levels
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">GitHub Username</label>
              <input
                type="text"
                placeholder="e.g. naveen8526299-web"
                value={ghUsername}
                onChange={(e) => setGhUsername(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              Replace existing extracted profile skills (prevents duplicate rows)
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              onClick={() => onSaveSettings({ github: { username: ghUsername } })}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Save Username
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunCareerRadar('build_profile', 'simulation', {
                  githubUsernameOverride: ghUsername,
                  replaceExisting,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate / GitHub Local Parse
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunCareerRadar('build_profile', hasLiveBranchB ? 'live' : 'simulation', {
                  githubUsernameOverride: ghUsername,
                  replaceExisting,
                })
              }
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {hasLiveBranchB ? 'Build with Gemini' : 'Build Demo Profile'}
            </button>
          </div>
        </div>

        {/* Branch A */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Branch A: Daily Job Matching (Jobicy + AI)
                </h2>
                <p className="text-xs text-slate-500">
                  Scores jobs against Profile skills (level ≥ 2 = &ldquo;have it&rdquo;), upserts by link
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={crEnabled}
                onChange={(e) => setCrEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              7 AM Schedule
            </label>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-600">Jobicy Tag</label>
              <input
                type="text"
                value={jobTag}
                onChange={(e) => setJobTag(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Fetch Count</label>
              <input
                type="number"
                min={1}
                max={50}
                value={jobCount}
                onChange={(e) => setJobCount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Apply ≥ %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Hour (IST)</label>
              <div className="mt-1 flex gap-1">
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={crHour}
                  onChange={(e) => setCrHour(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={crMinute}
                  onChange={(e) => setCrMinute(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              onClick={() =>
                onSaveSettings({
                  careerRadar: {
                    enabled: crEnabled,
                    hour: crHour,
                    minute: crMinute,
                    jobTag,
                    jobCount,
                    minScoreToApply: minScore,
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
                onRunCareerRadar('match_jobs', 'simulation', {
                  simulateFetchError: true,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Test Error Path
            </button>
            <button
              disabled={busyKey !== null}
              onClick={() =>
                onRunCareerRadar('match_jobs', 'simulation', {
                  tagOverride: jobTag,
                  countOverride: jobCount,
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
                onRunCareerRadar('match_jobs', hasLiveBranchA ? 'live' : 'simulation', {
                  tagOverride: jobTag,
                  countOverride: jobCount,
                })
              }
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {hasLiveBranchA ? 'Score Live Jobs' : 'Run Demo Match'}
            </button>
          </div>
        </div>
      </div>

      {/* Profile Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Profile Table ({skills.length} skills)
            </h3>
            <p className="text-xs text-slate-500">
              Adjust levels (0–5) if Gemini overestimated. Skills at level 2+ count as &ldquo;have it&rdquo; during job scoring.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddSkill} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            placeholder="Skill name (e.g. Python)"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-3"
          />
          <select
            value={newLevel}
            onChange={(e) => setNewLevel(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
          >
            {[0, 1, 2, 3, 4, 5].map((lvl) => (
              <option key={lvl} value={lvl}>
                Level {lvl} {lvl >= 2 ? '(Have it)' : '(Learning)'}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Evidence (repo or project proof)"
            value={newEvidence}
            onChange={(e) => setNewEvidence(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:col-span-5"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Skill
          </button>
        </form>

        {skills.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No skills in Profile yet. Run Branch B above or add skills manually.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Skill</th>
                  <th className="py-2 pr-4">Level (0–5)</th>
                  <th className="py-2 pr-4">Evidence</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {skills.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2 pr-4 font-medium text-slate-900">{s.skill}</td>
                    <td className="py-2 pr-4">
                      <select
                        value={s.level}
                        onChange={(e) => handleUpdateSkillLevel(s.id, Number(e.target.value))}
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          s.level >= 2
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} {n >= 2 ? '✓' : ''}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-4 text-xs text-slate-600">{s.evidence}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => handleDeleteSkill(s.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete skill"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Jobs Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Jobs Table ({filteredJobs.length})
            </h3>
            <p className="text-xs text-slate-500">
              Deduplicated by job link. Scores ≥ {minScore}% are flagged &ldquo;apply now&rdquo;.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'apply', 'learn', 'applied'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setJobFilter(f)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  jobFilter === f
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f === 'all'
                  ? 'All'
                  : f === 'apply'
                    ? `Apply Now (≥${minScore}%)`
                    : f === 'learn'
                      ? 'Learn First'
                      : 'Applied'}
              </button>
            ))}
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No scored jobs match this filter. Run Branch A above to fetch and score remote jobs.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Role &amp; Company</th>
                  <th className="py-2 pr-4">Matched Skills</th>
                  <th className="py-2 pr-4">Missing Skills</th>
                  <th className="py-2 pr-4">Action &amp; Status</th>
                  <th className="py-2 pr-4">Deadline</th>
                  <th className="py-2 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="align-top hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          job.score >= minScore
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {job.score}%
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">{job.role}</div>
                      <div className="text-xs text-slate-500">
                        {job.company} · {job.source} · {job.date}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-emerald-700">
                      {job.matched || '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-rose-700">
                      {job.missing || 'None'}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="text-xs font-medium text-slate-700">{job.action}</div>
                      <select
                        value={job.status}
                        onChange={(e) =>
                          handleUpdateJob(job.id, { status: e.target.value as JobStatus })
                        }
                        className="mt-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
                      >
                        <option value="new">New</option>
                        <option value="applied">Applied</option>
                        <option value="learning">Learning</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="date"
                        value={job.deadline}
                        onChange={(e) => handleUpdateJob(job.id, { deadline: e.target.value })}
                        className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-700"
                      />
                    </td>
                    <td className="py-3 text-right">
                      {job.link && (
                        <a
                          href={job.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Errors Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Errors Table ({errors.length})
            </h3>
          </div>
          {errors.length > 0 && (
            <button
              onClick={handleClearErrors}
              className="text-xs font-medium text-slate-500 hover:text-rose-600"
            >
              Clear Errors
            </button>
          )}
        </div>

        {errors.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No errors logged. Use <strong>Test Error Path</strong> in Branch A above to verify failed fetches are captured cleanly.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">URL</th>
                  <th className="py-2">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {errors.map((err) => (
                  <tr key={err.id}>
                    <td className="py-2 pr-4 whitespace-nowrap text-slate-500">{err.time}</td>
                    <td className="py-2 pr-4 font-medium text-slate-700">{err.source}</td>
                    <td className="py-2 pr-4 font-mono text-slate-600">{err.url}</td>
                    <td className="py-2 text-rose-700">{err.message}</td>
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
