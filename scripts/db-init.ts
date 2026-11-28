/**
 * สร้างฐานข้อมูล + ตาราง และนำเข้าเกณฑ์ 5 ด้าน (189 ข้อ) จาก db/seed/criteria-2570.json
 *
 *   npm run db:init            → สร้าง DB/ตาราง (ถ้ายังไม่มี) + นำเข้าเกณฑ์ (upsert, ไม่ลบผลประเมินเดิม)
 *   npm run db:init -- --file path/to/criteria.json   → นำเข้าเกณฑ์จากไฟล์อื่น
 */
import { readFileSync } from 'node:fs';
import { getDbConfig, getPool } from '../lib/db';
import { installSchema, importBundle, readDefaultBundle } from '../lib/installer';
import { recomputeAllScores } from '../lib/repo';
import type { CriteriaBundle } from '../lib/types';

async function main() {
  const cfg = getDbConfig();
  const args = process.argv.slice(2);
  const seedOnly = args.includes('--seed-only');
  const fileIdx = args.indexOf('--file');
  console.log(`🔌 เชื่อมต่อ ${cfg.user}@${cfg.host}:${cfg.port} / ฐานข้อมูล ${cfg.database}`);
  if (!seedOnly) {
    await installSchema(cfg);
    console.log('✅ สร้างฐานข้อมูลและตารางเรียบร้อย');
  }
  const bundle: CriteriaBundle = fileIdx >= 0 ? JSON.parse(readFileSync(args[fileIdx + 1], 'utf8')) : readDefaultBundle();
  const r = await importBundle(bundle);
  await recomputeAllScores();
  console.log(`✅ นำเข้าเกณฑ์: ${r.pillars} ด้าน / ${r.groups} หมวด / เพิ่มใหม่ ${r.criteriaAdded} ข้อ / อัปเดต ${r.criteriaUpdated} ข้อ / ตัวเลือก ${r.choices}`);
  if (r.criteriaDeactivated) console.log(`ℹ️  ปิดใช้งานข้อที่ไม่อยู่ในเกณฑ์ใหม่ ${r.criteriaDeactivated} ข้อ`);
  await getPool().end();
  console.log('🎉 พร้อมใช้งาน → npm run dev แล้วเปิด http://localhost:3000');
}

main().catch(async (e) => {
  console.error('❌ ติดตั้งไม่สำเร็จ:', e?.message ?? e);
  process.exit(1);
});
