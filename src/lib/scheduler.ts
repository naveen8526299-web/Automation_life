import { formatDateInTimezone, getZonedParts } from './parsers.ts';
import { readStore, updateStore } from './store.ts';
import {
  runCareerRadarMatchJobs,
  runGmailFlow1CleanPromotions,
  runGmailFlow2StarAndRemind,
} from './workflows.ts';

declare global {
  var __automationLifeSchedulerStarted: boolean | undefined;
  var __automationLifeSchedulerBusy: boolean | undefined;
}

export async function tickScheduler(): Promise<{
  checkedAt: string;
  triggered: string[];
}> {
  if (globalThis.__automationLifeSchedulerBusy) {
    return { checkedAt: new Date().toISOString(), triggered: [] };
  }

  globalThis.__automationLifeSchedulerBusy = true;
  const triggered: string[] = [];

  try {
    const store = await readStore();
    if (!store.scheduler.active) {
      return { checkedAt: new Date().toISOString(), triggered: [] };
    }

    const now = new Date();
    const tz = store.settings.timezone || 'Asia/Kolkata';
    const zoned = getZonedParts(now, tz);
    const todayStr = formatDateInTimezone(now, tz);

    // 1. Gmail Flow 1: Clean Promotions (once a day at configured hour:minute)
    const f1 = store.settings.gmailFlow1;
    if (
      f1.enabled &&
      store.settings.google.connected &&
      store.scheduler.lastPromotionsRunDate !== todayStr &&
      (zoned.hour > f1.hour || (zoned.hour === f1.hour && zoned.minute >= f1.minute))
    ) {
      await updateStore((s) => ({
        ...s,
        scheduler: { ...s.scheduler, lastPromotionsRunDate: todayStr },
      }));
      await runGmailFlow1CleanPromotions({ mode: 'live' }).catch(() => undefined);
      triggered.push('gmail_flow1_clean_promotions');
    }

    // 2. Gmail Flow 2: Star & Remind (every intervalMinutes, default 60m)
    const f2 = store.settings.gmailFlow2;
    const lastF2Ms = store.scheduler.lastStarRemindRunAt
      ? new Date(store.scheduler.lastStarRemindRunAt).getTime()
      : 0;
    const elapsedF2Min = (now.getTime() - lastF2Ms) / 60_000;
    if (
      f2.enabled &&
      store.settings.google.connected &&
      elapsedF2Min >= Math.max(5, f2.intervalMinutes)
    ) {
      await updateStore((s) => ({
        ...s,
        scheduler: { ...s.scheduler, lastStarRemindRunAt: now.toISOString() },
      }));
      await runGmailFlow2StarAndRemind({ mode: 'live' }).catch(() => undefined);
      triggered.push('gmail_flow2_star_and_remind');
    }

    // 3. CareerRadar Branch A: Daily Job Matching (7:00 AM Asia/Kolkata default)
    const cr = store.settings.careerRadar;
    if (
      cr.enabled &&
      store.settings.gemini.apiKey &&
      store.skills.length > 0 &&
      store.scheduler.lastCareerRadarRunDate !== todayStr &&
      (zoned.hour > cr.hour || (zoned.hour === cr.hour && zoned.minute >= cr.minute))
    ) {
      await updateStore((s) => ({
        ...s,
        scheduler: { ...s.scheduler, lastCareerRadarRunDate: todayStr },
      }));
      await runCareerRadarMatchJobs({ mode: 'live' }).catch(() => undefined);
      triggered.push('careerradar_daily_job_match');
    }

    return { checkedAt: now.toISOString(), triggered };
  } finally {
    globalThis.__automationLifeSchedulerBusy = false;
  }
}

export function startAlwaysOnScheduler() {
  if (globalThis.__automationLifeSchedulerStarted) return;
  globalThis.__automationLifeSchedulerStarted = true;

  // Check every 60 seconds; lightweight in-memory + file check
  const interval = setInterval(() => {
    void tickScheduler();
  }, 60_000);

  if (typeof interval.unref === 'function') {
    interval.unref();
  }
}
