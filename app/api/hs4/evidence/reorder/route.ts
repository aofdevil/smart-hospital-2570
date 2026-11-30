import { z } from 'zod';
import { transaction } from '@/lib/db';
import { handle, ok } from '@/lib/http';

/** เรียงลำดับรูปหลักฐาน HS4 ด้านที่ 9 — body: { itemId, ids } */
export const POST = handle(async (req: Request) => {
  const b = z.object({ itemId: z.number(), ids: z.array(z.number()) }).parse(await req.json());
  await transaction(async (c) => {
    for (const [i, id] of b.ids.entries()) await c.query('UPDATE hs4_evidence SET sort_order = ? WHERE id = ? AND item_id = ?', [i + 1, id, b.itemId]);
  });
  return ok({ ok: true });
});
