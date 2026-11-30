import { z } from 'zod';
import { execute, query } from '@/lib/db';
import { mapCtamEvidence } from '@/lib/ctam';
import { logActivity } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { removeRelative } from '@/lib/storage';

const Patch = z.object({
  title: z.string().max(255).optional(),
  caption: z.string().max(5000).optional(),
  showInDocument: z.boolean().optional(),
  landscape: z.boolean().optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const b = Patch.parse(await req.json());
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (b.title !== undefined) { sets.push('title = ?'); vals.push(b.title); }
  if (b.caption !== undefined) { sets.push('caption = ?'); vals.push(b.caption); }
  if (b.showInDocument !== undefined) { sets.push('show_in_document = ?'); vals.push(b.showInDocument ? 1 : 0); }
  if (b.landscape !== undefined) { sets.push('landscape = ?'); vals.push(b.landscape ? 1 : 0); }
  if (sets.length) await execute(`UPDATE ctam_evidence SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
  const [row] = await query('SELECT * FROM ctam_evidence WHERE id = ?', [id]);
  if (!row) throw new Error('ไม่พบไฟล์หลักฐาน');
  return ok(mapCtamEvidence(row));
});

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const [row] = await query('SELECT e.*, i.code FROM ctam_evidence e JOIN ctam_items i ON i.id = e.item_id WHERE e.id = ?', [id]);
  if (!row) throw new Error('ไม่พบไฟล์หลักฐาน');
  await execute('DELETE FROM ctam_evidence WHERE id = ?', [id]);
  await removeRelative(row.file_path);
  await logActivity(null, 'ctam_delete', `CTAM+ ${row.code}: ลบหลักฐาน ${row.original_name}`);
  return ok({ deleted: true });
});
