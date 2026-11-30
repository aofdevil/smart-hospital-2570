import { getHs4Items } from '@/lib/hs4';
import { getSettings } from '@/lib/settings';
import { getReportData } from '@/lib/repo';
import { Hs4DocumentStudio } from '@/components/hs4/Hs4DocumentStudio';

export const dynamic = 'force-dynamic';

export default async function Hs4DocumentPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const sp = await searchParams;
  const [settings, items, { summary }] = await Promise.all([getSettings(), getHs4Items(), getReportData()]);
  return <Hs4DocumentStudio settings={settings} items={items} summary={summary} initialCode={sp.code ?? ''} />;
}
