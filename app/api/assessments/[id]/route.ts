import { z } from 'zod';
import { execute } from '@/lib/db';
import { getCriterionById, logActivity } from '@/lib/repo';
import { computeScore } from '@/lib/scoring';
import { handle, ok } from '@/lib/http';
import { STATUS_LABEL } from '@/lib/types';

const Body = z.object({
  selectedChoices: z.array(z.string()).default([]),
  manualScore: z.number().optional(),
  status: z.enum(['not_started', 'in_progress', 'pending_review', 'passed', 'failed']),
  resultNote: z.string().max(60000).default(''),
  suggestion: z.string().max(60000).default(''),
  responsible: z.string().max(255).default(''),
  priority: z.string().max(4).default(''),
  targetQuarter: z.string().max(4).default(''),
  updatedBy: z.string().max(255).default(''),
});

/** บันทึกผลการประเมินรายข้อ — คำนวณคะแนนฝั่ง server เสมอ */
export const PUT = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const b = Body.parse(await req.json());
  const c = await getCriterionById(id);
  if (!c) throw new Error('ไม่พบข้อเกณฑ์');
  const valid = new Set(c.choices.map((x) => x.code));
  const selected = b.selectedChoices.filter((x) => valid.has(x));
  const r = computeScore(c, selected, b.manualScore);
  await execute(
    `INSERT INTO assessments (criterion_id, status, selected_choices, score, essential_earned, result_note, suggestion, responsible, priority, target_quarter, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE status=VALUES(status), selected_choices=VALUES(selected_choices), score=VALUES(score), essential_earned=VALUES(essential_earned),
       result_note=VALUES(result_note), suggestion=VALUES(suggestion), responsible=VALUES(responsible), priority=VALUES(priority),
       target_quarter=VALUES(target_quarter), updated_by=VALUES(updated_by), updated_at=NOW()`,
    [id, b.status, JSON.stringify(selected), r.score, r.essentialEarned, b.resultNote, b.suggestion, b.responsible, b.priority, b.targetQuarter, b.updatedBy],
  );
  await logActivity(id, 'assess', `${STATUS_LABEL[b.status]} • ${r.score}/${c.fullScore} คะแนน`, b.updatedBy);
  return ok({ ...r, status: b.status });
});
