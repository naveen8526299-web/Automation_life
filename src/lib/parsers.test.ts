import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCareerRadarWorkflowJson,
  GMAIL_WORKFLOW_JSON,
} from './n8n-workflows.ts';
import {
  isMeetingEmail,
  parseGeminiJobs,
  parseGeminiSkills,
  parseMeetingDateTime,
  shapeJobicyJobs,
  summarizeGitHubRepos,
} from './parsers.ts';

test('isMeetingEmail detects meeting invites and ignores generic billing notices', () => {
  assert.equal(
    isMeetingEmail(
      'Meeting Invitation - Google Meet: Backend Interview',
      'Date: 04-12-2026 Time: 5.00pm-6.00pm',
    ),
    true,
  );
  assert.equal(
    isMeetingEmail(
      'Your AWS Billing Statement is Available',
      'View your invoice in the billing console.',
    ),
    false,
  );
});

test('parseMeetingDateTime extracts DD-MM-YYYY and 12h time range in Asia/Kolkata', () => {
  const result = parseMeetingDateTime(
    'Meeting Invitation - Google Meet',
    'Please join.\nDate: 04-12-2026\nTime: 5.00pm-6.00pm',
    { timeZone: 'Asia/Kolkata' },
  );
  assert.equal(result.parsedFromEmail, true);
  assert.equal(result.startIso, '2026-12-04T17:00:00+05:30');
  assert.equal(result.endIso, '2026-12-04T18:00:00+05:30');
});

test('parseMeetingDateTime falls back to +1h..+2h when email has no date/time', () => {
  const fixedNow = new Date('2026-12-04T10:00:00+05:30');
  const result = parseMeetingDateTime('Quick Sync', 'Let us catch up later', {
    now: fixedNow,
    timeZone: 'Asia/Kolkata',
    defaultDurationMinutes: 60,
  });
  assert.equal(result.parsedFromEmail, false);
  assert.equal(result.startIso, '2026-12-04T11:00:00+05:30');
  assert.equal(result.endIso, '2026-12-04T12:00:00+05:30');
});

test('summarizeGitHubRepos skips forks and sorts languages descending', () => {
  const out = summarizeGitHubRepos([
    { name: 'forked-repo', fork: true, language: 'Rust', topics: ['rust'] },
    { name: 'app-one', fork: false, language: 'Python', topics: ['fastapi'], description: 'API' },
    { name: 'app-two', fork: false, language: 'Python', topics: ['docker'], description: 'Bot' },
    { name: 'web-ui', fork: false, language: 'TypeScript', topics: ['nextjs'], description: 'UI' },
  ]);
  assert.equal(out.nonForkCount, 3);
  assert.match(out.summary, /Python: 2 repos/);
  assert.match(out.summary, /TypeScript: 1 repos/);
  assert.doesNotMatch(out.summary, /forked-repo/);
});

test('parseGeminiSkills tolerates stray characters and deduplicates case-insensitively', () => {
  const noisy =
    '```json\n{"skills":[\n{"skill":"Python","level":3,"evidence":"2 repos"},\n,{"skill":"python","level":1,"evidence":"dup"}\n{"skill":"Docker","level":2,"evidence":"Dockerfile"}\n{"skill":"Bad","level":9,"evidence":"out of range"}\n]}\n```';
  const skills = parseGeminiSkills(noisy);
  assert.equal(skills.length, 2);
  assert.deepEqual(skills[0], { skill: 'Python', level: 3, evidence: '2 repos' });
  assert.deepEqual(skills[1], { skill: 'Docker', level: 2, evidence: 'Dockerfile' });
});

test('shapeJobicyJobs and parseGeminiJobs format and score jobs accurately', () => {
  const shaped = shapeJobicyJobs([
    {
      companyName: 'Acme',
      jobTitle: 'Python Automation Eng',
      url: 'https://jobicy.com/1',
      jobLevel: 'Mid',
      jobExcerpt: 'Build n8n and Python pipelines',
    },
  ]);
  assert.match(shaped, /1\. Company: Acme \| Role: Python Automation Eng/);

  const parsed = parseGeminiJobs(
    '{"company":"Acme","role":"Python Automation Eng","link":"https://jobicy.com/1","score":75,"matched":["Python","APIs"],"missing":"Kubernetes","action":""}',
    { minScoreToApply: 60 },
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].score, 75);
  assert.equal(parsed[0].matched, 'Python, APIs');
  assert.equal(parsed[0].action, 'apply now');
});

test('exported n8n workflows include meeting parser and CareerRadar sub-nodes', () => {
  const gmailNodeNames = GMAIL_WORKFLOW_JSON.nodes.map((n) => n.name);
  assert.ok(gmailNodeNames.includes('If Meeting Email'));
  assert.ok(gmailNodeNames.includes('Parse Meeting Date & Time'));
  assert.ok(gmailNodeNames.includes('Create an event'));

  const cr = buildCareerRadarWorkflowJson('naveen8526299-web');
  const crNodeNames = cr.nodes.map((n) => n.name);
  assert.ok(crNodeNames.includes('AI Agent'));
  assert.ok(crNodeNames.includes('Gemini Chat Model'));
  assert.ok(crNodeNames.includes('Get_profile'));
  assert.ok(crNodeNames.includes('Save error'));
  assert.ok(cr.connections['Gemini Chat Model']?.ai_languageModel?.length);
  assert.ok(cr.connections.Get_profile?.ai_tool?.length);
});
