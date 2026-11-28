import { notFound } from 'next/navigation';
import { query } from '@/lib/db';
import { getCriterionByCode, getPillars } from '@/lib/repo';
import { CriterionEditor } from '@/components/criteria/CriterionEditor';

export const dynamic = 'force-dynamic';

export default async function CriterionPage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code);
  const c = await getCriterionByCode(code);
  if (!c) notFound();
  const pillars = await getPillars();
  const pillar = pillars.find((p) => p.id === c.pillarId)!;
  // รายการข้อในด้านเดียวกัน สำหรับนำทางก่อนหน้า/ถัดไป
  const siblings = await query<{ code: string; title: string; status: string }>(
    `SELECT c.code, c.title, COALESCE(a.status,'not_started') AS status FROM criteria c LEFT JOIN assessments a ON a.criterion_id = c.id
      WHERE c.is_active = 1 ORDER BY (SELECT sort_order FROM pillars p WHERE p.id = c.pillar_id), c.sort_order, c.id`,
  );
  const idx = siblings.findIndex((s) => s.code === code);
  return (
    <CriterionEditor
      key={c.id + (c.assessment.updatedAt ?? '')}
      criterion={c}
      pillar={{ code: pillar.code, name: pillar.name }}
      prev={idx > 0 ? siblings[idx - 1].code : null}
      next={idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1].code : null}
      groupItems={siblings.filter((s) => s.code.startsWith(c.groupCode + '.') && s.code.split('.').length === c.code.split('.').length)}
    />
  );
}
