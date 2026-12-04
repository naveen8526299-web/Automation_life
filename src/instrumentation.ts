export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startAlwaysOnScheduler } = await import('./lib/scheduler');
    startAlwaysOnScheduler();
  }
}
