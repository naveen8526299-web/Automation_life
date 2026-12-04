import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { readStore } from './store.ts';
import {
  runCareerRadarBuildProfile,
  runCareerRadarMatchJobs,
  runGmailFlow1CleanPromotions,
  runGmailFlow2StarAndRemind,
} from './workflows.ts';

const STORE_FILE = path.join(process.cwd(), 'data', 'automation-life.json');

test.after(async () => {
  await rm(STORE_FILE, { force: true });
});

test('end-to-end simulation flows work for Gmail and CareerRadar', async () => {
  await rm(STORE_FILE, { force: true });

  const flow1 = await runGmailFlow1CleanPromotions({ mode: 'simulation' });
  assert.equal(flow1.run.status, 'success');
  assert.equal(flow1.logs.length, 3);

  const flow2 = await runGmailFlow2StarAndRemind({ mode: 'simulation' });
  assert.equal(flow2.run.status, 'success');
  assert.equal(flow2.logs.length, 3);
  const meetingLogs = flow2.logs.filter((l) => l.isMeeting && l.calendarEventId);
  const nonMeetingLogs = flow2.logs.filter((l) => !l.isMeeting && !l.calendarEventId);
  assert.equal(meetingLogs.length, 2);
  assert.equal(nonMeetingLogs.length, 1);
  assert.equal(meetingLogs[0].calendarEventStart, '2026-12-06T17:00:00+05:30');
  assert.equal(meetingLogs[0].calendarEventEnd, '2026-12-06T18:00:00+05:30');

  const branchB = await runCareerRadarBuildProfile({
    mode: 'simulation',
    githubUsernameOverride: '',
    replaceExisting: true,
  });
  assert.equal(branchB.run.status, 'success');
  assert.ok(branchB.skills.length >= 4);

  const branchA = await runCareerRadarMatchJobs({ mode: 'simulation' });
  assert.equal(branchA.run.status, 'success');
  assert.ok(branchA.jobs.length >= 1);

  await assert.rejects(() =>
    runCareerRadarMatchJobs({ mode: 'simulation', simulateFetchError: true }),
  );
  const store = await readStore();
  assert.ok(store.errors.length >= 1);
  assert.match(store.errors[0].message, /Simulated Jobicy fetch failure/);
});
