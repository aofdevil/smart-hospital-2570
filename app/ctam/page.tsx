import Link from 'next/link';
import { ShieldCheck, BookOpen, ImageIcon, FileText, ChevronRight, CheckCircle2, XCircle } from 'lucide-react';
import { getCtamItems } from '@/lib/ctam';
import { CTAM_CATEGORIES, ctamCategory, summarizeCtam } from '@/lib/ctam-schema';
import { StatusBadge, Progress, STATUS_HEX } from '@/components/ui/badges';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/types';
import { thaiDateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';

/** CTAM+ — ภาพรวม 17 ข้อ (เรียงตามเลขข้อทางการ) */
export default async function CtamPage() {
  const items = await getCtamItems();
  const s = summarizeCtam(items);
  const pct = s.totalItems ? Math.round((s.passedItems / s.totalItems) * 100) : 0;
  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><ShieldCheck /> แบบประเมิน CTAM+ ความมั่นคงปลอดภัยไซเบอร์</h1>
            <p className="mt-1 text-sm text-slate-500">
              {s.totalItems} ข้อ ตามเกณฑ์ปี 2569 • บันทึกผล ข้อความ และรูปภาพหลักฐานรายข้อ แล้วสร้างเอกสาร PDF พร้อมหน้าปกที่ระบุครบทุกข้อ
            </p>
          </div>
          <Link href="/ctam/document" className="btn-primary"><BookOpen size={17} /> สร้างเอกสาร CTAM+ (PDF)</Link>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-[1.2fr_2fr]">
          <div className={`rounded-2xl border p-4 ${s.passed ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
            <div className="flex items-center gap-2 text-sm text-slate-600">{s.passed ? <CheckCircle2 className="text-emerald-600" size={18} /> : <XCircle className="text-red-500" size={18} />} ผลการประเมิน CTAM+</div>
            <div className={`mt-1 text-3xl font-semibold ${s.passed ? 'text-emerald-700' : 'text-red-600'}`}>{s.passed ? 'ผ่าน' : 'ยังไม่ผ่าน'} <span className="text-xl">({s.passedItems}/{s.totalItems})</span></div>
            <Progress value={pct} className="mt-3" color={s.passed ? '#10b981' : undefined} />
            <div className="mt-2 text-xs text-slate-500">ต้องผ่านครบทุกข้อ จึงนับว่าผ่าน CTAM+ (ใช้ประกอบเงื่อนไขระดับเพชร)</div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
            {STATUS_ORDER.map((k) => (
              <div key={k} className="rounded-2xl border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_HEX[k] }} /> {STATUS_LABEL[k]}</div>
                <div className="mt-1 text-2xl font-semibold text-slate-800">{s.status[k]}</div>
              </div>
            ))}
            <div className="rounded-2xl border border-slate-200 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500"><ImageIcon size={13} /> รูปหลักฐาน</div>
              <div className="mt-1 text-2xl font-semibold text-slate-800">{s.evidenceCount}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3">
          <div className="flex-1 font-semibold text-slate-800">คำอธิบายหัวข้อประเมิน ({items.length} ข้อ CTAM+)</div>
          {CTAM_CATEGORIES.map((cat) => {
            const list = items.filter((i) => i.category === cat.key);
            return list.length ? (
              <span key={cat.key} className="badge border-slate-200 bg-white text-slate-600">
                <span className="h-2 w-2 rounded-full" style={{ background: cat.color }} /> {cat.short} {list.filter((i) => i.status === 'passed').length}/{list.length}
              </span>
            ) : null;
          })}
        </div>
        <div className="divide-y divide-slate-100">
          {items.map((it) => {
            const cat = ctamCategory(it.category);
            return (
              <Link key={it.code} href={`/ctam/${it.code}`} className="flex flex-wrap items-center gap-3 px-5 py-3 transition hover:bg-primary-50/50">
                <span className="w-14 text-sm font-semibold text-primary-700">ข้อ {it.no}</span>
                <div className="min-w-[220px] flex-1">
                  <div className="font-medium text-slate-800">{it.title}</div>
                  <div className="text-xs text-slate-500">{it.titleEn}{it.responsible && <> • ผู้รับผิดชอบ: {it.responsible}</>}{it.updatedAt && <> • ปรับปรุง {thaiDateTime(it.updatedAt)}</>}</div>
                </div>
                <span className="hidden text-xs md:inline" style={{ color: cat.color }}>{cat.short}</span>
                <span className={`flex items-center gap-1 text-xs ${it.content.trim() ? 'text-primary-700' : 'text-slate-300'}`}><FileText size={14} /> {it.content.trim() ? 'มีข้อความ' : 'ไม่มีข้อความ'}</span>
                <span className={`flex items-center gap-1 text-xs ${it.evidence.length ? 'text-primary-700' : 'text-slate-300'}`}><ImageIcon size={14} /> {it.evidence.length} รูป</span>
                <StatusBadge status={it.status} />
                <ChevronRight size={18} className="text-slate-400" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
