'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  Building2, Palette, FileText, Presentation, Award, ListTree, Database, Save, Upload, Trash2, PlugZap, Rocket, Download, CloudDownload, Plus, Pencil, Type,
} from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, confirm, progress, swal, toast } from '@/lib/client/swal';
import { fileUrl } from '@/lib/storage-url';
import { DefaultLogo } from '@/components/ui/Logo';
import { THEME_PRESETS, buildPalette, themeCss, type ThemeColors } from '@/lib/theme';
import { DOC_TEMPLATES } from '@/components/doc/templates';
import { SLIDE_TEMPLATES } from '@/components/slides/templates';
import { CriterionDefEditor } from '@/components/settings/CriterionDefEditor';
import { cn, thaiDateTime } from '@/lib/format';
import { CHOICE_TYPE_LABEL, type ChoiceType } from '@/lib/types';
import type { AppSettings, SettingKey } from '@/lib/settings-schema';

export interface CriteriaRow { id: number; code: string; title: string; choiceType: ChoiceType; fullScore: number; essentialScore: number; isCustom: boolean; isActive: boolean; pillarCode: string }

const TABS = [
  { key: 'hospital', label: 'ข้อมูลโรงพยาบาล & โลโก้', icon: Building2 },
  { key: 'theme', label: 'ธีมสีระบบ', icon: Palette },
  { key: 'document', label: 'รูปแบบเอกสาร / PDF', icon: FileText },
  { key: 'slides', label: 'รูปแบบสไลด์', icon: Presentation },
  { key: 'certification', label: 'ระดับรับรอง & CTAM+', icon: Award },
  { key: 'criteria', label: 'จัดการเกณฑ์ 5 ด้าน', icon: ListTree },
  { key: 'database', label: 'ฐานข้อมูล', icon: Database },
];

function useSection<K extends SettingKey>(key: K, initial: AppSettings[K]) {
  const router = useRouter();
  const [value, setValue] = useState<AppSettings[K]>(initial);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<AppSettings[K]>) => setValue((v) => ({ ...v, ...patch }));
  const save = async (override?: AppSettings[K]) => {
    setSaving(true);
    try {
      await api('/api/settings', { method: 'PUT', json: { key, value: override ?? value } });
      toast('บันทึกการตั้งค่าแล้ว');
      router.refresh();
    } catch (e) {
      alertError(e, 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };
  return { value, set, setValue, save, saving };
}

export function SettingsCenter(props: {
  tab: string;
  settings: AppSettings;
  pillars: Array<{ code: string; name: string }>;
  groups: Array<{ code: string; name: string; pillarCode: string }>;
  criteria: CriteriaRow[];
  db: { host: string; port: number; database: string; user: string; connectionLimit: number };
}) {
  const [tab, setTab] = useState(TABS.some((t) => t.key === props.tab) ? props.tab : 'hospital');
  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <h1 className="text-2xl font-semibold text-primary-900">ตั้งค่าระบบ (System & Hospital Settings)</h1>
        <p className="mt-1 text-sm text-slate-500">ข้อมูลโรงพยาบาล โลโก้ ธีมสี รูปแบบเอกสาร/สไลด์ เกณฑ์การรับรอง การนำเข้าเกณฑ์ และการเชื่อมต่อฐานข้อมูล</p>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => { setTab(t.key); history.replaceState(null, '', `/settings?tab=${t.key}`); }}
              className={cn('flex items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm transition',
                tab === t.key ? 'border-primary-700 bg-primary-700 text-white' : 'border-slate-200 text-slate-600 hover:border-primary-300')}>
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </div>
      </section>
      {tab === 'hospital' && <HospitalTab settings={props.settings} />}
      {tab === 'theme' && <ThemeTab settings={props.settings} />}
      {tab === 'document' && <DocumentTab settings={props.settings} />}
      {tab === 'slides' && <SlidesTab settings={props.settings} />}
      {tab === 'certification' && <CertTab settings={props.settings} />}
      {tab === 'criteria' && <CriteriaTab settings={props.settings} pillars={props.pillars} groups={props.groups} criteria={props.criteria} />}
      {tab === 'database' && <DbTab db={props.db} />}
    </div>
  );
}

