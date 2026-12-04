import { readStore, toPublicSettings } from '@/lib/store';
import { AutomationDashboard } from '@/components/AutomationDashboard';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; google_error?: string }>;
}) {
  const [store, params] = await Promise.all([readStore(), searchParams]);

  let initialNotice: { text: string; isError?: boolean } | null = null;
  if (params.google === 'connected') {
    initialNotice = { text: 'Google Gmail & Calendar connected successfully!' };
  } else if (params.google_error) {
    initialNotice = { text: `Google OAuth error: ${params.google_error}`, isError: true };
  }

  return (
    <AutomationDashboard
      initialNotice={initialNotice}
      initialData={{
        settings: toPublicSettings(store.settings),
        skills: store.skills,
        jobs: store.jobs,
        errors: store.errors,
        gmailLogs: store.gmailLogs,
        runHistory: store.runHistory,
        scheduler: store.scheduler,
      }}
    />
  );
}
