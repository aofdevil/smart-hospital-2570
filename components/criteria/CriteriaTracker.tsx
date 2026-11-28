'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Download, Filter, Plus, RotateCcw, Search, Paperclip, ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusBadge, EssentialBadge } from '@/components/ui/badges';
import { cn, num, thaiDateTime } from '@/lib/format';
import { CHOICE_TYPE_LABEL, STATUS_LABEL, STATUS_ORDER, type AssessmentStatus, type ChoiceType } from '@/lib/types';

export interface TrackerRow {
  id: number; code: string; pillarCode: string; groupCode: string; groupName: string; title: string; choiceType: ChoiceType;
  fullScore: number; essentialScore: number; status: AssessmentStatus; score: number; essentialEarned: number; evidence: number;
  responsible: string; priority: string; quarter: string; updatedAt: string | null; isCustom: boolean;
}

const PRIORITY: Record<string, { label: string; cls: string }> = {
  P0: { label: 'P0 วิกฤต', cls: 'border-red-200 bg-red-50 text-red-700' },
  P1: { label: 'P1 สูงมาก', cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  P2: { label: 'P2 สูง', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  P3: { label: 'P3 ปกติ', cls: 'border-slate-200 bg-slate-50 text-slate-600' },
};

/** แปลงรหัส 1.10.2 → เรียงตามตัวเลขได้ถูกต้อง */
const codeKey = (c: string) => c.split('.').map((x) => x.padStart(4, '0')).join('.');

export function CriteriaTracker({
  rows, pillars, groups, initial,
}: {
  rows: TrackerRow[];
  pillars: Array<{ code: string; name: string }>;
  groups: Array<{ code: string; name: string; pillarCode: string }>;
  initial: { pillar: string; status: string; q: string; essential: string };
}) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q);
  const [pillar, setPillar] = useState(initial.pillar);
  const [group, setGroup] = useState('');
  const [status, setStatus] = useState(initial.status);
  const [essential, setEssential] = useState(initial.essential);
  const [evidence, setEvidence] = useState('');
  const [priority, setPriority] = useState('');
  const [quarter, setQuarter] = useState('');
  const [sort, setSort] = useState('code');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out = rows.filter((r) =>
      (!pillar || r.pillarCode === pillar) &&
      (!group || r.groupCode === group) &&
      (!status || (status === 'not_passed' ? r.status !== 'passed' : r.status === status)) &&
      (!essential || (essential === 'yes' ? r.essentialScore > 0 : essential === 'pending' ? r.essentialScore > 0 && r.essentialEarned < r.essentialScore : r.essentialScore === 0)) &&
      (!evidence || (evidence === 'yes' ? r.evidence > 0 : r.evidence === 0)) &&
      (!priority || r.priority === priority) &&
      (!quarter || r.quarter === quarter) &&
      (!s || r.code.includes(s) || r.title.toLowerCase().includes(s) || r.responsible.toLowerCase().includes(s) || r.groupName.toLowerCase().includes(s)),
    );
    const sorters: Record<string, (a: TrackerRow, b: TrackerRow) => number> = {
      code: (a, b) => codeKey(a.code).localeCompare(codeKey(b.code)),
      score: (a, b) => b.fullScore - a.fullScore,
      essential: (a, b) => b.essentialScore - b.essentialEarned - (a.essentialScore - a.essentialEarned),
      updated: (a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
      status: (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
    };
    return out.sort(sorters[sort]);
  }, [rows, q, pillar, group, status, essential, evidence, priority, quarter, sort]);

  useEffect(() => setPage(1), [q, pillar, group, status, essential, evidence, priority, quarter, pageSize]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const view = filtered.slice((page - 1) * pageSize, page * pageSize);
  const sumScore = filtered.reduce((s, r) => s + r.score, 0);
  const sumFull = filtered.reduce((s, r) => s + r.fullScore, 0);
  const sumEss = filtered.reduce((s, r) => s + r.essentialEarned, 0);
  const sumEssFull = filtered.reduce((s, r) => s + r.essentialScore, 0);

  const reset = () => { setQ(''); setPillar(''); setGroup(''); setStatus(''); setEssential(''); setEvidence(''); setPriority(''); setQuarter(''); };

  const exportCsv = () => {
    const head = ['รหัสข้อ', 'ด้าน', 'หมวด', 'หัวข้อ', 'ประเภท', 'คะแนนเต็ม', 'คะแนนจำเป็น', 'คะแนนที่ได้', 'จำเป็นที่ได้', 'สถานะ', 'หลักฐาน(ไฟล์)', 'ผู้รับผิดชอบ', 'ความเร่งด่วน', 'ไตรมาส', 'อัปเดตล่าสุด'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = filtered.map((r) => [r.code, r.pillarCode, `${r.groupCode} ${r.groupName}`, r.title, r.choiceType, r.fullScore, r.essentialScore, r.score, r.essentialEarned, STATUS_LABEL[r.status], r.evidence, r.responsible, r.priority, r.quarter, r.updatedAt ?? ''].map(esc).join(','));
    const blob = new Blob(['﻿' + [head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `smart-hospital-tracker-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const groupOptions = groups.filter((g) => !pillar || g.pillarCode === pillar);

  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <h1 className="text-2xl font-semibold text-primary-900">Master Tracker เกณฑ์โรงพยาบาลอัจฉริยะ ({rows.length} ข้อ)</h1>
        <p className="mt-1 text-sm text-slate-500">
          คลิกที่ข้อเกณฑ์เพื่อ <b>ประเมิน / บันทึกผลการดำเนินงาน / แนบรูปหลักฐาน</b> — เลือกตัวเลือกตามกติกา สธ. (Y/N, multiple, many_select, one_select, two_select) ระบบคำนวณคะแนนอัตโนมัติ
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={exportCsv} className="btn-outline"><Download size={17} /> ส่งออก Excel (CSV)</button>
          <Link href="/settings?tab=criteria" className="btn-primary"><Plus size={17} /> เพิ่ม / จัดการเกณฑ์</Link>
        </div>
      </section>

      <section className="card card-pad">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium text-slate-700"><Filter size={17} /> ค้นหาและคัดกรองเกณฑ์</div>
          <button onClick={reset} className="flex items-center gap-1 text-sm text-primary-700 hover:underline"><RotateCcw size={14} /> ล้างตัวกรองทั้งหมด</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="ค้นหารหัสข้อ, ชื่อเกณฑ์, ผู้รับผิดชอบ..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input" value={pillar} onChange={(e) => { setPillar(e.target.value); setGroup(''); }}>
            <option value="">ทุกด้านการประเมิน (5 ด้าน)</option>
            {pillars.map((p) => <option key={p.code} value={p.code}>ด้านที่ {p.code}: {p.name}</option>)}
          </select>
          <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">ทุกหมวด ({groupOptions.length})</option>
            {groupOptions.map((g) => <option key={g.code} value={g.code}>{g.code} {g.name.slice(0, 60)}</option>)}
          </select>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">ทุกสถานะ</option>
            <option value="not_passed">ยังไม่ผ่าน (ทั้งหมด)</option>
            {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <select className="input" value={essential} onChange={(e) => setEssential(e.target.value)}>
            <option value="">ประเภทเกณฑ์ (จำเป็น/เสริม)</option>
            <option value="yes">ข้อจำเป็น</option>
            <option value="pending">ข้อจำเป็นที่ยังไม่ผ่าน</option>
            <option value="no">ข้อเสริม</option>
          </select>
          <select className="input" value={evidence} onChange={(e) => setEvidence(e.target.value)}>
            <option value="">สถานะการแนบไฟล์หลักฐาน</option>
            <option value="yes">มีหลักฐานแล้ว</option>
            <option value="no">ยังไม่มีหลักฐาน</option>
          </select>
          <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">ทุกระดับความเร่งด่วน (P0–P3)</option>
            {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select className="input" value={quarter} onChange={(e) => setQuarter(e.target.value)}>
            <option value="">ทุกไตรมาส (Q1–Q4)</option>
            {['Q1', 'Q2', 'Q3', 'Q4'].map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
          <span>พบ <b>{filtered.length}</b> ข้อ</span>
          <span className="text-slate-300">|</span>
          <span>คะแนนที่ได้: <b className="text-primary-700">{num(sumScore)} / {num(sumFull)}</b></span>
          <span className="text-slate-300">|</span>
          <span>ผ่านจำเป็น: <b className="text-accent-700">{num(sumEss)} / {num(sumEssFull)}</b></span>
          <div className="ml-auto flex items-center gap-2">
            <span>เรียงตาม</span>
            <select className="input w-auto py-1.5" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="code">รหัสข้อ</option>
              <option value="status">สถานะ</option>
              <option value="essential">จำเป็นค้างมากสุด</option>
              <option value="score">คะแนนเต็มสูงสุด</option>
              <option value="updated">อัปเดตล่าสุด</option>
            </select>
            <span>แสดงต่อหน้า</span>
            <select className="input w-auto py-1.5" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
              {[25, 50, 100, 500].map((n) => <option key={n} value={n}>{n} รายการ</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="table-head">
              <tr>
                <th className="w-24">รหัสข้อ</th>
                <th className="w-32">ด้าน / กติกา</th>
                <th>หัวข้อประเด็นการประเมิน</th>
                <th className="w-28 !text-center">เต็ม / จำเป็น</th>
                <th className="w-24 !text-center">คะแนนจริง</th>
                <th className="w-32 !text-center">เกณฑ์จำเป็น</th>
                <th className="w-20 !text-center">หลักฐาน</th>
                <th className="w-28 !text-center">ความเร่งด่วน</th>
                <th className="w-32 !text-center">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.id} className="table-row cursor-pointer hover:bg-primary-50/50" onClick={() => router.push(`/criteria/${encodeURIComponent(r.code)}`)}>
                  <td className="font-semibold text-primary-800">
                    <Link href={`/criteria/${encodeURIComponent(r.code)}`} onClick={(e) => e.stopPropagation()}>{r.code}</Link>
                    {r.isCustom && <div className="text-[10px] font-normal text-indigo-600">เพิ่มเอง</div>}
                  </td>
                  <td className="text-slate-600">
                    ด้านที่ {r.pillarCode}{r.quarter && ` (${r.quarter})`}
                    <div className="text-xs font-medium text-primary-600">{CHOICE_TYPE_LABEL[r.choiceType]}</div>
                  </td>
                  <td>
                    <div className="line-clamp-2 font-medium text-slate-800">{r.title}</div>
                    <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">หมวด {r.groupCode}: {r.groupName}{r.responsible && ` • ${r.responsible}`}</div>
                  </td>
                  <td className="text-center"><b>{num(r.fullScore)}</b> / <span className="text-accent-700">{num(r.essentialScore)}</span></td>
                  <td className={cn('text-center text-base font-semibold', r.score > 0 ? 'text-primary-700' : 'text-slate-400')}>{num(r.score)}</td>
                  <td className="text-center"><EssentialBadge score={r.essentialScore} earned={r.essentialEarned} /></td>
                  <td className="text-center">
                    <span className={cn('inline-flex items-center gap-1 text-sm', r.evidence ? 'text-primary-700' : 'text-slate-400')}><Paperclip size={14} />{r.evidence}</span>
                  </td>
                  <td className="text-center">{r.priority ? <span className={cn('badge', PRIORITY[r.priority]?.cls)}>{PRIORITY[r.priority]?.label ?? r.priority}</span> : <span className="text-slate-300">—</span>}</td>
                  <td className="text-center">
                    <StatusBadge status={r.status} />
                    {r.updatedAt && <div className="mt-1 text-[11px] text-slate-400">{thaiDateTime(r.updatedAt)}</div>}
                  </td>
                </tr>
              ))}
              {view.length === 0 && (
                <tr><td colSpan={9} className="p-10 text-center text-slate-500">ไม่พบข้อเกณฑ์ตามเงื่อนไข</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
          <span>หน้า {page} / {pages}</span>
          <div className="flex gap-2">
            <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={14} /> ก่อนหน้า</button>
            <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>ถัดไป <ChevronRight size={14} /></button>
          </div>
        </div>
      </section>
    </div>
  );
}
