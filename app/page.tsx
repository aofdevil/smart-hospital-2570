import { getReportData, getRecentActivity } from '@/lib/repo';
import { DashboardView, type DashData } from '@/components/dashboard/DashboardView';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const [{ settings, summary }, activity] = await Promise.all([getReportData(), getRecentActivity(10).catch(() => [])]);

  const slim = (c: (typeof summary.pillars)[number]['notPassed'][number]) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    status: c.assessment.status,
    score: c.assessment.score,
    fullScore: c.fullScore,
    essentialScore: c.essentialScore,
    essentialEarned: c.assessment.essentialEarned,
    evidence: c.evidence.length,
    responsible: c.assessment.responsible,
  });

  const data: DashData = {
    hospital: settings.hospital,
    ctam: settings.certification.ctam,
    overall: {
      count: summary.count,
      fullScore: summary.fullScore,
      score: summary.score,
      essentialScore: summary.essentialScore,
      essentialEarned: summary.essentialEarned,
      essentialCount: summary.essentialCount,
      essentialPassed: summary.essentialPassed,
      status: summary.status,
      passPercent: summary.passPercent,
      scorePercent: summary.scorePercent,
      evidenceCount: summary.evidenceCount,
      withEvidence: summary.withEvidence,
      level: summary.level,
      ai: summary.ai,
    },
    pillars: summary.pillars.map((p) => ({
      id: p.pillar.id,
      code: p.pillar.code,
      name: p.pillar.name,
      nameEn: p.pillar.nameEn,
      color: p.pillar.color,
      count: p.count,
      fullScore: p.fullScore,
      score: p.score,
      essentialScore: p.essentialScore,
      essentialEarned: p.essentialEarned,
      essentialCount: p.essentialCount,
      essentialPassed: p.essentialPassed,
      status: p.status,
      passPercent: p.passPercent,
      scorePercent: p.scorePercent,
      evidenceCount: p.evidenceCount,
      withEvidence: p.withEvidence,
      notPassed: p.notPassed.map(slim),
    })),
    activity: activity.map((a) => ({ id: a.id, code: a.code ?? '', title: a.title ?? '', action: a.action, detail: a.detail ?? '', at: a.created_at })),
  };

  return <DashboardView data={data} />;
}
