import { z } from 'zod';
import { execute, query } from '@/lib/db';
import { ensureCtam, getCtamItems } from '@/lib/ctam';
import { logActivity } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { STATUS_LABEL } from '@/lib/types';

const Body = z.object({
  status: z.enum(['not_started', 'in_progress', 'pending_review', 'passed', 'failed']),
  content: z.string().max(200_000).default(''),
  responsible: z.string().max(255).default(''),
  updatedBy: z.string().max(255).default(''),
  title: z.string().min(1, 'กรุณาระบุชื่อประเด็น').max(2000).optional(),
  titleEn: z.string().max(255).optional(),
  guide: z.string().max(20_000).optional(),
});

/** บันทึกผลประเมิน CTAM+ รายประเด็น */
export const PUT = handle(async (req: Request, ctx: { params: Promise<{ code: string }> }) => {
  await ensureCtam();
  const code = decodeURIComponent((await ctx.params).code);
  const b = Body.parse(await req.json());
  const [row] = await query('SELECT id FROM ctam_items WHERE code = ?', [code]);
  if (!row) throw new Error('ไม่พบประเด็น CTAM+');
  await execute(
    `UPDATE ctam_items SET status=?, content=?, responsible=?, updated_by=?, updated_at=NOW(),
       title=COALESCE(?, title), title_en=COALESCE(?, title_en), guide=COALESCE(?, guide) WHERE id=?`,
    [b.status, b.content, b.responsible, b.updatedBy, b.title ?? null, b.titleEn ?? null, b.guide ?? null, row.id],
  );
  await logActivity(null, 'ctam', `CTAM+ ${code}: ${STATUS_LABEL[b.status]}`, b.updatedBy);
  const item = (await getCtamItems()).find((i) => i.code === code);
  return ok(item);
});
