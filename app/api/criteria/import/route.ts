import { z } from 'zod';
import { convertSheetsToBundle, fetchSheetSources, DEFAULT_SHEET_GIDS } from '@/lib/criteria/sheetImport';
import { importBundle, readDefaultBundle, validateBundle } from '@/lib/installer';
import { recomputeAllScores, logActivity } from '@/lib/repo';
import { getSettings, saveSetting } from '@/lib/settings';
import { handle, ok } from '@/lib/http';
import type { CriteriaBundle } from '@/lib/types';

const Body = z.discriminatedUnion('source', [
  z.object({ source: z.literal('sheet'), url: z.string().min(10), gids: z.object({ pillars: z.record(z.string(), z.string()), items: z.string() }).optional(), dryRun: z.boolean().optional() }),
  z.object({ source: z.literal('json'), bundle: z.unknown(), dryRun: z.boolean().optional() }),
  z.object({ source: z.literal('default'), dryRun: z.boolean().optional() }),
]);

/** นำเข้า/อัปเดตเกณฑ์ (Google Sheet / ไฟล์ JSON / ชุดเริ่มต้น) — ผลประเมินและหลักฐานเดิมไม่หาย */
export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  let bundle: CriteriaBundle;
  if (b.source === 'sheet') {
    const src = await fetchSheetSources(b.url, b.gids ?? DEFAULT_SHEET_GIDS);
    bundle = convertSheetsToBundle(src);
  } else if (b.source === 'json') {
    validateBundle(b.bundle);
    bundle = b.bundle;
  } else {
    bundle = readDefaultBundle();
  }
  const preview = {
    pillars: bundle.pillars.length,
    criteria: bundle.criteria.length,
    choices: bundle.criteria.reduce((s, c) => s + c.choices.length, 0),
    fullScore: bundle.criteria.reduce((s, c) => s + c.fullScore, 0),
    essentialScore: bundle.criteria.reduce((s, c) => s + c.essentialScore, 0),
  };
  if (b.dryRun) return ok({ preview });
  const r = await importBundle(bundle);
  await recomputeAllScores();
  const s = await getSettings();
  await saveSetting('criteriaSource', {
    ...s.criteriaSource,
    sheetUrl: b.source === 'sheet' ? b.url : s.criteriaSource.sheetUrl,
    gids: b.source === 'sheet' && b.gids ? b.gids : s.criteriaSource.gids,
    lastImportedAt: new Date().toISOString(),
  });
  await logActivity(null, 'import', `นำเข้าเกณฑ์ (${b.source}) เพิ่ม ${r.criteriaAdded} อัปเดต ${r.criteriaUpdated} ปิดใช้งาน ${r.criteriaDeactivated}`);
  return ok({ preview, result: r });
});
