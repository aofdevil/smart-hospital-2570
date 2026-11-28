import { getCriteriaFull, getPillars } from '@/lib/repo';
import { getSettings } from '@/lib/settings';
import { SlideStudio } from '@/components/slides/SlideStudio';

export const dynamic = 'force-dynamic';

export default async function SlidesPage() {
  const [settings, pillars, criteria] = await Promise.all([getSettings(), getPillars(), getCriteriaFull()]);
  return <SlideStudio settings={settings} pillars={pillars} criteria={criteria} />;
}
