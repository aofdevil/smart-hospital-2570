'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Save, FileText, ShieldCheck, Pencil, CheckCircle2, Lightbulb } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, confirm, toast } from '@/lib/client/swal';
import { StatusBadge } from '@/components/ui/badges';
import { EvidenceManager } from '@/components/criteria/EvidenceManager';
import { cn, thaiDateTime } from '@/lib/format';
import { ctamCategory, type CtamItem } from '@/lib/ctam-schema';
import { STATUS_LABEL, STATUS_ORDER, type AssessmentStatus } from '@/lib/types';

/** แก้ไขผล CTAM+ รายประเด็น: สถานะ, ข้อความ (รายละเอียด/ผลการดำเนินงาน), ผู้รับผิดชอบ, รูปภาพหลักฐาน */
export function CtamEditor({
  item: it, total, prev, next, nav,
}: {
  item: CtamItem;
  total: number;
  prev: string | null;
  next: string | null;
  nav: Array<{ code: string; no: number; title: string; status: AssessmentStatus }>;
}) {
  const router = useRouter();
  const cat = ctamCategory(it.category);
  const [form, setForm] = useState({
    status: it.status, content: it.content, responsible: it.responsible, updatedBy: it.updatedBy,
    title: it.title, titleEn: it.titleEn, guide: it.guide,
  });
  const [editDef, setEditDef] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const setF = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => { setForm((f) => ({ ...f, [k]: v })); setDirty(true); };

  const save = async (goNext = false) => {
    if (!form.title.trim()) return alertError('กรุณาระบุชื่อหัวข้อ');
    setSaving(true);
    try {
      await api(`/api/ctam/${encodeURIComponent(it.code)}`, { method: 'PUT', json: form });
      setDirty(false);
      toast(`บันทึกข้อ ${it.no} แล้ว (${STATUS_LABEL[form.status]})`);
      if (goNext && next) router.push(`/ctam/${next}`);
      else router.refresh();
    } catch (e) {
      alertError(e, 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const go = async (code: string | null) => {
    if (!code) return;
    if (dirty && !(await confirm({ title: 'ยังไม่ได้บันทึก', text: 'ต้องการออกจากหน้านี้โดยไม่บันทึกหรือไม่?', confirmText: 'ออกโดยไม่บันทึก', danger: true }))) return;
    router.push(`/ctam/${code}`);
  };

  return (
    <div className="space-y-5 pb-24">
      <section className="card overflow-hidden">
        <div className="bg-primary-800 px-5 py-4 text-white md:px-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-white px-2.5 py-0.5 font-semibold text-primary-800">CTAM+ ข้อ {it.no}/{total}</span>
            <span className="rounded-md px-2 py-0.5 text-xs font-medium" style={{ background: cat.color }}>หมวด {cat.no}: {cat.name}</span>
            <div className="ml-auto flex gap-1">
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={16} /></button>
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!next} onClick={() => go(next)}><ChevronRight size={16} /></button>
            </div>
          </div>
          <h1 className="mt-2 text-xl font-semibold leading-snug md:text-2xl">{form.title}</h1>
          <div className="mt-1 text-sm text-white/70">{form.titleEn}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 md:px-6">
          <Link href="/ctam" className="btn-ghost btn-sm"><ArrowLeft size={15} /> กลับภาพรวม CTAM+</Link>
          <Link href={`/ctam/document?code=${it.code}`} className="btn-outline btn-sm"><FileText size={15} /> ดูเอกสาร/ส่งออก PDF ข้อนี้</Link>
          <button className="btn-ghost btn-sm" onClick={() => setEditDef((v) => !v)}><Pencil size={14} /> แก้ไขชื่อหัวข้อ/แนวทาง</button>
          <div className="ml-auto text-sm text-slate-500">อัปเดตล่าสุด: {it.updatedAt ? `${thaiDateTime(it.updatedAt)}${it.updatedBy ? ` โดย ${it.updatedBy}` : ''}` : '—'}</div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {editDef && (
            <section className="card card-pad grid gap-4 md:grid-cols-2">
              <div><label className="label">ชื่อหัวข้อ (ภาษาไทย)</label><input className="input" value={form.title} onChange={(e) => setF('title', e.target.value)} /></div>
              <div><label className="label">ชื่อภาษาอังกฤษ / คำย่อ</label><input className="input" value={form.titleEn} onChange={(e) => setF('titleEn', e.target.value)} /></div>
              <div className="md:col-span-2"><label className="label">แนวทางหลักฐาน</label><textarea className="input min-h-[80px]" value={form.guide} onChange={(e) => setF('guide', e.target.value)} /></div>
            </section>
          )}

          <section className="card card-pad">
            <div className="flex items-center gap-2 section-title"><ShieldCheck size={18} /> 1. ผลการประเมิน</div>
            {form.guide && (
              <div className="mt-4 flex gap-2 rounded-xl border border-accent-200 bg-accent-50/60 p-4 text-sm text-slate-700">
                <Lightbulb size={17} className="mt-0.5 shrink-0 text-accent-600" />
                <div><b>แนวทางหลักฐาน:</b> {form.guide}</div>
              </div>
            )}
            <div className="mt-4">
              <label className="label">สถานะ</label>
              <div className="flex flex-wrap gap-2">
                {STATUS_ORDER.map((s) => (
                  <button key={s} onClick={() => setF('status', s)}
                    className={cn('rounded-xl border px-4 py-2 text-sm transition', form.status === s ? 'border-primary-600 bg-primary-700 text-white shadow' : 'border-slate-200 hover:border-primary-300')}>
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div><label className="label">ผู้รับผิดชอบ / ทีมงาน</label><input className="input" value={form.responsible} onChange={(e) => setF('responsible', e.target.value)} placeholder="เช่น งานเทคโนโลยีสารสนเทศ" /></div>
              <div><label className="label">ผู้บันทึก</label><input className="input" value={form.updatedBy} onChange={(e) => setF('updatedBy', e.target.value)} placeholder="ชื่อผู้บันทึกข้อมูล" /></div>
            </div>
          </section>

          <section className="card card-pad">
            <div className="flex items-center gap-2 section-title"><FileText size={18} /> 2. ข้อความในเอกสาร (รายละเอียด / ผลการดำเนินงาน)</div>
            <p className="mt-1 text-xs text-slate-500">พิมพ์ได้หลายย่อหน้า กด Enter เพื่อขึ้นบรรทัดใหม่ ข้อความจะแสดงในเอกสาร PDF ตามรูปแบบนี้</p>
            <textarea className="input mt-3 min-h-[260px] leading-relaxed" value={form.content} onChange={(e) => setF('content', e.target.value)}
              placeholder={`เช่น\n1. โรงพยาบาลมีการ${form.title} ...\n2. รายละเอียดระบบ/อุปกรณ์ที่ใช้ ...\n3. ผลการดำเนินงาน / วันที่ทดสอบ / เลขที่คำสั่ง ...`} />
          </section>

          <EvidenceManager criterionId={it.id} criterionCode={String(it.no)} initial={it.evidence} endpoint="/api/ctam/evidence" ownerField="itemId" simple orientation
            heading="3. แนบรูปภาพหลักฐาน (อัปโหลดได้หลายรูปพร้อมกัน)" />
          <p className="-mt-3 px-1 text-xs text-slate-500">ปุ่ม <b>แนวตั้ง/แนวนอน</b> ที่รูป: รูปที่ตั้งเป็นแนวนอนจะขึ้นหน้า A4 แนวนอนในเอกสาร (ใช้กับภาพหน้าจอ ตาราง แผนผังที่กว้าง) — ลำดับหน้าเป็นไปตามลำดับรูป</p>
        </div>

        <aside className="space-y-5">
          <div className="card card-pad sticky top-24 space-y-4">
            <div className="text-sm font-medium text-slate-600">สรุปข้อ {it.no}</div>
            <div className="flex flex-wrap gap-2"><StatusBadge status={form.status} /><span className="badge border-slate-200 bg-slate-50 text-slate-600">{it.evidence.length} รูป</span></div>
            <button className="btn-primary w-full" disabled={saving} onClick={() => save(false)}><Save size={17} /> บันทึก</button>
            {next && <button className="btn-outline w-full" disabled={saving} onClick={() => save(true)}>บันทึก & ไปข้อถัดไป <ChevronRight size={16} /></button>}
            {dirty && <div className="text-center text-xs text-amber-600">● มีการแก้ไขที่ยังไม่บันทึก</div>}
          </div>
          <div className="card card-pad">
            <div className="text-sm font-medium text-slate-600">ข้อทั้งหมด</div>
            <ul className="mt-2 space-y-0.5">
              {nav.map((g) => (
                <li key={g.code}>
                  <button onClick={() => go(g.code)} className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-primary-50', g.code === it.code && 'bg-primary-50 font-semibold text-primary-800')}>
                    {g.status === 'passed' ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600" /> : <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300" />}
                    <span className="w-6 shrink-0 text-right">{g.no}.</span>
                    <span className="truncate text-slate-600">{g.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur xl:hidden">
        <div className="flex items-center gap-3">
          <div className="text-sm">ข้อ {it.no} • {STATUS_LABEL[form.status]}</div>
          <button className="btn-primary ml-auto" disabled={saving} onClick={() => save(false)}><Save size={16} /> บันทึก</button>
        </div>
      </div>
    </div>
  );
}
