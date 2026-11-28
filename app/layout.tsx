import type { Metadata } from 'next';
import '@fontsource/kanit/300.css';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/500.css';
import '@fontsource/kanit/600.css';
import '@fontsource/kanit/700.css';
import '@fontsource/sarabun/400.css';
import '@fontsource/sarabun/400-italic.css';
import '@fontsource/sarabun/600.css';
import '@fontsource/sarabun/700.css';
import 'sweetalert2/dist/sweetalert2.min.css';
import './globals.css';
import { getSettingsSafe } from '@/lib/settings';
import { getDbConfig } from '@/lib/db';
import { getReportData } from '@/lib/repo';
import { themeCss } from '@/lib/theme';
import { AppShell, type HeaderStats } from '@/components/AppShell';
import { ThemeProvider } from '@/components/ThemeProvider';
import { SetupWizard } from '@/components/settings/SetupWizard';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSettingsSafe();
  return {
    title: `Smart Hospital ${settings.hospital.fiscalYear} — ${settings.hospital.nameTh}`,
    description: 'ระบบบริหารจัดการเกณฑ์และหลักฐานโรงพยาบาลอัจฉริยะ (Smart Hospital Criteria & Evidence Management System)',
    icons: settings.hospital.logoPath ? [{ url: `/api/files/${settings.hospital.logoPath}` }] : undefined,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { settings, dbError: settingsError } = await getSettingsSafe();
  let dbError = settingsError;
  let stats: HeaderStats | null = null;

  if (!dbError) {
    try {
      const { summary } = await getReportData();
      if (summary.count === 0) {
        dbError = 'ยังไม่มีข้อมูลเกณฑ์ในฐานข้อมูล — กด "สร้างตาราง & นำเข้าเกณฑ์" เพื่อเริ่มใช้งาน';
      } else {
        const c = settings.certification.ctam;
        stats = {
          score: summary.score,
          fullScore: summary.fullScore,
          essentialEarned: summary.essentialEarned,
          essentialScore: summary.essentialScore,
          levelName: summary.level.name,
          levelPassed: summary.level.passed,
          levelColor: summary.level.color,
          ctamPassed: c.passed,
          ctamText: `CTAM+ ${c.passed ? 'ผ่าน' : 'ไม่ผ่าน'} (${c.passedItems}/${c.totalItems})`,
          ctamPending: Math.max(0, c.totalItems - c.passedItems),
          count: summary.count,
          essentialPending: summary.pillars.reduce((s, p) => s + p.essentialPending.length, 0),
          passPercent: Math.round(summary.passPercent),
          essentialPercent: summary.essentialScore ? Math.round((summary.essentialEarned / summary.essentialScore) * 100) : 0,
        };
      }
    } catch (e) {
      dbError = (e as Error).message;
    }
  }

  const cfg = getDbConfig();
  return (
    <html lang="th">
      <head>
        <style id="theme-vars" dangerouslySetInnerHTML={{ __html: themeCss(settings.theme.colors) }} />
      </head>
      <body>
        <ThemeProvider colors={settings.theme.colors}>
          {dbError || !stats ? (
            <SetupWizard
              error={dbError ?? 'ไม่สามารถโหลดข้อมูลได้'}
              config={{ host: cfg.host, port: cfg.port, database: cfg.database, user: cfg.user, connectionLimit: cfg.connectionLimit }}
            />
          ) : (
            <AppShell hospital={settings.hospital} stats={stats}>
              {children}
            </AppShell>
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
