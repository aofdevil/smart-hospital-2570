/**
 * ดึงเกณฑ์ล่าสุดจาก Google Sheet แล้วบันทึกเป็นไฟล์ seed (db/seed/criteria-2570.json)
 * ใช้งาน: npm run criteria:pull [-- <sheetUrlOrId>]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { convertSheetsToBundle, fetchSheetSources, DEFAULT_SHEET_ID } from '../lib/criteria/sheetImport';

async function main() {
  const sheet = process.argv[2] || DEFAULT_SHEET_ID;
  console.log('⏬ ดาวน์โหลดเกณฑ์จาก Google Sheet:', sheet);
  const src = await fetchSheetSources(sheet);
  const bundle = convertSheetsToBundle(src);
  const out = path.join(process.cwd(), 'db/seed/criteria-2570.json');
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(bundle, null, 2));
  const total = bundle.criteria.reduce((s, c) => s + c.fullScore, 0);
  const ess = bundle.criteria.reduce((s, c) => s + c.essentialScore, 0);
  const choices = bundle.criteria.reduce((s, c) => s + c.choices.length, 0);
  console.log(`✅ ${bundle.pillars.length} ด้าน / ${bundle.groups.length} หมวด / ${bundle.criteria.length} ข้อ / ${choices} ตัวเลือก`);
  console.log(`   คะแนนเต็ม ${total} | คะแนนจำเป็น ${ess} → ${out}`);
  for (const p of bundle.pillars) {
    const cs = bundle.criteria.filter((c) => c.pillarCode === p.code);
    console.log(`   ด้าน ${p.code} ${p.name}: ${cs.length} ข้อ ${cs.reduce((s, c) => s + c.fullScore, 0)}/${p.fullScore} จำเป็น ${cs.reduce((s, c) => s + c.essentialScore, 0)}/${p.essentialScore}`);
  }
}
main().catch((e) => { console.error('❌', e.message); process.exit(1); });
