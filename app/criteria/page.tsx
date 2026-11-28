import { getCriteriaFull, getPillars, getGroups } from '@/lib/repo';
import { CriteriaTracker, type TrackerRow } from '@/components/criteria/CriteriaTracker';

export const dynamic = 'force-dynamic';

export default async function CriteriaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [criteria, pillars, groups] = await Promise.all([getCriteriaFull(), getPillars(), getGroups()]);
  const rows: TrackerRow[] = criteria.map((c) => ({
    id: c.id,
    code: c.code,
    pillarCode: c.pillarCode,
    groupCode: c.groupCode,
    groupName: c.groupName,
    title: c.title,
    choiceType: c.choiceType,
    fullScore: c.fullScore,
    essentialScore: c.essentialScore,
    status: c.assessment.status,
    score: c.assessment.score,
    essentialEarned: c.assessment.essentialEarned,
    evidence: c.evidence.length,
    responsible: c.assessment.responsible,
    priority: c.assessment.priority,
    quarter: c.assessment.targetQuarter,
    updatedAt: c.assessment.updatedAt,
    isCustom: c.isCustom,
  }));
  return (
    <CriteriaTracker
      rows={rows}
      pillars={pillars.map((p) => ({ code: p.code, name: p.name }))}
      groups={groups.map((g) => ({ code: g.code, name: g.name, pillarCode: pillars.find((p) => p.id === g.pillarId)?.code ?? '' }))}
      initial={{ pillar: sp.pillar ?? '', status: sp.status ?? '', q: sp.q ?? '', essential: sp.essential ?? '' }}
    />
  );
}
