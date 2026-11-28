import Link from 'next/link';
import { ShieldAlert, Paperclip } from 'lucide-react';
import { getReportData } from '@/lib/repo';
import { StatusBadge } from '@/components/ui/badges';
import { cn, num } from '@/lib/format';

export const dynamic = 'force-dynamic';

/** War Room — ติดตามข้อจำเป็น (Essential All-or-Nothing Gate) */
export default async function EssentialsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view ?? 'pending';
  const { summary, criteria, pillars } = await getReportData();
  const essentials = criteria.filter((c) => c.essentialScore > 0);
  const met = (c: (typeof criteria)[number]) => c.assessment.essentialEarned >= c.essentialScore;
  const list = essentials.filter((c) => (view === 'pending' ? !met(c) : view === 'passed' ? met(c) : true));
  const pillarName = new Map(pillars.map((p) => [p.id, p]));

  return (
    <div className="space-y-5">
      <section className="card card-pad flex flex-wrap items-center gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900">
            <ShieldAlert className="shrink-0 text-accent-600" /> War Room ควบคุมเกณฑ์จำเป็น {summary.essentialCount} ข้อ
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Essential All-or-Nothing Gate — ระดับทอง/เพชรต้องผ่านคะแนนจำเป็นครบ {num(summary.essentialScore)} / {num(summary.essentialScore)} คะแนน (ตกเพียง 1 ข้อ = ไม่สามารถรับรองระดับทองหรือเพชรได้)
          </p>
        </div>
        <div className="flex divide-x divide-accent-200 rounded-2xl border border-accent-200 bg-accent-50 text-center">
          <div className="px-5 py-3"><div className="text-xs text-slate-500">ผ่านแล้ว / ทั้งหมด</div><div className="text-2xl font-semibold text-accent-700">{summary.essentialPassed} / {summary.essentialCount} ข้อ</div></div>
          <div className="px-5 py-3"><div className="text-xs text-slate-500">คะแนนจำเป็น</div><div className="text-2xl font-semibold text-accent-700">{num(summary.essentialEarned)} / {num(summary.essentialScore)}</div></div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summary.pillars.filter((p) => p.essentialScore > 0).map((p) => {
          const pct = Math.round((p.essentialEarned / p.essentialScore) * 100);
          return (
            <div key={p.pillar.code} className="card p-4">
              <div className="flex justify-between gap-2 text-sm font-medium text-slate-700"><span className="truncate">ด้านที่ {p.pillar.code}: {p.pillar.name}</span><b>{pct}%</b></div>
              <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-accent-500" style={{ width: `${pct}%` }} /></div>
              <div className="mt-2 flex justify-between text-xs text-slate-500"><span>ผ่าน {p.essentialPassed}/{p.essentialCount} ข้อ</span><span>{num(p.essentialEarned)}/{num(p.essentialScore)} คะแนน</span></div>
            </div>
          );
        })}
      </section>

      <section className="flex flex-wrap gap-2">
        <Link href="/essentials?view=pending" className={view === 'pending' ? 'btn-accent' : 'btn-outline'}>รอปิดด่วน ({summary.essentialCount - summary.essentialPassed} ข้อ)</Link>
        <Link href="/essentials?view=passed" className={view === 'passed' ? 'btn-primary' : 'btn-outline'}>ผ่านเกณฑ์จำเป็นแล้ว ({summary.essentialPassed} ข้อ)</Link>
        <Link href="/essentials?view=all" className={view === 'all' ? 'btn-primary' : 'btn-outline'}>ทั้งหมด ({summary.essentialCount} ข้อ)</Link>
      </section>

      <section className="card overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[980px]">
            <thead className="table-head">
              <tr>
                <th className="w-24">รหัสข้อ</th><th className="w-28">ด้าน</th><th>ประเด็นข้อจำเป็น</th>
                <th className="w-40 !text-center">คะแนนจริง / จำเป็น</th><th className="w-24 !text-center">หลักฐาน</th><th className="w-32 !text-center">สถานะ</th><th className="w-44" />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="table-row hover:bg-accent-50/40">
                  <td className="font-semibold text-primary-800">{c.code}</td>
                  <td className="text-slate-600">ด้านที่ {pillarName.get(c.pillarId)?.code}</td>
                  <td>
                    <div className="font-medium text-slate-800">{c.title}</div>
                    <div className="text-xs text-slate-500">ผู้รับผิดชอบ: {c.assessment.responsible || '—'}</div>
                  </td>
                  <td className="text-center">
                    <span className={cn('font-semibold', met(c) ? 'text-emerald-600' : 'text-red-600')}>{num(c.assessment.score)}</span> / {num(c.essentialScore)}
                    <span className="text-slate-400"> (เต็ม {num(c.fullScore)})</span>
                  </td>
                  <td className="text-center"><span className="inline-flex items-center gap-1 text-sm text-slate-600"><Paperclip size={14} />{c.evidence.length} ไฟล์</span></td>
                  <td className="text-center"><StatusBadge status={c.assessment.status} /></td>
                  <td className="text-right">
                    <Link href={`/criteria/${encodeURIComponent(c.code)}`} className={met(c) ? 'btn-outline btn-sm' : 'btn-primary btn-sm'}>
                      {met(c) ? 'ดู / แก้ไข' : 'ประเมิน & แนบหลักฐาน'}
                    </Link>
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-slate-500">ไม่มีรายการในมุมมองนี้</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
