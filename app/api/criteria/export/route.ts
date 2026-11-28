import { getCriteriaFull, getGroups, getPillars } from '@/lib/repo';
import { getSettings } from '@/lib/settings';
import { handle } from '@/lib/http';
import type { CriteriaBundle } from '@/lib/types';

/** ส่งออกโครงสร้างเกณฑ์ปัจจุบันเป็นไฟล์ JSON (ใช้แก้ไข/นำเข้าที่โรงพยาบาลอื่นได้) */
export const GET = handle(async () => {
  const [settings, pillars, groups, criteria] = await Promise.all([getSettings(), getPillars(), getGroups(), getCriteriaFull({ includeInactive: false })]);
  const pCode = new Map(pillars.map((p) => [p.id, p.code]));
  const bundle: CriteriaBundle = {
    format: 'smart-hospital-criteria',
    version: 1,
    title: `เกณฑ์โรงพยาบาลอัจฉริยะ ปีงบประมาณ ${settings.hospital.fiscalYear}`,
    fiscalYear: settings.hospital.fiscalYear,
    source: 'export',
    generatedAt: new Date().toISOString(),
    pillars: pillars.map(({ id: _id, ...p }) => p),
    groups: groups.map(({ id: _id, pillarId, ...g }) => ({ ...g, pillarCode: pCode.get(pillarId) ?? '' })),
    criteria: criteria.map((c) => ({
      pillarCode: c.pillarCode, groupCode: c.groupCode, code: c.code, title: c.title, description: c.description, passCondition: c.passCondition,
      explanation: c.explanation, evidenceGuide: c.evidenceGuide, choiceType: c.choiceType, fullScore: c.fullScore, essentialScore: c.essentialScore,
      isEssential: c.isEssential, policyClass: c.policyClass, policyNote: c.policyNote, defaultResponsible: c.defaultResponsible, sortOrder: c.sortOrder,
      choices: c.choices.map(({ id: _id, ...ch }) => ch),
    })),
  };
  return new Response(JSON.stringify(bundle, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="criteria-${settings.hospital.fiscalYear}-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});
