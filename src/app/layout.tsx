import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Automation Life — Gmail Cleanup, Calendar & CareerRadar',
  description:
    'Always-on automation hub for Gmail Cleanup & Calendar Reminders and CareerRadar GitHub Skill Profiling + Gemini Job Matching.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
