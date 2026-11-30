'use client';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { FileDown, Printer, BookOpen, ZoomIn, ZoomOut, Settings2, Palette } from 'lucide-react';
import { summarize } from '@/lib/scoring';
import { buildDocBlocks, type DocOptions } from '@/components/doc/blocks';
import { PaginatedDocument } from '@/components/doc/Paginator';
import { DOC_TEMPLATES, getDocTemplate, type DocContext } from '@/components/doc/templates';
import { docThemeCss } from '@/components/doc/DocTheme';
import { effectiveDocColors, type AppSettings } from '@/lib/settings-schema';
import { exportPdf } from '@/lib/client/exporter';
import { alertError, progress, toast, confirm } from '@/lib/client/swal';
import type { CriterionFull, Pillar } from '@/lib/types';

export function DocumentStudio({
  settings, pillars, criteria, initialScope, initialCode,
}: {
  settings: AppSettings;
  pillars: Pillar[];
  criteria: CriterionFull[];
  initialScope: DocOptions['scope'];
  initialCode: string;
}) {
  const summary = useMemo(() => summarize(pillars, criteria, settings.certification), [pillars, criteria, settings.certification]);
  const [templateKey, setTemplateKey] = useState(settings.document.template);
  const [zoom, setZoom] = useState(0.8);
  const [pageCount, setPageCount] = useState(0);
  const [tocPages, setTocPages] = useState<Record<string, number>>({});
  const [opt, setOpt] = useState<DocOptions>(() => ({
    scope: initialScope,
    code: initialCode || (initialScope === 'pillar' ? pillars[0]?.code : criteria[0]?.code) || '',
    detail: 'full',
    statusFilter: 'all',
    includeCover: initialScope !== 'criterion',
    includeSummary: initialScope === 'all',
    includeToc: initialScope === 'all',
    newPagePerCriterion: true,
    onlyWithEvidence: false,
    includeChoices: settings.document.includeChoices,
    includeGuide: settings.document.includeGuide,
    imagesPerPage: settings.document.imagesPerPage,
  }));
  const set = <K extends keyof DocOptions>(k: K, v: DocOptions[K]) => setOpt((o) => ({ ...o, [k]: v }));

  const changeScope = (scope: DocOptions['scope']) =>
    setOpt((o) => ({
      ...o,
      scope,
      code: scope === 'pillar' ? pillars[0]?.code ?? '' : scope === 'criterion' ? criteria[0]?.code ?? '' : '',
      includeCover: scope !== 'criterion',
      includeSummary: scope === 'all',
      includeToc: scope === 'all',
    }));

  const template = getDocTemplate(templateKey);
  const pillar = pillars.find((p) => p.code === opt.code);
  const crit = criteria.find((c) => c.code === opt.code);
  const scopeLabel = opt.scope === 'pillar' && pillar ? `ด้านที่ ${pillar.code}: ${pillar.name}` : opt.scope === 'criterion' && crit ? `ข้อ ${crit.code}` : 'ฉบับรวมเล่ม 5 ด้าน';
  const docTitle =
    opt.scope === 'all'
      ? `เอกสารประกอบการประเมินโรงพยาบาลอัจฉริยะ ปีงบประมาณ ${settings.hospital.fiscalYear}`
      : opt.scope === 'pillar'
        ? `สรุปผลการประเมิน ${scopeLabel}`
        : `เอกสารหลักฐานประกอบการประเมิน ${scopeLabel}`;

  const docSettings = useMemo(() => ({ ...settings, document: { ...settings.document, template: templateKey } }), [settings, templateKey]);
  const ctx: DocContext = useMemo(
    () => ({ settings: docSettings, summary, docTitle, scopeLabel, generatedAt: new Date() }),
    [docSettings, summary, docTitle, scopeLabel],
  );

  const blocks = useMemo(
    () => buildDocBlocks({ settings: docSettings, pillars, criteria, summary, opt, tocPages }),
    [docSettings, pillars, criteria, summary, opt, tocPages],
  );

  const onLayout = useCallback(({ pageOf, total }: { pageOf: Record<string, number>; total: number }) => {
    setPageCount(total);
    setTocPages((prev) => (JSON.stringify(prev) === JSON.stringify(pageOf) ? prev : pageOf));
  }, []);

  const css = useMemo(() => docThemeCss(effectiveDocColors(settings), settings.document), [settings]);

  const doExport = async () => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-doc-page] > .doc-page'));
    if (!nodes.length) return;
    if (nodes.length > 120 && !(await confirm({ title: `ส่งออก ${nodes.length} หน้า?`, text: 'เอกสารมีจำนวนหน้ามาก อาจใช้เวลาหลายนาที แนะนำให้ส่งออกรายด้าน', confirmText: 'ส่งออกต่อ' }))) return;
    const p = progress('กำลังส่งออก PDF (A4)', `${nodes.length} หน้า • ฟอนต์ ${settings.document.font === 'custom' ? settings.document.customFontName : 'Sarabun'}`);
    try {
      const fname = `${settings.hospital.code}-SmartHospital${settings.hospital.fiscalYear}-${opt.scope === 'all' ? 'รวมเล่ม' : opt.scope === 'pillar' ? `ด้าน${opt.code}` : `ข้อ${opt.code}`}.pdf`;
      await exportPdf(nodes, { kind: 'a4', filename: fname, onProgress: (d, t) => p.update((d / t) * 100, `เรนเดอร์หน้า ${d} / ${t}`) });
      p.close();
      toast('ส่งออก PDF สำเร็จ');
    } catch (e) {
      p.close();
      alertError(e, 'ส่งออก PDF ไม่สำเร็จ');
    }
  };

  return (
    <div className="doc-root space-y-5">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <section className="no-print card card-pad">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><BookOpen /> ระบบจัดทำเอกสารประกอบการประเมิน (A4 / PDF)</h1>
            <p className="mt-1 text-sm text-slate-500">
              สร้างเอกสารรายข้อ สรุปรายด้าน หรือรวมเล่มทั้ง 5 ด้าน จากข้อมูลจริง ({summary.count} ข้อ | หลักฐาน {summary.evidenceCount} ภาพ) • ฟอนต์เอกสาร{' '}
              <b>{settings.document.font === 'custom' ? settings.document.customFontName : 'Sarabun (TH Sarabun New compatible)'}</b> • {pageCount} หน้า
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/settings?tab=document" className="btn-outline"><Settings2 size={17} /> ตั้งค่าเอกสาร</Link>
            <button className="btn-outline" onClick={() => window.print()}><Printer size={17} /> พิมพ์</button>
            <button className="btn-primary" onClick={doExport}><FileDown size={17} /> ส่งออก PDF (A4)</button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="label">ขอบเขตเอกสาร</label>
            <select className="input" value={opt.scope} onChange={(e) => changeScope(e.target.value as DocOptions['scope'])}>
              <option value="all">รวมเล่มทั้ง 5 ด้าน</option>
              <option value="pillar">สรุปรายด้าน</option>
              <option value="criterion">เอกสารรายข้อ</option>
            </select>
          </div>
          {opt.scope === 'pillar' && (
            <div>
              <label className="label">ด้าน</label>
              <select className="input" value={opt.code} onChange={(e) => set('code', e.target.value)}>
                {pillars.map((p) => <option key={p.code} value={p.code}>ด้านที่ {p.code}: {p.name}</option>)}
              </select>
            </div>
          )}
          {opt.scope === 'criterion' && (
            <div className="md:col-span-2">
              <label className="label">ข้อเกณฑ์</label>
              <select className="input" value={opt.code} onChange={(e) => set('code', e.target.value)}>
                {criteria.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.title.slice(0, 90)}</option>)}
              </select>
            </div>
          )}
          {opt.scope !== 'criterion' && (
            <>
              <div>
                <label className="label">รายละเอียด</label>
                <select className="input" value={opt.detail} onChange={(e) => set('detail', e.target.value as DocOptions['detail'])}>
                  <option value="full">สรุป + รายละเอียดทุกข้อ (พร้อมภาพหลักฐาน)</option>
                  <option value="summary">เฉพาะสรุปรายด้าน (ตาราง)</option>
                </select>
              </div>
              <div>
                <label className="label">ขอบเขตข้อ</label>
                <select className="input" value={opt.statusFilter} onChange={(e) => set('statusFilter', e.target.value as DocOptions['statusFilter'])}>
                  <option value="all">ทุกข้อ</option>
                  <option value="passed">เฉพาะข้อที่ผ่าน</option>
                  <option value="not_passed">เฉพาะข้อที่ยังไม่ผ่าน</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className="label flex items-center gap-1"><Palette size={14} /> รูปแบบเอกสาร (Template)</label>
            <select className="input" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
              {DOC_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">จำนวนรูปต่อหน้า</label>
            <select className="input" value={opt.imagesPerPage} onChange={(e) => set('imagesPerPage', Number(e.target.value) as 1 | 2 | 3 | 4)}>
              <option value={1}>1 รูป / หน้า (เต็มหน้า)</option><option value={2}>2 รูป / หน้า</option><option value={3}>3 รูป / หน้า</option><option value={4}>4 รูป / หน้า (2×2)</option>
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
          {([
            ['includeCover', 'หน้าปก'],
            ...(opt.scope === 'all' ? [['includeSummary', 'สรุปผล (Executive Summary)'], ['includeToc', 'สารบัญ']] : []),
            ['newPagePerCriterion', 'ขึ้นหน้าใหม่ทุกข้อ'],
            ['includeChoices', 'ตารางตัวเลือกที่เลือก'],
            ['includeGuide', 'แนวทางหลักฐาน'],
            ['onlyWithEvidence', 'เฉพาะข้อที่มีหลักฐาน'],
          ] as Array<[keyof DocOptions, string]>).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={!!opt[k]} onChange={(e) => set(k, e.target.checked as never)} /> {label}
            </label>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}><ZoomOut size={16} /></button>
            <span className="w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}><ZoomIn size={16} /></button>
          </div>
        </div>
      </section>

      <section className="print-area overflow-x-auto rounded-2xl bg-slate-200/70 py-8">
        <PaginatedDocument blocks={blocks} ctx={ctx} template={template} zoom={zoom} onLayout={onLayout} />
      </section>
    </div>
  );
}
