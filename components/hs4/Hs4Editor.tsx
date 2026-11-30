'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Save, FileText, ShieldHalf, CheckCircle2, Lightbulb, Target, Scale, Wand2 } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, confirm, toast } from '@/lib/client/swal';
import { StatusBadge } from '@/components/ui/badges';
import { EvidenceManager } from '@/components/criteria/EvidenceManager';
import { cn, thaiDateTime } from '@/lib/format';
import { HS4_SCORES, fmtScore, hs4Category, statusFromScore, type Hs4Item } from '@/lib/hs4-schema';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/types';

const SCORE_STYLE: Record<string, string> = {
  '0': 'border-red-500 bg-red-50 ring-red-200',
  '0.5': 'border-amber-500 bg-amber-50 ring-amber-200',
  '1': 'border-emerald-600 bg-emerald-50 ring-emerald-200',
};

/** บันทึกผล HS4 ด้านที่ 9 รายข้อ: เลือกระดับคะแนน (0 / 0.5 / 1), สถานะ, ผลการดำเนินงาน, ข้อเสนอแนะ, ผู้รับผิดชอบ, รูปหลักฐาน */
export function Hs4Editor({
  item: it, total, prev, next, nav,
}: {
  item: Hs4Item;
  total: number;
  prev: string | null;
  next: string | null;
  nav: Array<{ code: string; category: string; title: string; score: number | null }>;
}) {
  const router = useRouter();
  const cat = hs4Category(it.category);
  const [form, setForm] = useState({
    score: it.score, status: it.status, content: it.content, suggestion: it.suggestion, responsible: it.responsible, updatedBy: it.updatedBy,
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const setF = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => { setForm((f) => ({ ...f, [k]: v })); setDirty(true); };
  const suggested = statusFromScore(form.score);
  const pickScore = (v: number | null) => { setForm((f) => ({ ...f, score: v, status: statusFromScore(v) })); setDirty(true); };

  const save = async (goNext = false) => {
    setSaving(true);
    try {
      await api(`/api/hs4/${encodeURIComponent(it.code)}`, { method: 'PUT', json: form });
      setDirty(false);
      toast(`บันทึก ${it.code} แล้ว (${form.score === null ? 'ยังไม่ประเมิน' : `${fmtScore(form.score)} คะแนน`})`);
      if (goNext && next) router.push(`/hs4/${next}`);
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
    router.push(`/hs4/${code}`);
  };

  const objective = it.objective || cat.objective;

  return (
    <div className="space-y-5 pb-24">
      <section className="card overflow-hidden">
        <div className="bg-primary-800 px-5 py-4 text-white md:px-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-white px-2.5 py-0.5 font-semibold text-primary-800">HS4 ด้านที่ 9 • {it.code} ({it.no}/{total})</span>
            <span className="rounded-md px-2 py-0.5 text-xs font-medium" style={{ background: cat.color }}>หมวด {cat.no}: {cat.short}</span>
            <div className="ml-auto flex gap-1">
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={16} /></button>
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!next} onClick={() => go(next)}><ChevronRight size={16} /></button>
            </div>
          </div>
          <h1 className="mt-2 text-lg font-semibold leading-snug md:text-xl">{it.code} {it.title}</h1>
          <div className="mt-1 text-sm text-white/70">หมวดที่ {cat.no} {cat.name}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 md:px-6">
          <Link href="/hs4" className="btn-ghost btn-sm"><ArrowLeft size={15} /> กลับภาพรวม HS4</Link>
          <Link href={`/hs4/document?code=${it.code}`} className="btn-outline btn-sm"><FileText size={15} /> ดูเอกสาร/ส่งออก PDF ข้อนี้</Link>
          {(it.law || it.standard) && (
            <span className="flex items-center gap-1 text-xs text-slate-500"><Scale size={14} /> อ้างอิง: {[it.law && `กฎหมาย ${it.law}`, it.standard && `มาตรฐาน ${it.standard}`].filter(Boolean).join(' • ')}</span>
          )}
          <div className="ml-auto text-sm text-slate-500">อัปเดตล่าสุด: {it.updatedAt ? `${thaiDateTime(it.updatedAt)}${it.updatedBy ? ` โดย ${it.updatedBy}` : ''}` : '—'}</div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {objective && (
            <section className="card card-pad">
              <div className="flex items-center gap-2 section-title"><Target size={18} /> วัตถุประสงค์ / คำอธิบาย{!it.objective && <span className="text-xs font-normal text-slate-400">(ของหมวดที่ {cat.no})</span>}</div>
              <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{objective}</div>
            </section>
          )}

          <section className="card card-pad">
            <div className="flex items-center gap-2 section-title"><ShieldHalf size={18} /> 1. ผลการประเมิน (วิธีการให้คะแนน)</div>
            <div className="mt-4 grid gap-3">
              {HS4_SCORES.map((v, i) => {
                const on = form.score === v;
                return (
                  <button key={v} onClick={() => pickScore(on ? null : v)}
                    className={cn('flex gap-3 rounded-xl border p-3 text-left text-sm transition', on ? `${SCORE_STYLE[String(v)]} ring-2` : 'border-slate-200 hover:border-primary-300')}>
                    <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-current' : 'border-slate-300')}>
                      {on && <span className="h-2.5 w-2.5 rounded-full bg-current" />}
                    </span>
                    <span className="w-20 shrink-0 font-semibold text-slate-800">{fmtScore(v)} คะแนน</span>
                    <span className="text-slate-700">{it.levels[i]}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-xs text-slate-500">คลิกระดับที่เลือกอยู่อีกครั้งเพื่อยกเลิก (ยังไม่ประเมิน)</div>

            <div className="mt-4">
              <label className="label flex items-center gap-2">
                สถานะ
                {form.status !== suggested && (
                  <button className="btn-ghost btn-sm" onClick={() => setF('status', suggested)}><Wand2 size={13} /> ใช้ตามคะแนน: {STATUS_LABEL[suggested]}</button>
                )}
              </label>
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
            <div className="flex items-center gap-2 section-title"><FileText size={18} /> 2. ผลการดำเนินงาน (ข้อความในเอกสาร)</div>
            <div className="mt-3 flex gap-2 rounded-xl border border-accent-200 bg-accent-50/60 p-4 text-sm text-slate-700">
              <Lightbulb size={17} className="mt-0.5 shrink-0 text-accent-600" />
              <div><b>เอกสารประกอบ/เอกสารตัวอย่าง:</b><div className="mt-1 whitespace-pre-line">{it.evidenceGuide}</div></div>
            </div>
            <textarea className="input mt-3 min-h-[220px] leading-relaxed" value={form.content} onChange={(e) => setF('content', e.target.value)}
              placeholder={'เช่น\n1. คำสั่งโรงพยาบาลที่ .../2569 ลงวันที่ ...\n2. รายละเอียดการดำเนินงาน ...\n3. ผลลัพธ์ / วันที่ดำเนินการ ...'} />
            <label className="label mt-4">ข้อเสนอแนะ / แผนพัฒนา</label>
            <textarea className="input min-h-[90px]" value={form.suggestion} onChange={(e) => setF('suggestion', e.target.value)} placeholder="สิ่งที่ต้องทำเพิ่มเพื่อให้ได้คะแนนเต็ม" />
          </section>

          <EvidenceManager criterionId={it.id} criterionCode={it.code} initial={it.evidence} endpoint="/api/hs4/evidence" ownerField="itemId" simple orientation
            heading="3. แนบรูปภาพหลักฐาน (อัปโหลดได้หลายรูปพร้อมกัน)" />
          <p className="-mt-3 px-1 text-xs text-slate-500">ปุ่ม <b>แนวตั้ง/แนวนอน</b> ที่รูป: รูปที่ตั้งเป็นแนวนอนจะขึ้นหน้า A4 แนวนอนในเอกสาร (ใช้กับภาพหน้าจอ ตาราง แผนผังที่กว้าง) — ลำดับหน้าเป็นไปตามลำดับรูป</p>
        </div>

        <aside className="space-y-5">
          <div className="card card-pad sticky top-24 space-y-4">
            <div className="text-sm font-medium text-slate-600">สรุป {it.code}</div>
            <div className="text-3xl font-semibold text-primary-800">{form.score === null ? '—' : fmtScore(form.score)} <span className="text-base font-normal text-slate-500">/ 1 คะแนน</span></div>
            <div className="flex flex-wrap gap-2"><StatusBadge status={form.status} /><span className="badge border-slate-200 bg-slate-50 text-slate-600">{it.evidence.length} รูป</span></div>
            <button className="btn-primary w-full" disabled={saving} onClick={() => save(false)}><Save size={17} /> บันทึก</button>
            {next && <button className="btn-outline w-full" disabled={saving} onClick={() => save(true)}>บันทึก & ไปข้อถัดไป <ChevronRight size={16} /></button>}
            {dirty && <div className="text-center text-xs text-amber-600">● มีการแก้ไขที่ยังไม่บันทึก</div>}
          </div>
          <div className="card card-pad">
            <div className="text-sm font-medium text-slate-600">ข้อทั้งหมด</div>
            <ul className="mt-2 space-y-0.5">
              {nav.map((g, i) => (
                <li key={g.code}>
                  {(i === 0 || nav[i - 1].category !== g.category) && <div className="mt-2 px-2 text-xs font-semibold text-slate-400">หมวด {hs4Category(g.category).no} {hs4Category(g.category).short}</div>}
                  <button onClick={() => go(g.code)} className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-primary-50', g.code === it.code && 'bg-primary-50 font-semibold text-primary-800')}>
                    {g.score === 1 ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                      : g.score === null ? <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300" />
                      : <span className={cn('h-3.5 w-3.5 shrink-0 rounded-full', g.score > 0 ? 'bg-amber-400' : 'bg-red-400')} />}
                    <span className="w-12 shrink-0">{g.code}</span>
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
          <div className="text-sm">{it.code} • {form.score === null ? 'ยังไม่ประเมิน' : `${fmtScore(form.score)} คะแนน`}</div>
          <button className="btn-primary ml-auto" disabled={saving} onClick={() => save(false)}><Save size={16} /> บันทึก</button>
        </div>
      </div>
    </div>
  );
}
