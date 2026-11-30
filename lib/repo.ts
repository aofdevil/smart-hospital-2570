/**
 * Repository — อ่านข้อมูลเกณฑ์/ผลประเมิน/หลักฐาน จากฐานข้อมูลและแปลงเป็น domain types
 */
import { query, execute, transaction } from '@/lib/db';
import { fileUrl } from '@/lib/storage';
import { computeScore, summarize } from '@/lib/scoring';
import { getSettings } from '@/lib/settings';
import type { Assessment, Choice, ChoiceType, CriteriaGroup, CriterionFull, EvidenceFile, Pillar } from '@/lib/types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const mapPillar = (r: Row): Pillar => ({
  id: r.id, code: r.code, name: r.name, nameEn: r.name_en, shortName: r.short_name, description: r.description ?? '',
  fullScore: Number(r.full_score), essentialScore: Number(r.essential_score), color: r.color, sortOrder: r.sort_order,
});

export const mapGroup = (r: Row): CriteriaGroup => ({
  id: r.id, pillarId: r.pillar_id, code: r.code, name: r.name, fullScore: Number(r.full_score),
  essentialScore: Number(r.essential_score), note: r.note ?? '', sortOrder: r.sort_order,
});

const mapChoice = (r: Row): Choice => ({
  id: r.id, code: r.code, label: r.label, value: Number(r.value), requiredValue: Number(r.required_value), isZero: !!r.is_zero, sortOrder: r.sort_order,
});

export const mapEvidence = (r: Row): EvidenceFile => ({
  id: r.id, criterionId: r.criterion_id, filePath: r.file_path, url: fileUrl(r.file_path), originalName: r.original_name,
  mimeType: r.mime_type, fileSize: r.file_size, title: r.title ?? '', caption: r.caption ?? '', sortOrder: r.sort_order,
  showInDocument: !!r.show_in_document, showInSlide: !!r.show_in_slide, isHighlight: !!r.is_highlight, landscape: !!r.landscape, createdAt: r.created_at,
});

