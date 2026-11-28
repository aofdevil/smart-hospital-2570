import { z } from 'zod';
import { transaction } from '@/lib/db';
import { handle, ok } from '@/lib/http';

/** เรียงลำดับรูปหลักฐานใหม่ — body: { criterionId, ids: number[] } */
export const POST = handle(async (req: Request) => {
  const b = z.object({ criterionId: z.number(), ids: z.array(z.number()) }).parse(await req.json());
  await transaction(async (c) => {
    for (const [i, id] of b.ids.entries()) {
      await c.query('UPDATE evidence_files SET sort_order = ? WHERE id = ? AND criterion_id = ?', [i + 1, id, b.criterionId]);
    }
  });
  return ok({ ok: true });
});
