import { getCriteriaFull, getPillars } from '@/lib/repo';
import { getSettings } from '@/lib/settings';
import { DocumentStudio } from '@/components/doc/DocumentStudio';

export const dynamic = 'force-dynamic';

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ scope?: string; code?: string }> }) {
  const sp = await searchParams;
  const [settings, pillars, criteria] = await Promise.all([getSettings(), getPillars(), getCriteriaFull()]);
  const scope = sp.scope === 'pillar' || sp.scope === 'criterion' ? sp.scope : 'all';
  return <DocumentStudio settings={settings} pillars={pillars} criteria={criteria} initialScope={scope} initialCode={sp.code ?? ''} />;
}
