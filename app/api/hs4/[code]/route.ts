import { z } from 'zod';
import { execute, query } from '@/lib/db';
import { ensureHs4, getHs4Items } from '@/lib/hs4';
import { logActivity } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { STATUS_LABEL } from '@/lib/types';
import { fmtScore } from '@/lib/hs4-schema';

const Body = z.object({
  score: z.union([z.literal(0), z.literal(0.5), z.literal(1), z.null()]),
  status: z.enum(['not_started', 'in_progress', 'pending_review', 'passed', 'failed']),
  content: z.string().max(200_000).default(''),
  suggestion: z.string().max(200_000).default(''),
  responsible: z.string().max(255).default(''),
  updatedBy: z.string().max(255).default(''),
});

/** บันทึกผลประเมิน HS4 ด้านที่ 9 รายข้อ */
export const PUT = handle(async (req: Request, ctx: { params: Promise<{ code: string }> }) => {
  await ensureHs4();
  const code = decodeURIComponent((await ctx.params).code);
  const b = Body.parse(await req.json());
  const [row] = await query('SELECT id FROM hs4_items WHERE code = ?', [code]);
  if (!row) throw new Error('ไม่พบข้อ HS4');
  await execute(
    'UPDATE hs4_items SET score=?, status=?, content=?, suggestion=?, responsible=?, updated_by=?, updated_at=NOW() WHERE id=?',
    [b.score, b.status, b.content, b.suggestion, b.responsible, b.updatedBy, row.id],
  );
  await logActivity(null, 'hs4', `HS4 ${code}: ${b.score === null ? 'ยังไม่ประเมิน' : `${fmtScore(b.score)} คะแนน`} (${STATUS_LABEL[b.status]})`, b.updatedBy);
  const item = (await getHs4Items()).find((i) => i.code === code);
  return ok(item);
});