// ---------------------------------------------------------------- shared UI
function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
function SaveBar({ onSave, saving, extra }: { onSave: () => void; saving: boolean; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
      {extra}
      <button className="btn-primary" disabled={saving} onClick={onSave}><Save size={16} /> บันทึกการตั้งค่า</button>
    </div>
  );
}
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const pal = buildPalette(value);
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300" />
        <input className="input font-mono" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
      <div className="mt-2 flex overflow-hidden rounded-lg">{([100, 300, 500, 600, 700, 900] as const).map((s) => <div key={s} className="h-4 flex-1" style={{ background: pal[s] }} />)}</div>
    </div>
  );
}
function ColorSet({ colors, onChange }: { colors: ThemeColors; onChange: (c: ThemeColors) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {THEME_PRESETS.map((p) => (
          <button key={p.key} onClick={() => onChange({ ...p.colors })} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:border-primary-400">
            <span className="flex overflow-hidden rounded-md">{[p.colors.primary, p.colors.accent, p.colors.mint].map((c) => <span key={c} className="h-5 w-5" style={{ background: c }} />)}</span>
            {p.name}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <ColorField label="สีหลัก (Primary)" value={colors.primary} onChange={(v) => onChange({ ...colors, primary: v })} />
        <ColorField label="สีเน้น (Accent — คะแนนจำเป็น/เตือน)" value={colors.accent} onChange={(v) => onChange({ ...colors, accent: v })} />
        <ColorField label="สีรอง (Mint — พื้นหลัง/กราฟ)" value={colors.mint} onChange={(v) => onChange({ ...colors, mint: v })} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Hospital
function HospitalTab({ settings }: { settings: AppSettings }) {
  const s = useSection('hospital', settings.hospital);
  const h = s.value;
  const F = (k: keyof typeof h, label: string, hint?: string, cls?: string) => (
    <Field label={label} hint={hint} className={cls}><input className="input" value={String(h[k] ?? '')} onChange={(e) => s.set({ [k]: e.target.value } as Partial<typeof h>)} /></Field>
  );
  return (
    <section className="card card-pad space-y-6">
      <div className="grid gap-5 lg:grid-cols-2">
        <LogoSlot kind="logo" title="โลโก้โรงพยาบาล" path={settings.hospital.logoPath} hint="แสดงบน Header, Dashboard, เอกสาร PDF และสไลด์" />
        <LogoSlot kind="secondaryLogo" title="โลโก้หน่วยงานต้นสังกัด (ทางเลือก)" path={settings.hospital.secondaryLogoPath} hint="เช่น ตราสำนักงานสาธารณสุขจังหวัด — แสดงคู่กับโลโก้โรงพยาบาล" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {F('nameTh', 'ชื่อโรงพยาบาล (ภาษาไทย) *')}
        {F('nameEn', 'ชื่อโรงพยาบาล (ภาษาอังกฤษ)')}
        {F('shortName', 'ชื่อย่อ', 'เช่น รพ.ตัวอย่าง')}
        {F('code', 'รหัสหน่วยบริการ (Hcode)')}
        {F('hospitalType', 'ประเภท / ระดับ', 'เช่น M2 - โรงพยาบาลชุมชนแม่ข่าย')}
        {F('fiscalYear', 'ปีงบประมาณ (พ.ศ.)')}
        {F('province', 'จังหวัด', 'เช่น จังหวัดกาฬสินธุ์')}
        {F('healthRegion', 'เขตสุขภาพ', 'เช่น เขตสุขภาพที่ 7')}
        {F('parentOrg', 'หน่วยงานต้นสังกัด', 'เช่น กระทรวงสาธารณสุข')}
        {F('department', 'กลุ่มงานผู้รับผิดชอบ', 'เช่น กลุ่มงานสุขภาพดิจิทัล')}
        {F('address', 'ที่อยู่', undefined, 'md:col-span-2')}
        {F('phone', 'โทรศัพท์')}
        {F('email', 'อีเมล')}
        {F('website', 'เว็บไซต์')}
        {F('director', 'ชื่อผู้อำนวยการ / ผู้บริหาร')}
        {F('directorPosition', 'ตำแหน่งผู้บริหาร')}
        {F('coordinator', 'ผู้รับผิดชอบ / ผู้ประสานงาน')}
        {F('coordinatorPosition', 'ตำแหน่งผู้รับผิดชอบ')}
      </div>
      <SaveBar onSave={() => s.save()} saving={s.saving} />
    </section>
  );
}

function LogoSlot({ kind, title, path, hint }: { kind: 'logo' | 'secondaryLogo'; title: string; path: string; hint: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const upload = async (f: File) => {
    const fd = new FormData();
    fd.set('kind', kind);
    fd.set('file', f);
    try {
      await api('/api/settings/upload', { method: 'POST', body: fd });
      toast('อัปโหลดโลโก้แล้ว');
      router.refresh();
    } catch (e) {
      alertError(e);
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'ลบโลโก้นี้?', danger: true, confirmText: 'ลบ' }))) return;
    try {
      await api(`/api/settings/upload?kind=${kind}`, { method: 'DELETE' });
      router.refresh();
    } catch (e) {
      alertError(e);
    }
  };
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-slate-200 p-4">
      <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-slate-100 bg-slate-50">
        {path ? <img src={fileUrl(path)} alt="" className="max-h-24 max-w-24 object-contain" /> : <DefaultLogo size={80} className="text-primary-700" />}
      </div>
      <div className="space-y-2">
        <div className="font-medium text-slate-800">{title}</div>
        <div className="text-xs text-slate-500">{hint} • PNG/SVG พื้นโปร่งใส แนะนำ 512×512 px</div>
        <div className="flex gap-2">
          <button className="btn-outline btn-sm" onClick={() => ref.current?.click()}><Upload size={14} /> {path ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}</button>
          {path && <button className="btn-danger btn-sm" onClick={remove}><Trash2 size={14} /> ลบ</button>}
        </div>
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Theme
function ThemeTab({ settings }: { settings: AppSettings }) {
  const s = useSection('theme', settings.theme);
  const preview = (c: ThemeColors) => {
    s.set({ colors: c, preset: THEME_PRESETS.find((p) => p.colors.primary === c.primary && p.colors.accent === c.accent)?.key ?? 'custom' });
    const el = document.getElementById('theme-vars');
    if (el) el.innerHTML = themeCss(c); // พรีวิวสดทั้งระบบ
  };
  return (
    <section className="card card-pad space-y-5">
      <div>
        <div className="section-title">ธีมสีของระบบ</div>
        <p className="muted">เลือกชุดสีสำเร็จรูปหรือกำหนดเอง — ระบบสร้างเฉดสี 50–950 ให้อัตโนมัติ (พรีวิวสดทันที) • เอกสารและสไลด์ตั้งสีแยกได้ในแท็บของตนเอง</p>
      </div>
      <ColorSet colors={s.value.colors} onChange={preview} />
      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="text-sm text-slate-500">ตัวอย่าง</div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="btn-primary">ปุ่มหลัก</button><button className="btn-accent">ปุ่มเน้น</button><button className="btn-mint">ปุ่มรอง</button>
          <span className="badge border-primary-200 bg-primary-50 text-primary-700">badge</span>
          <span className="badge border-accent-200 bg-accent-50 text-accent-700">จำเป็น (5)</span>
          <div className="h-3 w-40 rounded-full bg-slate-100"><div className="h-3 w-2/3 rounded-full bg-primary-500" /></div>
        </div>
      </div>
      <SaveBar onSave={() => s.save()} saving={s.saving} />
    </section>
  );
}

// ---------------------------------------------------------------- Document
function DocumentTab({ settings }: { settings: AppSettings }) {
  const s = useSection('document', settings.document);
  const d = s.value;
  const router = useRouter();
  const fontRef = useRef<HTMLInputElement>(null);
  const fontBoldRef = useRef<HTMLInputElement>(null);
  const uploadFont = async (kind: 'font' | 'fontBold', f: File) => {
    const fd = new FormData();
    fd.set('kind', kind);
    fd.set('file', f);
    try {
      await api('/api/settings/upload', { method: 'POST', body: fd });
      toast('อัปโหลดฟอนต์แล้ว');
      window.location.reload();
    } catch (e) {
      alertError(e);
    }
  };
  const removeFont = async () => {
    if (!(await confirm({ title: 'เลิกใช้ฟอนต์ที่อัปโหลด?', text: 'ระบบจะกลับไปใช้ Sarabun', danger: true }))) return;
    await api('/api/settings/upload?kind=font', { method: 'DELETE' }).catch(alertError);
    await api('/api/settings/upload?kind=fontBold', { method: 'DELETE' }).catch(() => undefined);
    router.refresh();
    window.location.reload();
  };
  return (
    <section className="card card-pad space-y-6">
      <div>
        <div className="section-title">รูปแบบเอกสาร (Template)</div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {DOC_TEMPLATES.map((t) => (
            <button key={t.key} onClick={() => s.set({ template: t.key })} className={cn('rounded-2xl border-2 p-4 text-left', d.template === t.key ? 'border-primary-600 bg-primary-50' : 'border-slate-200 hover:border-primary-300')}>
              <div className="font-semibold text-slate-800">{t.name}</div>
              <div className="text-sm text-slate-500">{t.description}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center gap-2 section-title"><Type size={18} /> ฟอนต์เอกสาร (PDF)</div>
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <div>ฟอนต์ปัจจุบัน: <b>{d.font === 'custom' && d.customFontPath ? `${d.customFontName} (อัปโหลดเอง)` : 'Sarabun (ฟอนต์ราชการ เวอร์ชันเว็บของ TH Sarabun New)'}</b></div>
            <p className="mt-1 text-xs text-slate-500">ต้องการใช้ <b>TH Sarabun New / TH SarabunPSK</b> ต้นฉบับ: อัปโหลดไฟล์ .ttf (ตัวปกติ และตัวหนา) — ระบบจะฝังฟอนต์ลงใน PDF ให้อัตโนมัติ และตั้งขนาดตัวอักษรเป็น 16pt</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-outline btn-sm" onClick={() => fontRef.current?.click()}><Upload size={14} /> ฟอนต์ตัวปกติ (.ttf)</button>
              <button className="btn-outline btn-sm" onClick={() => fontBoldRef.current?.click()}><Upload size={14} /> ฟอนต์ตัวหนา (.ttf)</button>
              {d.customFontPath && <button className="btn-danger btn-sm" onClick={removeFont}><Trash2 size={14} /> กลับไปใช้ Sarabun</button>}
            </div>
            <input ref={fontRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFont('font', f); }} />
            <input ref={fontBoldRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFont('fontBold', f); }} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ชื่อฟอนต์ (แสดงผล)"><input className="input" value={d.customFontName} onChange={(e) => s.set({ customFontName: e.target.value })} /></Field>
            <Field label="ขนาดตัวอักษรพื้นฐาน (pt)" hint="Sarabun ≈ 12 • TH Sarabun New ≈ 16"><input type="number" min={9} max={22} step={0.5} className="input" value={d.baseFontSize} onChange={(e) => s.set({ baseFontSize: Number(e.target.value) })} /></Field>
          </div>
        </div>
        <div className="space-y-3">
          <div className="section-title">สีเอกสาร</div>
          <Check label="ใช้สีเดียวกับธีมระบบ" checked={d.useSystemColors} onChange={(v) => s.set({ useSystemColors: v })} />
          {!d.useSystemColors && <ColorSet colors={d.colors} onChange={(c) => s.set({ colors: c })} />}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="ชื่อเอกสารบนปก" hint="กด Enter เพื่อขึ้นบรรทัดใหม่ — แต่ละบรรทัดจะไม่ถูกตัดคำกลางบรรทัด"><textarea rows={2} className="input" value={d.coverTitle} onChange={(e) => s.set({ coverTitle: e.target.value })} /></Field>
        <Field label="ข้อความรองบนปก"><input className="input" value={d.coverSubtitle} onChange={(e) => s.set({ coverSubtitle: e.target.value })} /></Field>
        <Field label="ข้อความหัวเอกสาร"><input className="input" value={d.headerText} onChange={(e) => s.set({ headerText: e.target.value })} /></Field>
        <Field label="ข้อความท้ายกระดาษ"><input className="input" value={d.footerText} onChange={(e) => s.set({ footerText: e.target.value })} /></Field>
        <Field label="ตำแหน่งผู้ลงนามรับรอง"><input className="input" value={d.signatureTitle} onChange={(e) => s.set({ signatureTitle: e.target.value })} /></Field>
        <Field label="จำนวนรูปหลักฐานต่อหน้า (ค่าเริ่มต้น)" hint="ใช้กับเอกสารหลัก CTAM+ และ HS4 — รูปขยายเต็มพื้นที่หน้า เปลี่ยนได้ในหน้าสร้างเอกสาร">
          <select className="input" value={d.imagesPerPage} onChange={(e) => s.set({ imagesPerPage: Number(e.target.value) as 1 | 2 | 3 | 4 })}>
            <option value={1}>1 รูป / หน้า (เต็มหน้า)</option><option value={2}>2 รูป / หน้า</option><option value={3}>3 รูป / หน้า</option><option value={4}>4 รูป / หน้า (2×2)</option>
          </select>
        </Field>
      </div>
      <p className="text-xs text-slate-500">ใช้ตัวแปรได้: {'{nameTh} {nameEn} {code} {province} {healthRegion} {parentOrg} {department} {fiscalYear} {hospitalType}'}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Check label="แสดงโลโก้โรงพยาบาล" checked={d.showLogo} onChange={(v) => s.set({ showLogo: v })} />
        <Check label="แสดงโลโก้หน่วยงานต้นสังกัด" checked={d.showSecondaryLogo} onChange={(v) => s.set({ showSecondaryLogo: v })} />
        <Check label="ช่องลงนามรับรองท้ายเอกสาร" checked={d.showSignature} onChange={(v) => s.set({ showSignature: v })} />
        <Check label="ตารางตัวเลือกที่เลือก" checked={d.includeChoices} onChange={(v) => s.set({ includeChoices: v })} />
        <Check label="แนวทางหลักฐาน" checked={d.includeGuide} onChange={(v) => s.set({ includeGuide: v })} />
      </div>
      <SaveBar onSave={() => s.save()} saving={s.saving} extra={<Link href="/documents" className="btn-outline">ดูตัวอย่างเอกสาร</Link>} />
    </section>
  );
}

// ---------------------------------------------------------------- Slides
function SlidesTab({ settings }: { settings: AppSettings }) {
  const s = useSection('slides', settings.slides);
  const v = s.value;
  return (
    <section className="card card-pad space-y-6">
      <div>
        <div className="section-title">รูปแบบสไลด์ (Template)</div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {SLIDE_TEMPLATES.map((t) => (
            <button key={t.key} onClick={() => s.set({ template: t.key })} className={cn('rounded-2xl border-2 p-4 text-left', v.template === t.key ? 'border-primary-600 bg-primary-50' : 'border-slate-200 hover:border-primary-300')}>
              <div className="font-semibold text-slate-800">{t.name}</div>
              <div className="text-sm text-slate-500">{t.description}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <div className="section-title">สีสไลด์</div>
        <Check label="ใช้สีเดียวกับธีมระบบ" checked={v.useSystemColors} onChange={(x) => s.set({ useSystemColors: x })} />
        {!v.useSystemColors && <ColorSet colors={v.colors} onChange={(c) => s.set({ colors: c })} />}
      </div>
      <SlideBackground
        path={v.backgroundPath}
        cover={v.backgroundOpacityCover}
        content={v.backgroundOpacityContent}
        onPath={(p) => s.set({ backgroundPath: p })}
        onOpacity={(patch) => s.set(patch)}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field label="ชื่อผู้นำเสนอ" hint="เว้นว่าง = ใช้ผู้รับผิดชอบในข้อมูลโรงพยาบาล"><input className="input" value={v.presenterName} onChange={(e) => s.set({ presenterName: e.target.value })} /></Field>
        <Field label="ตำแหน่งผู้นำเสนอ"><input className="input" value={v.presenterPosition} onChange={(e) => s.set({ presenterPosition: e.target.value })} /></Field>
        <Field label="วันที่นำเสนอ (ข้อความ)" hint="เว้นว่าง = วันที่ปัจจุบัน"><input className="input" value={v.presentDate} onChange={(e) => s.set({ presentDate: e.target.value })} placeholder="เช่น 27 พฤศจิกายน 2569" /></Field>
        <Field label="ข้อความท้ายสไลด์" className="md:col-span-2"><input className="input" value={v.footerText} onChange={(e) => s.set({ footerText: e.target.value })} /></Field>
        <Field label="ภาพหลักฐานต่อสไลด์">
          <select className="input" value={v.evidencePerSlide} onChange={(e) => s.set({ evidencePerSlide: Number(e.target.value) as 2 | 4 | 6 })}><option value={2}>2 ภาพ</option><option value={4}>4 ภาพ</option><option value={6}>6 ภาพ</option></select>
        </Field>
        <Field label="ข้อที่ยังไม่ผ่านต่อสไลด์"><input type="number" min={4} max={10} className="input" value={v.failedPerSlide} onChange={(e) => s.set({ failedPerSlide: Number(e.target.value) })} /></Field>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Check label="สไลด์ภาพรวม" checked={v.includeOverview} onChange={(x) => s.set({ includeOverview: x })} />
        <Check label="คะแนนรายหมวด" checked={v.includeGroupScores} onChange={(x) => s.set({ includeGroupScores: x })} />
        <Check label="รายการข้อที่ยังไม่ผ่าน" checked={v.includeFailedList} onChange={(x) => s.set({ includeFailedList: x })} />
        <Check label="สไลด์ภาพหลักฐาน" checked={v.includeEvidence} onChange={(x) => s.set({ includeEvidence: x })} />
      </div>
      <SaveBar onSave={() => s.save()} saving={s.saving} extra={<Link href="/slides" className="btn-outline">ดูตัวอย่างสไลด์</Link>} />
    </section>
  );
}

function SlideBackground({ path, cover, content, onPath, onOpacity }: {
  path: string; cover: number; content: number;
  onPath: (p: string) => void;
  onOpacity: (p: { backgroundOpacityCover?: number; backgroundOpacityContent?: number }) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const upload = async (f: File) => {
    const fd = new FormData();
    fd.set('kind', 'slideBackground');
    fd.set('file', f);
    const p = progress('กำลังอัปโหลดภาพพื้นหลัง');
    try {
      const r = await api<{ path: string }>('/api/settings/upload', { method: 'POST', body: fd });
      p.close();
      onPath(r.path);
      toast('อัปโหลดภาพพื้นหลังแล้ว — ปรับความโปร่งใสแล้วกดบันทึก');
    } catch (e) {
      p.close();
      alertError(e);
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'ลบภาพพื้นหลังสไลด์?', danger: true, confirmText: 'ลบ' }))) return;
    try {
      await api('/api/settings/upload?kind=slideBackground', { method: 'DELETE' });
      onPath('');
    } catch (e) {
      alertError(e);
    }
  };
  const Slider = ({ label, value, max, k }: { label: string; value: number; max: number; k: 'backgroundOpacityCover' | 'backgroundOpacityContent' }) => (
    <div>
      <div className="flex justify-between text-sm"><span className="text-slate-700">{label}</span><b>{Math.round(value * 100)}%</b></div>
      <input type="range" min={0} max={max} step={0.01} value={value} onChange={(e) => onOpacity({ [k]: Number(e.target.value) })} className="w-full accent-primary-700" />
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="section-title">ภาพพื้นหลังสไลด์ (โปร่งใส)</div>
      <p className="muted">เช่น ภาพอาคารโรงพยาบาล — แสดงชัดบนปกและจางบนสไลด์เนื้อหา ไม่รบกวนการอ่านกราฟ/ตาราง (แนะนำภาพแนวนอน ≥ 1920 px)</p>
      <div className="grid gap-5 lg:grid-cols-[420px_1fr]">
        <div className="relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-white">
          {path ? (
            <>
              <img src={fileUrl(path)} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: cover }} />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(255,255,255,.92) 0%, rgba(255,255,255,.75) 38%, rgba(255,255,255,0) 75%)' }} />
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-primary-800">ตัวอย่างปกสไลด์</div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">ยังไม่มีภาพพื้นหลัง</div>
          )}
        </div>
        <div className="space-y-4">
          <div className="flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => ref.current?.click()}><Upload size={14} /> {path ? 'เปลี่ยนภาพ' : 'อัปโหลดภาพพื้นหลัง'}</button>
            {path && <button className="btn-danger btn-sm" onClick={remove}><Trash2 size={14} /> ลบภาพ</button>}
            <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
          </div>
          <Slider label="ความเข้มบนปกสไลด์" value={cover} max={1} k="backgroundOpacityCover" />
          <Slider label="ความเข้มบนสไลด์เนื้อหา" value={content} max={0.4} k="backgroundOpacityContent" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Certification
function CertTab({ settings }: { settings: AppSettings }) {
  const s = useSection('certification', settings.certification);
  const v = s.value;
  const setLevel = (i: number, patch: Partial<(typeof v.levels)[number]>) => s.set({ levels: v.levels.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  return (
    <section className="card card-pad space-y-6">
      <div>
        <div className="section-title">เกณฑ์แปลผลระดับการรับรอง</div>
        <p className="muted">ระบบตรวจจากระดับสูงสุดลงมา (เพชร → ทอง → เงิน → ไม่ผ่าน) ตามคะแนนรวม คะแนนจำเป็น และ CTAM+</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="table-head"><tr><th>ระดับ</th><th>คะแนนรวมขั้นต่ำ</th><th>ต้องผ่านคะแนนจำเป็นครบ</th><th>ต้องผ่าน CTAM+</th><th>สี</th><th /></tr></thead>
            <tbody>
              {v.levels.map((l, i) => (
                <tr key={i} className="table-row">
                  <td><input className="input" value={l.name} onChange={(e) => setLevel(i, { name: e.target.value })} /></td>
                  <td><input type="number" className="input" value={l.minScore} onChange={(e) => setLevel(i, { minScore: Number(e.target.value) })} /></td>
                  <td className="text-center"><input type="checkbox" className="h-4 w-4 accent-primary-700" checked={l.requireEssential} onChange={(e) => setLevel(i, { requireEssential: e.target.checked })} /></td>
                  <td className="text-center"><input type="checkbox" className="h-4 w-4 accent-primary-700" checked={l.requireCtam} onChange={(e) => setLevel(i, { requireCtam: e.target.checked })} /></td>
                  <td><input type="color" className="h-9 w-14 rounded border" value={l.color} onChange={(e) => setLevel(i, { color: e.target.value })} /></td>
                  <td><button className="btn-danger btn-sm" onClick={() => s.set({ levels: v.levels.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn-outline btn-sm mt-3" onClick={() => s.set({ levels: [...v.levels, { key: `lv${Date.now()}`, name: 'ระดับใหม่', minScore: 500, requireEssential: false, requireCtam: false, color: '#64748b' }] })}><Plus size={14} /> เพิ่มระดับ</button>
      </div>
      <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 md:grid-cols-4">
        <div className="md:col-span-4 section-title">ผลการประเมิน CTAM+ (ความมั่นคงปลอดภัยไซเบอร์)</div>
        <div className="md:col-span-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
          <span className={v.ctam.passed ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>
            {v.ctam.passed ? 'ผ่าน' : 'ยังไม่ผ่าน'} ({v.ctam.passedItems}/{v.ctam.totalItems} ประเด็น)
          </span>
          <span className="text-slate-500">คำนวณอัตโนมัติจากผลประเมินรายประเด็น</span>
          <a href="/ctam" className="btn-outline btn-sm ml-auto">ไปหน้าแบบประเมิน CTAM+</a>
        </div>
        <Field label="หมายเหตุ"><input className="input" value={v.ctam.note} onChange={(e) => s.set({ ctam: { ...v.ctam, note: e.target.value } })} /></Field>
      </div>
      <div>
        <div className="section-title">AI Transformation Maturity (ด้านที่ 5)</div>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          {v.aiBands.map((b, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex gap-2"><input className="input py-1" value={b.name} onChange={(e) => s.set({ aiBands: v.aiBands.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></div>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                คะแนน <input type="number" className="input w-20 py-1" value={b.min} onChange={(e) => s.set({ aiBands: v.aiBands.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)) })} />
                – <input type="number" className="input w-20 py-1" value={b.max} onChange={(e) => s.set({ aiBands: v.aiBands.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)) })} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{b.meaning}</div>
            </div>
          ))}
        </div>
      </div>
      <SaveBar onSave={() => s.save()} saving={s.saving} />
    </section>
  );
}

// ---------------------------------------------------------------- Criteria management
function CriteriaTab({ settings, pillars, groups, criteria }: { settings: AppSettings; pillars: Array<{ code: string; name: string }>; groups: Array<{ code: string; name: string; pillarCode: string }>; criteria: CriteriaRow[] }) {
  const router = useRouter();
  const [url, setUrl] = useState(settings.criteriaSource.sheetUrl);
  const [gids, setGids] = useState(settings.criteriaSource.gids);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const jsonRef = useRef<HTMLInputElement>(null);

  const runImport = async (body: Record<string, unknown>, label: string) => {
    const p = progress(`กำลังตรวจสอบเกณฑ์ (${label})`);
    try {
      const pre = await api<{ preview: { pillars: number; criteria: number; choices: number; fullScore: number; essentialScore: number } }>('/api/criteria/import', { method: 'POST', json: { ...body, dryRun: true } });
      p.close();
      const v = pre.preview;
      const ok = await swal.fire({
        icon: 'question',
        title: 'นำเข้า/อัปเดตเกณฑ์?',
        html: `พบ <b>${v.pillars}</b> ด้าน • <b>${v.criteria}</b> ข้อ • ${v.choices} ตัวเลือก<br/>คะแนนเต็ม ${v.fullScore} • คะแนนจำเป็น ${v.essentialScore}<br/><small>อัปเดตตามรหัสข้อ — ผลประเมินและหลักฐานเดิมไม่หาย / ข้อที่ไม่มีในชุดใหม่จะถูกปิดใช้งาน</small>`,
        showCancelButton: true,
        confirmButtonText: 'นำเข้า',
      });
      if (!ok.isConfirmed) return;
      const p2 = progress('กำลังนำเข้าเกณฑ์...');
      const r = await api<{ result: { criteriaAdded: number; criteriaUpdated: number; criteriaDeactivated: number } }>('/api/criteria/import', { method: 'POST', json: body });
      p2.close();
      await swal.fire({ icon: 'success', title: 'นำเข้าสำเร็จ', html: `เพิ่มใหม่ ${r.result.criteriaAdded} • อัปเดต ${r.result.criteriaUpdated} • ปิดใช้งาน ${r.result.criteriaDeactivated} ข้อ` });
      router.refresh();
    } catch (e) {
      p.close();
      alertError(e, 'นำเข้าไม่สำเร็จ');
    }
  };

  const onJson = async (f: File) => {
    try {
      const bundle = JSON.parse(await f.text());
      await runImport({ source: 'json', bundle }, f.name);
    } catch (e) {
      alertError(e, 'อ่านไฟล์ JSON ไม่สำเร็จ');
    }
  };

  const toggleActive = async (r: CriteriaRow) => {
    try {
      await api(`/api/criteria/${r.id}`, { method: 'PATCH', json: { isActive: !r.isActive } });
      toast(r.isActive ? `ปิดใช้งานข้อ ${r.code}` : `เปิดใช้งานข้อ ${r.code}`);
      router.refresh();
    } catch (e) {
      alertError(e);
    }
  };
  const remove = async (r: CriteriaRow) => {
    if (!(await confirm({ title: `ลบเกณฑ์ ${r.code}?`, html: 'ผลประเมินและรูปหลักฐานของข้อนี้จะถูกลบถาวร', danger: true, confirmText: 'ลบเกณฑ์' }))) return;
    try {
      await api(`/api/criteria/${r.id}`, { method: 'DELETE' });
      toast('ลบแล้ว');
      router.refresh();
    } catch (e) {
      alertError(e);
    }
  };

  const list = criteria.filter((c) => !q || c.code.includes(q) || c.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-5">
      <section className="card card-pad space-y-4">
        <div className="flex items-center gap-2 section-title"><CloudDownload size={18} /> นำเข้า / อัปเดตเกณฑ์จาก Google Sheet</div>
        <p className="muted">
          รองรับโครงสร้างชีตเกณฑ์ สธ. (ชีตรายด้าน 5 ชีต + ชีต &quot;02_เกณฑ์รายข้อ&quot;) — Google Sheet ต้องเปิดสิทธิ์ &quot;ทุกคนที่มีลิงก์ดูได้&quot;
          {settings.criteriaSource.lastImportedAt && <> • นำเข้าล่าสุด {thaiDateTime(settings.criteriaSource.lastImportedAt)}</>}
        </p>
        <Field label="ลิงก์ Google Sheet"><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        <details className="rounded-xl border border-slate-200 p-3 text-sm">
          <summary className="cursor-pointer text-slate-600">gid ของแต่ละชีต (ขั้นสูง)</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {Object.keys(gids.pillars).map((k) => (
              <Field key={k} label={`ชีตด้านที่ ${k}`}><input className="input" value={gids.pillars[k]} onChange={(e) => setGids({ ...gids, pillars: { ...gids.pillars, [k]: e.target.value } })} /></Field>
            ))}
            <Field label="ชีต 02_เกณฑ์รายข้อ"><input className="input" value={gids.items} onChange={(e) => setGids({ ...gids, items: e.target.value })} /></Field>
          </div>
        </details>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => runImport({ source: 'sheet', url, gids }, 'Google Sheet')}><CloudDownload size={16} /> ดึงเกณฑ์ล่าสุดจาก Google Sheet</button>
          <button className="btn-outline" onClick={() => jsonRef.current?.click()}><Upload size={16} /> นำเข้าไฟล์ JSON</button>
          <a className="btn-outline" href="/api/criteria/export"><Download size={16} /> ส่งออกเกณฑ์ (JSON)</a>
          <button className="btn-ghost" onClick={() => runImport({ source: 'default' }, 'ชุดเริ่มต้น 2570')}><Rocket size={16} /> คืนค่าเกณฑ์ชุดเริ่มต้น 2570</button>
          <input ref={jsonRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onJson(f); e.target.value = ''; }} />
        </div>
      </section>

      <section className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="section-title">รายการเกณฑ์ ({criteria.length} ข้อ)</div>
          <input className="input ml-auto w-64" placeholder="ค้นหารหัส/ชื่อข้อ" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={16} /> เพิ่มเกณฑ์ใหม่</button>
        </div>
        {editing !== null && (
          <CriterionDefEditor
            id={editing === 'new' ? null : editing}
            pillars={pillars}
            groups={groups}
            onClose={(changed) => { setEditing(null); if (changed) router.refresh(); }}
          />
        )}
        <div className="thin-scroll max-h-[560px] overflow-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[760px]">
            <thead className="table-head sticky top-0"><tr><th className="w-24">รหัส</th><th>ชื่อข้อ</th><th className="w-28">ประเภท</th><th className="w-28 !text-center">เต็ม/จำเป็น</th><th className="w-24 !text-center">สถานะ</th><th className="w-48" /></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={cn('table-row', !r.isActive && 'opacity-50')}>
                  <td className="font-semibold text-primary-800">{r.code}{r.isCustom && <div className="text-[10px] font-normal text-indigo-600">เพิ่มเอง</div>}</td>
                  <td className="text-sm"><div className="line-clamp-2">{r.title}</div></td>
                  <td className="text-xs text-slate-500">{CHOICE_TYPE_LABEL[r.choiceType]}</td>
                  <td className="text-center">{r.fullScore} / {r.essentialScore}</td>
                  <td className="text-center text-xs">{r.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1">
                      <button className="btn-outline btn-sm" onClick={() => setEditing(r.id)}><Pencil size={13} /> แก้ไข</button>
                      <button className="btn-ghost btn-sm" onClick={() => toggleActive(r)}>{r.isActive ? 'ปิด' : 'เปิด'}</button>
                      {r.isCustom && <button className="btn-danger btn-sm" onClick={() => remove(r)}><Trash2 size={13} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- Database
function DbTab({ db }: { db: { host: string; port: number; database: string; user: string; connectionLimit: number } }) {
  const [cfg, setCfg] = useState({ ...db, password: '' });
  const [info, setInfo] = useState<string>('');
  const set = (k: keyof typeof cfg, v: string | number) => setCfg((c) => ({ ...c, [k]: v }));
  const test = async () => {
    try {
      const r = await api<{ version: string; databaseExists: boolean; tables: number }>('/api/setup', { method: 'POST', json: { action: 'test', config: cfg } });
      setInfo(`เชื่อมต่อสำเร็จ • ${r.version} • ฐานข้อมูล${r.databaseExists ? `มีอยู่ (${r.tables} ตาราง)` : 'ยังไม่ถูกสร้าง'}`);
      toast('เชื่อมต่อสำเร็จ');
    } catch (e) {
      setInfo('');
      alertError(e, 'เชื่อมต่อไม่สำเร็จ');
    }
  };
  const save = async () => {
    if (!(await confirm({ title: 'บันทึกค่าการเชื่อมต่อฐานข้อมูล?', text: 'ระบบจะเชื่อมต่อฐานข้อมูลใหม่ทันที — ควรทดสอบการเชื่อมต่อก่อน', icon: 'warning' }))) return;
    try {
      await api('/api/setup', { method: 'POST', json: { action: 'save', config: cfg } });
      toast('บันทึกแล้ว');
      window.location.reload();
    } catch (e) {
      alertError(e);
    }
  };
  const install = async () => {
    if (!(await confirm({ title: 'ตรวจสอบ/สร้างตารางที่ขาด?', text: 'สร้างตารางที่ยังไม่มี และนำเข้าเกณฑ์ชุดเริ่มต้นแบบ upsert (ข้อมูลเดิมไม่หาย)' }))) return;
    const p = progress('กำลังตรวจสอบโครงสร้างฐานข้อมูล');
    try {
      await api('/api/setup', { method: 'POST', json: { action: 'install' } });
      p.close();
      toast('เรียบร้อย');
    } catch (e) {
      p.close();
      alertError(e);
    }
  };
  return (
    <section className="card card-pad space-y-5">
      <div>
        <div className="section-title">การเชื่อมต่อฐานข้อมูล MariaDB / MySQL</div>
        <p className="muted">ค่าที่บันทึกที่นี่เก็บใน storage/db-config.json และมีผลเหนือไฟล์ .env</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Host"><input className="input" value={cfg.host} onChange={(e) => set('host', e.target.value)} /></Field>
        <Field label="Port"><input type="number" className="input" value={cfg.port} onChange={(e) => set('port', Number(e.target.value))} /></Field>
        <Field label="Database"><input className="input" value={cfg.database} onChange={(e) => set('database', e.target.value)} /></Field>
        <Field label="User"><input className="input" value={cfg.user} onChange={(e) => set('user', e.target.value)} /></Field>
        <Field label="Password" hint="เว้นว่าง = ใช้รหัสผ่านเดิม"><input type="password" className="input" value={cfg.password} onChange={(e) => set('password', e.target.value)} /></Field>
        <Field label="Connection pool"><input type="number" className="input" value={cfg.connectionLimit} onChange={(e) => set('connectionLimit', Number(e.target.value))} /></Field>
      </div>
      {info && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{info}</div>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" onClick={test}><PlugZap size={16} /> ทดสอบการเชื่อมต่อ</button>
        <button className="btn-outline" onClick={install}><Rocket size={16} /> ตรวจสอบ/สร้างตาราง</button>
        <button className="btn-primary ml-auto" onClick={save}><Save size={16} /> บันทึกค่าการเชื่อมต่อ</button>
      </div>
    </section>
  );
}
