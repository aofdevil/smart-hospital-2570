/**
 * Scoring engine — ตามกติกา choice_type ของเกณฑ์ Smart Hospital 2570 (ชีต 00_คู่มือการให้คะแนน / 01_กติกา_choice_type)
 *
 *  Y/N         : ใช้ค่าของตัวเลือกที่เลือก (ผ่าน = คะแนนเต็ม / ไม่ผ่าน = 0)
 *  multiple    : MAX(choice_value ที่เลือก)
 *  many_select : MIN(คะแนนเต็ม, SUM(choice_value))
 *  one_select  : MAX(choice_value ที่เลือก)  (เลือกได้หลายระบบแต่คิดครั้งเดียว)
 *  two_select  : ถ้าเลือกค่าบวก ≥ 2 → MAX(choice_value) มิฉะนั้น 0
 *  manual      : กรอกคะแนนเอง (เกณฑ์ที่เพิ่มเอง)
 *
 *  คะแนนจำเป็นที่ได้ (required_earned) = IF(criterion_score ≥ criterion_required, criterion_required, 0)
 *  ระดับการรับรอง: ตรวจ เพชร → ทอง → เงิน → ไม่ผ่าน (คะแนนรวม + คะแนนจำเป็นครบ + CTAM+)
 *
 * ไฟล์นี้ใช้ได้ทั้ง client และ server
 */
import type { AssessmentStatus, Choice, ChoiceType, CriterionFull, Pillar } from '@/lib/types';
import type { CertificationSettings } from '@/lib/settings-schema';

export interface ScoreResult {
  score: number;
  essentialEarned: number;
  essentialMet: boolean;
  warnings: string[];
}

const round = (n: number) => Math.round(n * 100) / 100;

export function computeScore(
  c: { choiceType: ChoiceType; fullScore: number; essentialScore: number; choices: Choice[] },
  selected: string[],
  manualScore?: number,
): ScoreResult {
  const warnings: string[] = [];
  const sel = c.choices.filter((ch) => selected.includes(ch.code));
  let score = 0;

  if (c.choiceType === 'manual') {
    score = Math.max(0, Math.min(c.fullScore, Number(manualScore) || 0));
  } else {
    const zeroSel = sel.some((x) => x.isZero);
    const positive = sel.filter((x) => !x.isZero && x.value > 0);
    if (zeroSel && positive.length) {
      warnings.push('เลือก "ไม่มีการดำเนินการ" ร่วมกับตัวเลือกที่มีคะแนน → คะแนนข้อนี้ = 0 (QA warning)');
    } else {
      const values = sel.map((x) => x.value);
      switch (c.choiceType) {
        case 'many_select':
          score = Math.min(c.fullScore, values.reduce((a, b) => a + b, 0));
          break;
        case 'two_select':
          score = positive.length >= 2 ? Math.max(0, ...values) : 0;
          if (positive.length === 1) warnings.push('ต้องเลือกตัวเลือกที่ดำเนินการอย่างน้อย 2 รายการจึงได้คะแนน');
          break;
        case 'multiple':
          if (positive.length > 1) warnings.push('เลือกหลายระดับ — ระบบใช้คะแนนระดับสูงสุด');
          score = values.length ? Math.max(0, ...values) : 0;
          break;
        default:
          score = values.length ? Math.max(0, ...values) : 0;
      }
      score = Math.min(score, c.fullScore);
    }
  }
  score = round(score);
  const essentialMet = c.essentialScore > 0 && score >= c.essentialScore;
  return { score, essentialEarned: essentialMet ? c.essentialScore : 0, essentialMet, warnings };
}

/** แนะนำสถานะจากคะแนน (ผู้ใช้ปรับเองได้) */
export function suggestStatus(c: { essentialScore: number; fullScore: number }, r: ScoreResult, selectedCount: number): AssessmentStatus | null {
  if (selectedCount === 0) return null;
  if (r.score <= 0) return 'failed';
  if (c.essentialScore > 0 && !r.essentialMet) return 'failed';
  return 'passed';
}

export interface StatusCounts {
  passed: number;
  failed: number;
  in_progress: number;
  pending_review: number;
  not_started: number;
}

export interface GroupSummary {
  code: string;
  name: string;
  fullScore: number;
  score: number;
  essentialScore: number;
  essentialEarned: number;
  count: number;
  passed: number;
}

export interface PillarSummary {
  pillar: Pillar;
  count: number;
  fullScore: number;
  score: number;
  essentialScore: number;
  essentialEarned: number;
  essentialCount: number;
  essentialPassed: number;
  essentialComplete: boolean;
  status: StatusCounts;
  passPercent: number;
  scorePercent: number;
  evidenceCount: number;
  withEvidence: number;
  groups: GroupSummary[];
  notPassed: CriterionFull[];
  essentialPending: CriterionFull[];
}

export interface OverallSummary {
  count: number;
  fullScore: number;
  score: number;
  essentialScore: number;
  essentialEarned: number;
  essentialCount: number;
  essentialPassed: number;
  status: StatusCounts;
  passPercent: number;
  scorePercent: number;
  evidenceCount: number;
  withEvidence: number;
  pillars: PillarSummary[];
  level: { key: string; name: string; color: string; passed: boolean; next?: { name: string; gap: number; missing: string[] } };
  ai: { score: number; band: string; meaning: string };
  ctam: CertificationSettings['ctam'];
}

const emptyCounts = (): StatusCounts => ({ passed: 0, failed: 0, in_progress: 0, pending_review: 0, not_started: 0 });
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

