'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Save, FileText, ListChecks, Info, AlertTriangle, Sparkles, CheckCircle2 } from 'lucide-react';
import { computeScore, suggestStatus } from '@/lib/scoring';
import { api } from '@/lib/client/api';
import { alertError, toast, confirm } from '@/lib/client/swal';
import { StatusBadge, EssentialBadge } from '@/components/ui/badges';
import { EvidenceManager } from '@/components/criteria/EvidenceManager';
import { cn, num, thaiDateTime } from '@/lib/format';
import { CHOICE_TYPE_HELP, CHOICE_TYPE_LABEL, STATUS_LABEL, STATUS_ORDER, type AssessmentStatus, type CriterionFull } from '@/lib/types';

export function CriterionEditor({
  criterion: c, pillar, prev, next, groupItems,
}: {
  criterion: CriterionFull;
  pillar: { code: string; name: string };
  prev: string | null;
  next: string | null;
  groupItems: Array<{ code: string; title: string; status: string }>;
}) {
  const router = useRouter();
  const a = c.assessment;
  const [selected, setSelected] = useState<string[]>(a.selectedChoices);
  const [manualScore, setManualScore] = useState<number>(a.score);
  const [status, setStatus] = useState<AssessmentStatus>(a.status);
  const [statusTouched, setStatusTouched] = useState(false);
  const [form, setForm] = useState({
    resultNote: a.resultNote, suggestion: a.suggestion, responsible: a.responsible || c.defaultResponsible,
    priority: a.priority, targetQuarter: a.targetQuarter, updatedBy: a.updatedBy,
  });
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const single = c.choiceType === 'yn' || c.choiceType === 'multiple';
  const result = useMemo(() => computeScore(c, selected, manualScore), [c, selected, manualScore]);
  const suggested = suggestStatus(c, result, c.choiceType === 'manual' ? 1 : selected.length);

  const toggle = (code: string) => {
    const ch = c.choices.find((x) => x.code === code)!;
    let nextSel: string[];
    if (single) nextSel = [code];
    else if (ch.isZero) nextSel = selected.includes(code) ? [] : [code];
    else {
      const withoutZero = selected.filter((s) => !c.choices.find((x) => x.code === s)?.isZero);
      nextSel = withoutZero.includes(code) ? withoutZero.filter((x) => x !== code) : [...withoutZero, code];
    }
    setSelected(nextSel);
    setDirty(true);
    if (!statusTouched) {
      const r = computeScore(c, nextSel, manualScore);
      const s = suggestStatus(c, r, nextSel.length);
      if (s && (status === 'not_started' || status === 'passed' || status === 'failed')) setStatus(s);
    }
  };

  const setF = (k: keyof typeof form, v: string) => { setForm((f) => ({ ...f, [k]: v })); setDirty(true); };

  const save = async (goNext = false) => {
    setSaving(true);
    try {
      await api(`/api/assessments/${c.id}`, { method: 'PUT', json: { selectedChoices: selected, manualScore, status, ...form } });
      setDirty(false);
      toast(`บันทึกข้อ ${c.code} แล้ว (${num(result.score)}/${num(c.fullScore)} คะแนน)`);
      if (goNext && next) router.push(`/criteria/${encodeURIComponent(next)}`);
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
    router.push(`/criteria/${encodeURIComponent(code)}`);
  };

  return (
    <div className="space-y-5 pb-24">
      {/* ===== Header ===== */}
      <section className="card overflow-hidden">
        <div className="bg-primary-800 px-5 py-4 text-white md:px-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-white px-2.5 py-0.5 font-semibold text-primary-800">ข้อ {c.code}</span>
            <span className="text-white/85">ด้านที่ {pillar.code}: {pillar.name}</span>
            <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs">{CHOICE_TYPE_LABEL[c.choiceType]}</span>
            {c.essentialScore > 0 && <span className="rounded-md bg-accent-500 px-2 py-0.5 text-xs font-medium">ข้อจำเป็น (Essential ≥ {num(c.essentialScore)} คะแนน)</span>}
            <div className="ml-auto flex gap-1">
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={16} /></button>
              <button className="rounded-lg border border-white/25 px-2 py-1 hover:bg-white/10 disabled:opacity-40" disabled={!next} onClick={() => go(next)}><ChevronRight size={16} /></button>
            </div>
          </div>
          <h1 className="mt-2 text-xl font-semibold leading-snug md:text-2xl">{c.title}</h1>
          <div className="mt-1 text-sm text-white/70">หมวด {c.groupCode}: {c.groupName}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 md:px-6">
          <Link href="/criteria" className="btn-ghost btn-sm"><ArrowLeft size={15} /> กลับรายการเกณฑ์</Link>
          <Link href={`/documents?scope=criterion&code=${encodeURIComponent(c.code)}`} className="btn-outline btn-sm"><FileText size={15} /> ดูเอกสาร/ส่งออก PDF ข้อนี้</Link>
          <div className="ml-auto flex items-center gap-2 text-sm text-slate-500">
            อัปเดตล่าสุด: {a.updatedAt ? `${thaiDateTime(a.updatedAt)}${a.updatedBy ? ` โดย ${a.updatedBy}` : ''}` : '—'}
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* ===== 1. รายละเอียดเกณฑ์ ===== */}
          <section className="card card-pad">
            <div className="flex items-center gap-2 section-title"><Info size={18} /> 1. รายละเอียดเกณฑ์ / เงื่อนไขการผ่าน</div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <InfoBox title="รายละเอียดเกณฑ์ / เงื่อนไข สธ." text={[c.title, c.description].filter(Boolean).join('\n\n')} />
              <InfoBox title="เงื่อนไขการให้คะแนน (Scoring)" text={c.passCondition || CHOICE_TYPE_HELP[c.choiceType]} tone="amber" />
              {c.evidenceGuide && <InfoBox title="แนวทางหลักฐานประกอบการประเมิน" text={c.evidenceGuide} tone="accent" />}
              {(c.explanation || c.policyNote) && <InfoBox title="คำชี้แจง / หมายเหตุเกณฑ์" text={[c.explanation, c.policyClass && `Policy class: ${c.policyClass}`, c.policyNote].filter(Boolean).join('\n\n')} />}
            </div>
          </section>

          {/* ===== 2. ประเมินให้คะแนน ===== */}
          <section className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 section-title"><ListChecks size={18} /> 2. ประเมินให้คะแนนตามตัวเลือกมาตรฐาน</div>
              <span className="text-xs text-slate-500">{CHOICE_TYPE_HELP[c.choiceType]}</span>
            </div>

            {c.choiceType === 'manual' ? (
              <div className="mt-4 max-w-xs">
                <label className="label">คะแนนที่ได้ (เต็ม {num(c.fullScore)})</label>
                <input type="number" min={0} max={c.fullScore} step="0.5" className="input" value={manualScore}
                  onChange={(e) => { setManualScore(Number(e.target.value)); setDirty(true); }} />
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {c.choices.map((ch) => {
                  const on = selected.includes(ch.code);
                  return (
                    <label key={ch.code} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition',
                      on ? (ch.isZero ? 'border-red-300 bg-red-50' : 'border-primary-400 bg-primary-50') : 'border-slate-200 hover:border-primary-300')}>
                      <input type={single ? 'radio' : 'checkbox'} name={`choice-${c.id}`} checked={on} onChange={() => toggle(ch.code)}
                        className="mt-1 h-4 w-4 shrink-0 accent-primary-700" />
                      <span className="w-20 shrink-0 text-sm font-semibold text-slate-500">{ch.code.replace(c.code + '.', `${c.code}.`)}</span>
                      <span className="flex-1 text-sm text-slate-800">{ch.label}</span>
                      {ch.requiredValue > 0 && <span className="badge border-accent-200 bg-accent-50 text-accent-700">จำเป็น ({num(ch.requiredValue)})</span>}
                      <span className={cn('badge', ch.value > 0 ? 'border-primary-200 bg-white text-primary-700' : 'border-slate-200 bg-white text-slate-500')}>{num(ch.value)} คะแนน</span>
                    </label>
                  );
                })}
                {selected.length > 0 && (
                  <button className="text-xs text-red-600 hover:underline" onClick={() => { setSelected([]); setDirty(true); }}>ล้างการเลือกทั้งหมด</button>
                )}
              </div>
            )}

            {result.warnings.length > 0 && (
              <div className="mt-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {result.warnings.map((w) => <div key={w} className="flex gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{w}</div>)}
              </div>
            )}

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-primary-200 bg-primary-50 p-4">
                <div className="text-xs text-slate-500">คะแนนที่คำนวณได้</div>
                <div className="text-3xl font-semibold text-primary-800">{num(result.score)} <span className="text-base font-normal text-slate-500">/ {num(c.fullScore)}</span></div>
              </div>
              <div className={cn('rounded-xl border p-4', c.essentialScore === 0 ? 'border-slate-200 bg-slate-50' : result.essentialMet ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50')}>
                <div className="text-xs text-slate-500">เกณฑ์จำเป็น</div>
                <div className={cn('text-lg font-semibold', c.essentialScore === 0 ? 'text-slate-500' : result.essentialMet ? 'text-emerald-700' : 'text-red-600')}>
                  {c.essentialScore === 0 ? 'ข้อเสริม (ไม่มีคะแนนจำเป็น)' : result.essentialMet ? `ผ่านจำเป็น (${num(c.essentialScore)}/${num(c.essentialScore)})` : `ยังไม่ผ่าน (0/${num(c.essentialScore)})`}
                </div>
              </div>
              <div>
                <label className="label">สถานะการประเมิน</label>
                <select className="input" value={status} onChange={(e) => { setStatus(e.target.value as AssessmentStatus); setStatusTouched(true); setDirty(true); }}>
                  {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                {suggested && suggested !== status && (
                  <button className="mt-1 flex items-center gap-1 text-xs text-primary-700 hover:underline" onClick={() => { setStatus(suggested); setDirty(true); }}>
                    <Sparkles size={12} /> ระบบแนะนำ: {STATUS_LABEL[suggested]}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="label">ผู้รับผิดชอบ / ทีมงาน</label>
                <input className="input" value={form.responsible} onChange={(e) => setF('responsible', e.target.value)} placeholder="เช่น ทีม Infra & CSIRT" />
              </div>
              <div>
                <label className="label">ความเร่งด่วน</label>
                <select className="input" value={form.priority} onChange={(e) => setF('priority', e.target.value)}>
                  <option value="">—</option><option value="P0">P0 วิกฤต</option><option value="P1">P1 สูงมาก</option><option value="P2">P2 สูง</option><option value="P3">P3 ปกติ</option>
                </select>
              </div>
              <div>
                <label className="label">ไตรมาสเป้าหมาย</label>
                <select className="input" value={form.targetQuarter} onChange={(e) => setF('targetQuarter', e.target.value)}>
                  <option value="">—</option>{['Q1', 'Q2', 'Q3', 'Q4'].map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <label className="label">บันทึกผลการดำเนินงาน / คำอธิบายประกอบ <span className="font-normal text-slate-400">(แสดงในเอกสารและสไลด์)</span></label>
                <textarea className="input min-h-[140px]" value={form.resultNote} onChange={(e) => setF('resultNote', e.target.value)}
                  placeholder="บันทึกผลการดำเนินงานจริง เลขที่คำสั่ง วันที่ทดสอบ หรือตัวชี้วัดผลลัพธ์..." />
              </div>
              <div>
                <label className="label">ข้อเสนอแนะ / แผนพัฒนา (GAP)</label>
                <textarea className="input min-h-[140px]" value={form.suggestion} onChange={(e) => setF('suggestion', e.target.value)}
                  placeholder="ข้อเสนอแนะ แผนปิด GAP งบประมาณ หรือสิ่งที่ต้องดำเนินการต่อ..." />
              </div>
            </div>
            <div className="mt-4 max-w-sm">
              <label className="label">ผู้บันทึก</label>
              <input className="input" value={form.updatedBy} onChange={(e) => setF('updatedBy', e.target.value)} placeholder="ชื่อผู้บันทึกข้อมูล" />
            </div>
          </section>

          {/* ===== 3. หลักฐาน ===== */}
          <EvidenceManager criterionId={c.id} criterionCode={c.code} initial={c.evidence} orientation />
        </div>

        {/* ===== Sidebar ===== */}
        <aside className="space-y-5">
          <div className="card card-pad sticky top-24 space-y-4">
            <div className="text-sm font-medium text-slate-600">สรุปข้อ {c.code}</div>
            <div className="flex flex-wrap gap-2"><StatusBadge status={status} /><EssentialBadge score={c.essentialScore} earned={result.essentialEarned} /></div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-slate-500">คะแนนเต็ม</dt><dd className="text-right font-medium">{num(c.fullScore)}</dd>
              <dt className="text-slate-500">คะแนนจำเป็น</dt><dd className="text-right font-medium text-accent-700">{num(c.essentialScore)}</dd>
              <dt className="text-slate-500">คะแนนที่ได้</dt><dd className="text-right font-semibold text-primary-700">{num(result.score)}</dd>
              <dt className="text-slate-500">หลักฐาน</dt><dd className="text-right font-medium">{c.evidence.length} ไฟล์</dd>
            </dl>
            <button className="btn-primary w-full" disabled={saving} onClick={() => save(false)}><Save size={17} /> บันทึกผลการประเมิน</button>
            {next && <button className="btn-outline w-full" disabled={saving} onClick={() => save(true)}>บันทึก & ไปข้อถัดไป <ChevronRight size={16} /></button>}
            {dirty && <div className="text-center text-xs text-amber-600">● มีการแก้ไขที่ยังไม่บันทึก</div>}
          </div>
          {groupItems.length > 1 && (
            <div className="card card-pad">
              <div className="text-sm font-medium text-slate-600">ข้ออื่นในหมวด {c.groupCode}</div>
              <ul className="mt-2 space-y-1">
                {groupItems.map((g) => (
                  <li key={g.code}>
                    <button onClick={() => go(g.code)} className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-primary-50', g.code === c.code && 'bg-primary-50 font-semibold text-primary-800')}>
                      {g.status === 'passed' ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600" /> : <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300" />}
                      <span className="w-14 shrink-0">{g.code}</span>
                      <span className="truncate text-slate-600">{g.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* sticky save bar (mobile / tablet) */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur xl:hidden">
        <div className="flex items-center gap-3">
          <div className="text-sm"><b className="text-primary-700">{num(result.score)}</b>/{num(c.fullScore)} • {STATUS_LABEL[status]}</div>
          <button className="btn-primary ml-auto" disabled={saving} onClick={() => save(false)}><Save size={16} /> บันทึก</button>
        </div>
      </div>
    </div>
  );
}

function InfoBox({ title, text, tone = 'slate' }: { title: string; text: string; tone?: 'slate' | 'amber' | 'accent' }) {
  const cls = { slate: 'border-slate-200 bg-slate-50/60', amber: 'border-amber-200 bg-amber-50/60', accent: 'border-accent-200 bg-accent-50/60' }[tone];
  return (
    <div className={cn('rounded-xl border p-4', cls)}>
      <div className="mb-2 text-sm font-semibold text-slate-700">{title}</div>
      <div className="thin-scroll max-h-64 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{text || '—'}</div>
    </div>
  );
}
