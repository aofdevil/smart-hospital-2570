import { getCtamItems } from '@/lib/ctam';
import { getSettings } from '@/lib/settings';
import { getReportData } from '@/lib/repo';
import { CtamDocumentStudio } from '@/components/ctam/CtamDocumentStudio';

export const dynamic = 'force-dynamic';

export default async function CtamDocumentPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const sp = await searchParams;
  const [settings, items, { summary }] = await Promise.all([getSettings(), getCtamItems(), getReportData()]);
  return <CtamDocumentStudio settings={settings} items={items} summary={summary} initialCode={sp.code ?? ''} />;
}
