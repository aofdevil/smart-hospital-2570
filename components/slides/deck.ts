/**
 * Auto Slide Generator — สร้างรายการสไลด์จากข้อมูลจริง (ภาพรวม + ชุดสไลด์แยกรายด้าน)
 * เพิ่ม/ลด/เรียงลำดับประเภทสไลด์ได้ที่ไฟล์นี้ ส่วนหน้าตาอยู่ที่ templates.tsx
 */
import { chunk } from '@/lib/format';
import type { OverallSummary, PillarSummary } from '@/lib/scoring';
import type { SlideSettings } from '@/lib/settings-schema';
import type { CriterionFull, EvidenceFile } from '@/lib/types';

export type SlideSpec =
  | { id: string; type: 'cover'; title: string }
  | { id: string; type: 'overview'; title: string }
  | { id: string; type: 'matrix'; title: string }
  | { id: string; type: 'pillar'; title: string; pillarCode: string; ps: PillarSummary }
  | { id: string; type: 'pillar-groups'; title: string; pillarCode: string; ps: PillarSummary; groups: PillarSummary['groups']; part: number; parts: number }
  | { id: string; type: 'pillar-failed'; title: string; pillarCode: string; ps: PillarSummary; items: CriterionFull[]; part: number; parts: number }
  | { id: string; type: 'pillar-evidence'; title: string; pillarCode: string; ps: PillarSummary; items: Array<{ c: CriterionFull; e: EvidenceFile }>; part: number; parts: number }
  | { id: string; type: 'closing'; title: string };

export type SlideType = SlideSpec['type'];

export function buildDeck(summary: OverallSummary, criteria: CriterionFull[], cfg: SlideSettings): SlideSpec[] {
  const out: SlideSpec[] = [{ id: 'cover', type: 'cover', title: 'ปกนำเสนอ 16:9' }];
  if (cfg.includeOverview) {
    out.push({ id: 'overview', type: 'overview', title: 'สรุปคะแนนจริง 5 ด้าน & ระดับการรับรอง' });
    out.push({ id: 'matrix', type: 'matrix', title: 'ภาพรวมผ่าน / ไม่ผ่าน รายด้าน' });
  }
  for (const ps of summary.pillars) {
    const pc = ps.pillar.code;
    const short = `ด้านที่ ${pc}`;
    out.push({ id: `p${pc}`, type: 'pillar', title: `${short}: ${ps.pillar.name}`, pillarCode: pc, ps });
    if (cfg.includeGroupScores && ps.groups.length > 1) {
      const parts = chunk(ps.groups, 12);
      parts.forEach((g, i) => out.push({ id: `p${pc}-g${i}`, type: 'pillar-groups', title: `${short} — คะแนนรายหมวด${parts.length > 1 ? ` (${i + 1})` : ''}`, pillarCode: pc, ps, groups: g, part: i + 1, parts: parts.length }));
    }
    if (cfg.includeFailedList && ps.notPassed.length) {
      const sorted = [...ps.notPassed].sort((a, b) => Number(b.essentialScore > 0) - Number(a.essentialScore > 0) || b.fullScore - a.fullScore);
      const parts = chunk(sorted, Math.max(4, cfg.failedPerSlide || 8));
      parts.forEach((items, i) => out.push({ id: `p${pc}-f${i}`, type: 'pillar-failed', title: `${short} — ข้อที่ยังไม่ผ่าน${parts.length > 1 ? ` (${i + 1})` : ''}`, pillarCode: pc, ps, items, part: i + 1, parts: parts.length }));
    }
    if (cfg.includeEvidence) {
      const ev = criteria
        .filter((c) => c.pillarId === ps.pillar.id)
        .flatMap((c) => c.evidence.filter((e) => e.showInSlide).map((e) => ({ c, e })))
        .sort((a, b) => Number(b.e.isHighlight) - Number(a.e.isHighlight));
      const parts = chunk(ev, cfg.evidencePerSlide || 4);
      parts.forEach((items, i) => out.push({ id: `p${pc}-e${i}`, type: 'pillar-evidence', title: `${short} — ภาพหลักฐาน${parts.length > 1 ? ` (${i + 1})` : ''}`, pillarCode: pc, ps, items, part: i + 1, parts: parts.length }));
    }
  }
  out.push({ id: 'closing', type: 'closing', title: 'สรุปแผนการดำเนินงานต่อ' });
  return out;
}
