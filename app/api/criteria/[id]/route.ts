import { z } from 'zod';
import { execute, query, transaction } from '@/lib/db';
import { handle, ok } from '@/lib/http';
import { getCriterionById, logActivity } from '@/lib/repo';
import { computeScore } from '@/lib/scoring';
import { removeRelative } from '@/lib/storage';

const ChoiceInput = z.object({ code: z.string().min(1).max(40), label: z.string().min(1), value: z.number().min(0), requiredValue: z.number().min(0).default(0), isZero: z.boolean().default(false) });
const Patch = z.object({
  title: z.string().min(2).optional(),
  description: z.string().optional(),
  passCondition: z.string().optional(),
  evidenceGuide: z.string().optional(),
  explanation: z.string().optional(),
  fullScore: z.number().min(0).optional(),
  essentialScore: z.number().min(0).optional(),
  defaultResponsible: z.string().optional(),
  isActive: z.boolean().optional(),
  choices: z.array(ChoiceInput).optional(),
});
const COLS: Record<string, string> = {
  title: 'title', description: 'description', passCondition: 'pass_condition', evidenceGuide: 'evidence_guide', explanation: 'explanation',
  fullScore: 'full_score', essentialScore: 'essential_score', defaultResponsible: 'default_responsible', isActive: 'is_active',
};

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const c = await getCriterionById(Number((await ctx.params).id));
  if (!c) throw new Error('ไม่พบข้อเกณฑ์');
  return ok(c);
});

/** แก้ไขนิยามเกณฑ์ (ชื่อ รายละเอียด คะแนน ตัวเลือก) แล้วคำนวณคะแนนข้อนั้นใหม่ */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const b = Patch.parse(await req.json());
  await transaction(async (c) => {
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const [k, v] of Object.entries(b)) {
      if (v === undefined || k === 'choices') continue;
      sets.push(`${COLS[k]} = ?`);
      vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
    }
    if (b.essentialScore !== undefined) { sets.push('is_essential = ?'); vals.push(b.essentialScore > 0 ? 1 : 0); }
    if (sets.length) await c.query(`UPDATE criteria SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
    if (b.choices) {
      const keep = b.choices.map((x) => x.code);
      for (const [i, ch] of b.choices.entries()) {
        await c.query(
          `INSERT INTO criterion_choices (criterion_id, code, label, value, required_value, is_zero, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE label=VALUES(label), value=VALUES(value), required_value=VALUES(required_value), is_zero=VALUES(is_zero), sort_order=VALUES(sort_order)`,
          [id, ch.code, ch.label, ch.value, ch.requiredValue, ch.isZero ? 1 : 0, i + 1],
        );
      }
      if (keep.length) await c.query(`DELETE FROM criterion_choices WHERE criterion_id = ? AND code NOT IN (${keep.map(() => '?').join(',')})`, [id, ...keep]);
    }
  });
  const c = await getCriterionById(id);
  if (!c) throw new Error('ไม่พบข้อเกณฑ์');
  const r = computeScore(c, c.assessment.selectedChoices, c.assessment.score);
  await execute('UPDATE assessments SET score = ?, essential_earned = ? WHERE criterion_id = ?', [r.score, r.essentialEarned, id]);
  await logActivity(id, 'criterion', `แก้ไขนิยามเกณฑ์ ${c.code}`);
  return ok({ ...c, assessment: { ...c.assessment, score: r.score, essentialEarned: r.essentialEarned } });
});

/** ลบเกณฑ์ที่เพิ่มเอง (เกณฑ์มาตรฐาน สธ. ลบไม่ได้ — ใช้ปิดใช้งานแทน) */
export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const [row] = await query('SELECT id, code, is_custom FROM criteria WHERE id = ?', [id]);
  if (!row) throw new Error('ไม่พบข้อเกณฑ์');
  if (!row.is_custom) throw new Error('เกณฑ์มาตรฐานจาก สธ. ไม่สามารถลบได้ — ใช้ "ปิดใช้งาน" แทน');
  const files = await query('SELECT file_path FROM evidence_files WHERE criterion_id = ?', [id]);
  await execute('DELETE FROM criteria WHERE id = ?', [id]);
  for (const f of files) await removeRelative(f.file_path);
  await logActivity(null, 'criterion', `ลบเกณฑ์ ${row.code}`);
  return ok({ deleted: true });
});
