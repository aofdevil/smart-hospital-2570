import { z } from 'zod';
import { ensureColumn, execute, LANDSCAPE_COLUMN, query } from '@/lib/db';
import { logActivity, mapEvidence } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { removeRelative } from '@/lib/storage';

const Patch = z.object({
  title: z.string().max(255).optional(),
  caption: z.string().max(5000).optional(),
  showInDocument: z.boolean().optional(),
  showInSlide: z.boolean().optional(),
  isHighlight: z.boolean().optional(),
  landscape: z.boolean().optional(),
});

const COLS: Record<string, string> = { title: 'title', caption: 'caption', showInDocument: 'show_in_document', showInSlide: 'show_in_slide', isHighlight: 'is_highlight', landscape: 'landscape' };

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const b = Patch.parse(await req.json());
  if (b.landscape !== undefined) await ensureColumn('evidence_files', 'landscape', LANDSCAPE_COLUMN);
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const [k, v] of Object.entries(b)) {
    if (v === undefined) continue;
    sets.push(`${COLS[k]} = ?`);
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
  }
  if (sets.length) await execute(`UPDATE evidence_files SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
  const [row] = await query('SELECT * FROM evidence_files WHERE id = ?', [id]);
  if (!row) throw new Error('ไม่พบไฟล์หลักฐาน');
  return ok(mapEvidence(row));
});

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = Number((await ctx.params).id);
  const [row] = await query('SELECT * FROM evidence_files WHERE id = ?', [id]);
  if (!row) throw new Error('ไม่พบไฟล์หลักฐาน');
  await execute('DELETE FROM evidence_files WHERE id = ?', [id]);
  await removeRelative(row.file_path);
  await logActivity(row.criterion_id, 'delete_evidence', `ลบหลักฐาน ${row.original_name}`);
  return ok({ deleted: true });
});