export function summarize(pillars: Pillar[], criteria: CriterionFull[], cert: CertificationSettings): OverallSummary {
  const active = criteria.filter((c) => c.isActive);
  const ps: PillarSummary[] = pillars.map((p) => {
    const list = active.filter((c) => c.pillarId === p.id);
    const status = emptyCounts();
    list.forEach((c) => status[c.assessment.status]++);
    const groupsMap = new Map<string, GroupSummary>();
    for (const c of list) {
      const key = c.groupCode || c.code;
      const g = groupsMap.get(key) ?? { code: key, name: c.groupName || c.title, fullScore: 0, score: 0, essentialScore: 0, essentialEarned: 0, count: 0, passed: 0 };
      g.fullScore += c.fullScore;
      g.score += c.assessment.score;
      g.essentialScore += c.essentialScore;
      g.essentialEarned += c.assessment.essentialEarned;
      g.count++;
      if (c.assessment.status === 'passed') g.passed++;
      groupsMap.set(key, g);
    }
    const fullScore = round(list.reduce((s, c) => s + c.fullScore, 0));
    const score = round(list.reduce((s, c) => s + c.assessment.score, 0));
    const essentialScore = round(list.reduce((s, c) => s + c.essentialScore, 0));
    const essentialEarned = round(list.reduce((s, c) => s + c.assessment.essentialEarned, 0));
    const ess = list.filter((c) => c.essentialScore > 0);
    return {
      pillar: p,
      count: list.length,
      fullScore,
      score,
      essentialScore,
      essentialEarned,
      essentialCount: ess.length,
      essentialPassed: ess.filter((c) => c.assessment.essentialEarned >= c.essentialScore).length,
      essentialComplete: essentialEarned >= essentialScore,
      status,
      passPercent: pct(status.passed, list.length),
      scorePercent: pct(score, fullScore),
      evidenceCount: list.reduce((s, c) => s + c.evidence.length, 0),
      withEvidence: list.filter((c) => c.evidence.length > 0).length,
      groups: [...groupsMap.values()],
      notPassed: list.filter((c) => c.assessment.status !== 'passed'),
      essentialPending: ess.filter((c) => c.assessment.essentialEarned < c.essentialScore),
    };
  });

  const status = emptyCounts();
  ps.forEach((p) => (Object.keys(status) as (keyof StatusCounts)[]).forEach((k) => (status[k] += p.status[k])));
  const count = active.length;
  const fullScore = round(ps.reduce((s, p) => s + p.fullScore, 0));
  const score = round(ps.reduce((s, p) => s + p.score, 0));
  const essentialScore = round(ps.reduce((s, p) => s + p.essentialScore, 0));
  const essentialEarned = round(ps.reduce((s, p) => s + p.essentialEarned, 0));
  const allEssential = ps.every((p) => p.essentialComplete);

  // ---- ระดับการรับรอง ----
  const levels = [...cert.levels].sort((a, b) => b.minScore - a.minScore);
  const qualifies = (l: CertificationSettings['levels'][number]) =>
    score >= l.minScore && (!l.requireEssential || allEssential) && (!l.requireCtam || cert.ctam.passed);
  const got = levels.find(qualifies);
  const nextIdx = got ? levels.indexOf(got) - 1 : levels.length - 1;
  const nextLevel = nextIdx >= 0 ? levels[nextIdx] : undefined;
  const missing: string[] = [];
  if (nextLevel) {
    if (score < nextLevel.minScore) missing.push(`คะแนนรวมขาดอีก ${round(nextLevel.minScore - score)} คะแนน`);
    if (nextLevel.requireEssential && !allEssential) missing.push(`คะแนนจำเป็นยังไม่ครบ (${essentialEarned}/${essentialScore})`);
    if (nextLevel.requireCtam && !cert.ctam.passed) missing.push('ยังไม่ผ่าน CTAM+');
  }

  // ---- AI maturity (ด้านที่ 5 หรือด้านที่มีชื่อ AI) ----
  const aiPillar = ps.find((p) => /AI|ปัญญาประดิษฐ์/i.test(p.pillar.nameEn + p.pillar.name)) ?? ps[4];
  const aiPct = aiPillar ? pct(aiPillar.score, aiPillar.fullScore) : 0;
  const aiScore = aiPillar ? (aiPillar.fullScore === 100 ? aiPillar.score : aiPct) : 0;
  const band = [...cert.aiBands].reverse().find((b) => aiScore >= b.min) ?? cert.aiBands[0];

  return {
    count,
    fullScore,
    score,
    essentialScore,
    essentialEarned,
    essentialCount: ps.reduce((s, p) => s + p.essentialCount, 0),
    essentialPassed: ps.reduce((s, p) => s + p.essentialPassed, 0),
    status,
    passPercent: pct(status.passed, count),
    scorePercent: pct(score, fullScore),
    evidenceCount: ps.reduce((s, p) => s + p.evidenceCount, 0),
    withEvidence: ps.reduce((s, p) => s + p.withEvidence, 0),
    pillars: ps,
    level: got
      ? { key: got.key, name: got.name, color: got.color, passed: true, next: nextLevel ? { name: nextLevel.name, gap: Math.max(0, nextLevel.minScore - score), missing } : undefined }
      : { key: 'none', name: 'ยังไม่ผ่านเกณฑ์', color: '#dc2626', passed: false, next: nextLevel ? { name: nextLevel.name, gap: Math.max(0, nextLevel.minScore - score), missing } : undefined },
    ai: { score: aiScore, band: band?.name ?? '-', meaning: band?.meaning ?? '' },
    ctam: cert.ctam,
  };
}
