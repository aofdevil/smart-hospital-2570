'use client';
import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, toast } from '@/lib/client/swal';
import { CHOICE_TYPE_HELP, CHOICE_TYPE_LABEL, type ChoiceType, type CriterionFull } from '@/lib/types';

interface ChoiceRow { code: string; label: string; value: number; requiredValue: number; isZero: boolean }

/** ฟอร์มเพิ่ม/แก้ไขนิยามข้อเกณฑ์ (รองรับการปรับเกณฑ์ในอนาคตโดยไม่ต้องแก้โค้ด) */
export function CriterionDefEditor({
  id, pillars, groups, onClose,
}: {
  id: number | null;
  pillars: Array<{ code: string; name: string }>;
  groups: Array<{ code: string; name: string; pillarCode: string }>;
  onClose: (changed: boolean) => void;
}) {
  const isNew = id === null;
  const [loading, setLoading] = useState(!isNew);
  const [f, setF] = useState({
    pillarCode: pillars[0]?.code ?? '1', groupCode: '', code: '', title: '', description: '', passCondition: '', evidenceGuide: '',
    choiceType: 'yn' as ChoiceType, fullScore: 5, essentialScore: 0, defaultResponsible: '',
  });
  const [choices, setChoices] = useState<ChoiceRow[]>([]);

  useEffect(() => {
    if (isNew) return;
    api<CriterionFull>(`/api/criteria/${id}`)
      .then((c) => {
        setF({
          pillarCode: c.pillarCode, groupCode: c.groupCode, code: c.code, title: c.title, description: c.description, passCondition: c.passCondition,
          evidenceGuide: c.evidenceGuide, choiceType: c.choiceType, fullScore: c.fullScore, essentialScore: c.essentialScore, defaultResponsible: c.defaultResponsible,
        });
        setChoices(c.choices.map((x) => ({ code: x.code, label: x.label, value: x.value, requiredValue: x.requiredValue, isZero: x.isZero })));
      })
      .catch((e) => { alertError(e); onClose(false); })
      .finally(() => setLoading(false));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const setChoice = (i: number, patch: Partial<ChoiceRow>) => setChoices((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const save = async () => {
    try {
      if (isNew) {
        await api('/api/criteria', { method: 'POST', json: { ...f, choices: f.choiceType === 'yn' && !choices.length ? [] : choices } });
        toast(`เพิ่มเกณฑ์ ${f.code} แล้ว`);
      } else {
        await api(`/api/criteria/${id}`, {
          method: 'PATCH',
          json: { title: f.title, description: f.description, passCondition: f.passCondition, evidenceGuide: f.evidenceGuide, fullScore: f.fullScore, essentialScore: f.essentialScore, defaultResponsible: f.defaultResponsible, choices },
        });
        toast(`บันทึกเกณฑ์ ${f.code} แล้ว (คำนวณคะแนนใหม่อัตโนมัติ)`);
      }
      onClose(true);
    } catch (e) {
      alertError(e, 'บันทึกไม่สำเร็จ');
    }
  };

  if (loading) return <div className="rounded-xl border border-primary-200 p-6 text-center text-slate-500">กำลังโหลด...</div>;

  return (
    <div className="space-y-4 rounded-2xl border-2 border-primary-200 bg-primary-50/30 p-5">
      <div className="flex items-center">
        <div className="font-semibold text-primary-900">{isNew ? 'เพิ่มเกณฑ์ใหม่ (Extensible)' : `แก้ไขนิยามเกณฑ์ ${f.code}`}</div>
        <button className="btn-ghost btn-sm ml-auto" onClick={() => onClose(false)}><X size={16} /></button>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <div>
          <label className="label">ด้าน</label>
          <select className="input" disabled={!isNew} value={f.pillarCode} onChange={(e) => { set('pillarCode', e.target.value); set('groupCode', ''); }}>
            {pillars.map((p) => <option key={p.code} value={p.code}>ด้านที่ {p.code}: {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">หมวด</label>
          <select className="input" disabled={!isNew} value={f.groupCode} onChange={(e) => set('groupCode', e.target.value)}>
            <option value="">— ไม่ระบุ —</option>
            {groups.filter((g) => g.pillarCode === f.pillarCode).map((g) => <option key={g.code} value={g.code}>{g.code} {g.name.slice(0, 50)}</option>)}
          </select>
        </div>
        <div>
          <label className="label">รหัสข้อ</label>
          <input className="input" disabled={!isNew} value={f.code} onChange={(e) => set('code', e.target.value.trim())} placeholder="เช่น 2.13.1" />
        </div>
        <div>
          <label className="label">ประเภทการให้คะแนน</label>
          <select className="input" disabled={!isNew} value={f.choiceType} onChange={(e) => set('choiceType', e.target.value as ChoiceType)}>
            {(Object.keys(CHOICE_TYPE_LABEL) as ChoiceType[]).map((t) => <option key={t} value={t}>{CHOICE_TYPE_LABEL[t]}</option>)}
          </select>
        </div>
      </div>
      <div className="text-xs text-slate-500">{CHOICE_TYPE_HELP[f.choiceType]}</div>
      <div>
        <label className="label">ชื่อข้อ / หัวข้อประเด็นการประเมิน</label>
        <input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div><label className="label">รายละเอียดเกณฑ์</label><textarea className="input min-h-[100px]" value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div><label className="label">เงื่อนไขการผ่าน / การให้คะแนน</label><textarea className="input min-h-[100px]" value={f.passCondition} onChange={(e) => set('passCondition', e.target.value)} /></div>
        <div><label className="label">แนวทางหลักฐาน</label><textarea className="input min-h-[100px]" value={f.evidenceGuide} onChange={(e) => set('evidenceGuide', e.target.value)} /></div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div><label className="label">คะแนนเต็ม</label><input type="number" min={0} step={0.5} className="input" value={f.fullScore} onChange={(e) => set('fullScore', Number(e.target.value))} /></div>
        <div><label className="label">คะแนนจำเป็น (0 = ข้อเสริม)</label><input type="number" min={0} step={0.5} className="input" value={f.essentialScore} onChange={(e) => set('essentialScore', Number(e.target.value))} /></div>
        <div><label className="label">ผู้รับผิดชอบเริ่มต้น</label><input className="input" value={f.defaultResponsible} onChange={(e) => set('defaultResponsible', e.target.value)} /></div>
      </div>
      {f.choiceType !== 'manual' && (
        <div>
          <div className="flex items-center">
            <div className="label mb-0">ตัวเลือกการประเมิน {f.choiceType === 'yn' && isNew && <span className="font-normal text-slate-400">(เว้นว่าง = สร้าง ผ่าน/ไม่ผ่าน อัตโนมัติ)</span>}</div>
            <button className="btn-outline btn-sm ml-auto" onClick={() => setChoices((cs) => [...cs, { code: `${f.code || 'x'}.${cs.length + 1}`, label: '', value: 0, requiredValue: 0, isZero: false }])}><Plus size={13} /> เพิ่มตัวเลือก</button>
          </div>
          <div className="mt-2 space-y-2">
            {choices.map((c, i) => (
              <div key={i} className="grid items-center gap-2 md:grid-cols-[120px_1fr_90px_90px_auto_auto]">
                <input className="input py-1.5" value={c.code} onChange={(e) => setChoice(i, { code: e.target.value })} placeholder="รหัส" />
                <input className="input py-1.5" value={c.label} onChange={(e) => setChoice(i, { label: e.target.value })} placeholder="ข้อความตัวเลือก" />
                <input type="number" className="input py-1.5" value={c.value} onChange={(e) => setChoice(i, { value: Number(e.target.value) })} title="คะแนน" />
                <input type="number" className="input py-1.5" value={c.requiredValue} onChange={(e) => setChoice(i, { requiredValue: Number(e.target.value) })} title="คะแนนจำเป็น" />
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" className="accent-primary-700" checked={c.isZero} onChange={(e) => setChoice(i, { isZero: e.target.checked })} /> ไม่ดำเนินการ</label>
                <button className="btn-danger btn-sm" onClick={() => setChoices((cs) => cs.filter((_, j) => j !== i))}><Trash2 size={13} /></button>
              </div>
            ))}
            {choices.length > 0 && <div className="text-xs text-slate-400">คอลัมน์: รหัส • ข้อความ • คะแนน • คะแนนจำเป็นของตัวเลือก • เป็นตัวเลือก &quot;ไม่มีการดำเนินการ&quot;</div>}
          </div>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button className="btn-outline" onClick={() => onClose(false)}>ยกเลิก</button>
        <button className="btn-primary" onClick={save}><Save size={16} /> บันทึกเกณฑ์</button>
      </div>
    </div>
  );
}