function parseSelected(v: unknown): string[] {
  if (!v) return [];
  try {
    const a = JSON.parse(String(v));
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
}

const mapAssessment = (criterionId: number, r?: Row): Assessment => ({
  criterionId,
  status: r?.status ?? 'not_started',
  selectedChoices: parseSelected(r?.selected_choices),
  score: Number(r?.score ?? 0),
  essentialEarned: Number(r?.essential_earned ?? 0),
  resultNote: r?.result_note ?? '',
  suggestion: r?.suggestion ?? '',
  responsible: r?.responsible ?? '',
  priority: r?.priority ?? '',
  targetQuarter: r?.target_quarter ?? '',
  updatedBy: r?.updated_by ?? '',
  updatedAt: r?.updated_at ?? null,
});

export async function getPillars() {
  return (await query('SELECT * FROM pillars ORDER BY sort_order, code')).map(mapPillar);
}
export async function getGroups() {
  return (await query('SELECT * FROM criteria_groups ORDER BY sort_order, id')).map(mapGroup);
}

/** โหลดเกณฑ์ทั้งหมด (หรือกรองตาม id/รหัส) พร้อมผลประเมินและหลักฐาน */
export async function getCriteriaFull(opts: { includeInactive?: boolean; ids?: number[] } = {}): Promise<CriterionFull[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeInactive) where.push('c.is_active = 1');
  if (opts.ids?.length) {
    where.push(`c.id IN (${opts.ids.map(() => '?').join(',')})`);
    params.push(...opts.ids);
  }
  const rows = await query(
    `SELECT c.*, p.code AS pillar_code, g.code AS group_code, g.name AS group_name, p.sort_order AS p_sort
       FROM criteria c
       JOIN pillars p ON p.id = c.pillar_id
       LEFT JOIN criteria_groups g ON g.id = c.group_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.sort_order, c.sort_order, c.id`,
    params,
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const ph = ids.map(() => '?').join(',');
  const [choices, assessments, evidence] = await Promise.all([
    query(`SELECT * FROM criterion_choices WHERE criterion_id IN (${ph}) ORDER BY sort_order, id`, ids),
    query(`SELECT * FROM assessments WHERE criterion_id IN (${ph})`, ids),
    query(`SELECT * FROM evidence_files WHERE criterion_id IN (${ph}) ORDER BY sort_order, id`, ids),
  ]);
  const chBy = groupBy(choices, 'criterion_id');
  const evBy = groupBy(evidence, 'criterion_id');
  const asBy = new Map(assessments.map((a) => [a.criterion_id, a]));
  return rows.map((r) => ({
    id: r.id,
    pillarId: r.pillar_id,
    groupId: r.group_id,
    code: r.code,
    title: r.title,
    description: r.description ?? '',
    passCondition: r.pass_condition ?? '',
    explanation: r.explanation ?? '',
    evidenceGuide: r.evidence_guide ?? '',
    choiceType: r.choice_type as ChoiceType,
    fullScore: Number(r.full_score),
    essentialScore: Number(r.essential_score),
    isEssential: !!r.is_essential,
    policyClass: r.policy_class ?? '',
    policyNote: r.policy_note ?? '',
    defaultResponsible: r.default_responsible ?? '',
    isCustom: !!r.is_custom,
    isActive: !!r.is_active,
    sortOrder: r.sort_order,
    pillarCode: r.pillar_code,
    groupCode: r.group_code ?? '',
    groupName: r.group_name ?? '',
    choices: (chBy.get(r.id) ?? []).map(mapChoice),
    assessment: mapAssessment(r.id, asBy.get(r.id)),
    evidence: (evBy.get(r.id) ?? []).map(mapEvidence),
  }));
}

export async function getCriterionByCode(code: string) {
  const r = await query('SELECT id FROM criteria WHERE code = ?', [code]);
  if (!r.length) return null;
  return (await getCriteriaFull({ includeInactive: true, ids: [r[0].id] }))[0] ?? null;
}

export async function getCriterionById(id: number) {
  return (await getCriteriaFull({ includeInactive: true, ids: [id] }))[0] ?? null;
}

/** ข้อมูลรวมสำหรับ Dashboard / เอกสาร / สไลด์ */
export async function getReportData() {
  const [settings, pillars, groups, criteria] = await Promise.all([getSettings(), getPillars(), getGroups(), getCriteriaFull()]);
  const summary = summarize(pillars, criteria, settings.certification);
  return { settings, pillars, groups, criteria, summary };
}
export type ReportData = Awaited<ReturnType<typeof getReportData>>;

/** คำนวณคะแนนใหม่ทุกข้อ (หลังนำเข้า/แก้เกณฑ์) */
export async function recomputeAllScores() {
  const list = await getCriteriaFull({ includeInactive: true });
  await transaction(async (conn) => {
    for (const c of list) {
      if (c.choiceType === 'manual') continue;
      const r = computeScore(c, c.assessment.selectedChoices);
      if (r.score !== c.assessment.score || r.essentialEarned !== c.assessment.essentialEarned) {
        await conn.query('UPDATE assessments SET score = ?, essential_earned = ? WHERE criterion_id = ?', [r.score, r.essentialEarned, c.id]);
      }
    }
  });
  return list.length;
}

export async function logActivity(criterionId: number | null, action: string, detail: string, actor = '') {
  try {
    await execute('INSERT INTO activity_logs (criterion_id, action, detail, actor) VALUES (?, ?, ?, ?)', [criterionId, action, detail.slice(0, 2000), actor]);
  } catch {
    /* log ไม่ควรทำให้การทำงานหลักล้ม */
  }
}

export async function getRecentActivity(limit = 12) {
  return query(
    `SELECT l.*, c.code, c.title FROM activity_logs l LEFT JOIN criteria c ON c.id = l.criterion_id ORDER BY l.id DESC LIMIT ?`,
    [limit],
  );
}

function groupBy(rows: Row[], key: string) {
  const m = new Map<number, Row[]>();
  for (const r of rows) {
    const k = r[key];
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(r);
  }
  return m;
}
