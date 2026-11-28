'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList,
} from 'recharts';
import {
  ClipboardList, ShieldAlert, BookOpen, Presentation, TrendingUp, Target, Gem, Cpu, FileImage, ArrowRight, Paperclip, Search, History,
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { StatusBadge, EssentialBadge, Progress, STATUS_HEX } from '@/components/ui/badges';
import { HospitalLogo } from '@/components/ui/Logo';
import { cn, num, thaiDateTime } from '@/lib/format';
import { STATUS_LABEL, STATUS_ORDER, type AssessmentStatus } from '@/lib/types';
import type { HospitalSettings, CertificationSettings } from '@/lib/settings-schema';
import type { StatusCounts } from '@/lib/scoring';

interface Item {
  id: number; code: string; title: string; status: AssessmentStatus; score: number; fullScore: number;
  essentialScore: number; essentialEarned: number; evidence: number; responsible: string;
}
export interface DashData {
  hospital: HospitalSettings;
  ctam: CertificationSettings['ctam'];
  overall: {
    count: number; fullScore: number; score: number; essentialScore: number; essentialEarned: number; essentialCount: number; essentialPassed: number;
    status: StatusCounts; passPercent: number; scorePercent: number; evidenceCount: number; withEvidence: number;
    level: { key: string; name: string; color: string; passed: boolean; next?: { name: string; gap: number; missing: string[] } };
    ai: { score: number; band: string; meaning: string };
  };
  pillars: Array<{
    id: number; code: string; name: string; nameEn: string; color: string; count: number; fullScore: number; score: number;
    essentialScore: number; essentialEarned: number; essentialCount: number; essentialPassed: number; status: StatusCounts;
    passPercent: number; scorePercent: number; evidenceCount: number; withEvidence: number; notPassed: Item[];
  }>;
  activity: Array<{ id: number; code: string; title: string; action: string; detail: string; at: string }>;
}

const ACTION_LABEL: Record<string, string> = {
  assess: 'บันทึกผลประเมิน', upload: 'แนบหลักฐาน', delete_evidence: 'ลบหลักฐาน', install: 'ติดตั้งระบบ', import: 'นำเข้าเกณฑ์',
  restore: 'กู้คืนข้อมูล', criterion: 'แก้ไขเกณฑ์', settings: 'แก้ไขการตั้งค่า',
};

export function DashboardView({ data }: { data: DashData }) {
  const t = useTheme();
  const { overall: o, hospital: h } = data;
  const [tab, setTab] = useState(data.pillars[0]?.code ?? '1');
  const [onlyEssential, setOnlyEssential] = useState(false);
  const [q, setQ] = useState('');

  const barData = data.pillars.map((p) => ({
    name: `ด้านที่ ${p.code}`, full: p.fullScore, score: p.score, essential: p.essentialScore, essentialEarned: p.essentialEarned,
  }));
  const radarData = data.pillars.map((p) => ({
    name: `ด้านที่ ${p.code}`,
    score: p.scorePercent,
    pass: p.passPercent,
    essential: p.fullScore ? Math.round((p.essentialScore / p.fullScore) * 100) : 0,
  }));
  const statusData = data.pillars.map((p) => ({ name: `ด้านที่ ${p.code}`, ...p.status }));
  const donut = STATUS_ORDER.map((s) => ({ key: s, name: STATUS_LABEL[s], value: o.status[s] })).filter((x) => x.value > 0);

  const current = data.pillars.find((p) => p.code === tab) ?? data.pillars[0];
  const list = useMemo(() => {
    let l = current?.notPassed ?? [];
    if (onlyEssential) l = l.filter((x) => x.essentialScore > 0);
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      l = l.filter((x) => x.code.includes(s) || x.title.toLowerCase().includes(s) || x.responsible.toLowerCase().includes(s));
    }
    return [...l].sort((a, b) => Number(b.essentialScore > 0) - Number(a.essentialScore > 0));
  }, [current, onlyEssential, q]);

  const assessed = o.count - o.status.not_started;

  return (
    <div className="space-y-6">
      {/* ===== Hero ===== */}
      <section className="card card-pad grid gap-6 xl:grid-cols-[1fr_440px]">
        <div>
          <div className="flex flex-wrap gap-2">
            <span className="badge border-primary-200 bg-primary-50 px-3 py-1 text-sm text-primary-700">เกณฑ์กระทรวงสาธารณสุข ปีงบประมาณ พ.ศ. {h.fiscalYear}</span>
            <span className="badge border-primary-200 bg-primary-50 px-3 py-1 text-sm text-primary-700">รหัสหน่วยบริการ {h.code}</span>
            <span className="badge border-amber-200 bg-amber-50 px-3 py-1 text-sm text-amber-700">ประเมินแล้ว {assessed}/{o.count} ข้อ • มีหลักฐาน {o.withEvidence} ข้อ</span>
          </div>
          <h1 className="mt-4 text-2xl font-semibold leading-snug text-primary-900 md:text-3xl">
            ระบบบริหารจัดการและเก็บข้อมูลโรงพยาบาลอัจฉริยะ — {h.nameTh}
          </h1>
          <p className="mt-3 leading-relaxed text-slate-600">
            อ้างอิงเกณฑ์มาตรฐาน สธ. ปีงบประมาณ {h.fiscalYear} ครบทั้ง 5 ด้าน {o.count} ข้อ (คะแนนเต็ม {num(o.fullScore)} | คะแนนจำเป็น {num(o.essentialScore)})
            คำนวณคะแนนจากผลการประเมินจริงและหลักฐานที่แนบโดยผู้รับผิดชอบ เชื่อมโยงสดกับ <b>เอกสารประกอบการประเมิน (A4)</b> และ <b>สไลด์นำเสนอ 16:9</b>
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/criteria" className="btn-primary"><ClipboardList size={18} /> ประเมินเกณฑ์ & แนบหลักฐาน ({o.count} ข้อ)</Link>
            <Link href="/essentials" className="btn-accent"><ShieldAlert size={18} /> War Room ข้อจำเป็น ({o.essentialCount - o.essentialPassed} ข้อรอปิด)</Link>
            <Link href="/documents" className="btn-outline"><BookOpen size={18} /> เอกสาร & PDF</Link>
            <Link href="/slides" className="btn-mint"><Presentation size={18} /> สไลด์นำเสนอ 16:9</Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-primary-200 bg-primary-50/60">
          <div className="flex items-center gap-3 bg-primary-800 px-4 py-3 text-white">
            <HospitalLogo path={h.logoPath} size={40} />
            {h.secondaryLogoPath && <HospitalLogo path={h.secondaryLogoPath} size={40} />}
            <div className="ml-auto text-right">
              <div className="text-sm font-semibold">SMART HOSPITAL FY {h.fiscalYear}</div>
              <div className="text-xs text-white/75">HCODE: {h.code} • LIVE DATABASE</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4">
            <MiniStat label="คะแนนรวมจริง" value={`${num(o.score)} / ${num(o.fullScore)}`} tone="primary" />
            <MiniStat label={`เกณฑ์จำเป็น ${o.essentialCount} ข้อ`} value={`${num(o.essentialEarned)} / ${num(o.essentialScore)}`} tone="accent" />
            <MiniStat label="ความปลอดภัยไซเบอร์" value={`CTAM+ ${data.ctam.passed ? 'ผ่าน' : 'ไม่ผ่าน'} (${data.ctam.passedItems}/${data.ctam.totalItems})`} tone={data.ctam.passed ? 'primary' : 'red'} />
            <MiniStat label="AI Maturity" value={`${num(o.ai.score)} (${o.ai.band})`} tone="amber" />
          </div>
        </div>
      </section>

      {/* ===== KPI ===== */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={<TrendingUp size={18} />} title="คะแนนรวมจริงปัจจุบัน" value={num(o.score)} suffix={`/ ${num(o.fullScore)} คะแนน`}>
          <Progress value={o.scorePercent} className="mt-3" />
          <div className="mt-2 text-xs text-slate-500">
            {o.level.next ? `เกณฑ์${o.level.next.name} ≥ ${num(o.level.next.gap + o.score)} คะแนน (ขาดอีก ${num(o.level.next.gap)})` : 'ผ่านระดับสูงสุดแล้ว'}
          </div>
        </Kpi>
        <Kpi icon={<Target size={18} />} title="ข้อจำเป็น (All-or-Nothing)" value={num(o.essentialEarned)} suffix={`/ ${num(o.essentialScore)} คะแนน`} tone="accent">
          <Progress value={o.essentialScore ? (o.essentialEarned / o.essentialScore) * 100 : 0} className="mt-3" color="rgb(var(--accent-500))" />
          <div className="mt-2 text-xs text-slate-500">ผ่านแล้ว {o.essentialPassed} / {o.essentialCount} ข้อ (เหลือ {o.essentialCount - o.essentialPassed} ข้อ)</div>
        </Kpi>
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div className="text-sm font-medium text-slate-600">ระดับการรับรอง (สด)</div>
            <span className="rounded-xl border-2 p-1.5" style={{ borderColor: o.level.color, color: o.level.color }}><Gem size={26} /></span>
          </div>
          <div className="mt-1 text-2xl font-semibold" style={{ color: o.level.color }}>{o.level.name}</div>
          {o.level.next && (
            <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
              <li className="font-medium text-slate-600">เป้าหมายถัดไป: {o.level.next.name}</li>
              {o.level.next.missing.map((m) => <li key={m}>• {m}</li>)}
            </ul>
          )}
        </div>
        <Kpi icon={<ClipboardList size={18} />} title="ผ่านเกณฑ์รายข้อ" value={String(o.status.passed)} suffix={`/ ${o.count} ข้อ (${o.passPercent}%)`}>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
            {STATUS_ORDER.map((s) => (
              <div key={s} style={{ width: `${(o.status[s] / Math.max(1, o.count)) * 100}%`, background: STATUS_HEX[s] }} title={`${STATUS_LABEL[s]} ${o.status[s]}`} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>ไม่ผ่าน {o.status.failed}</span><span>กำลังทำ {o.status.in_progress}</span><span>รอตรวจ {o.status.pending_review}</span><span>ยังไม่เริ่ม {o.status.not_started}</span>
          </div>
        </Kpi>
        <Kpi icon={<FileImage size={18} />} title="หลักฐานที่แนบ" value={String(o.evidenceCount)} suffix="ไฟล์ภาพ">
          <Progress value={(o.withEvidence / Math.max(1, o.count)) * 100} className="mt-3" color="rgb(var(--mint-600))" />
          <div className="mt-2 text-xs text-slate-500">ข้อที่แนบหลักฐานแล้ว {o.withEvidence}/{o.count} ข้อ</div>
          <div className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Cpu size={12} /> AI: {o.ai.band}</div>
        </Kpi>
      </section>

      {/* ===== 5 Pillars ===== */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {data.pillars.map((p) => (
          <div key={p.code} className="card flex flex-col p-5">
            <div className="flex items-center gap-3">
              <Ring value={p.passPercent} color={t.primary[600]} />
              <div className="min-w-0">
                <div className="text-xs font-medium text-primary-600">ด้านที่ {p.code} • {p.nameEn}</div>
                <div className="line-clamp-2 font-semibold leading-snug text-slate-800">{p.name}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-emerald-50 py-2 text-emerald-700"><div className="text-lg font-semibold">{p.status.passed}</div>ผ่าน</div>
              <div className="rounded-lg bg-red-50 py-2 text-red-600"><div className="text-lg font-semibold">{p.count - p.status.passed}</div>ยังไม่ผ่าน</div>
              <div className="rounded-lg bg-slate-50 py-2 text-slate-600"><div className="text-lg font-semibold">{p.count}</div>ทั้งหมด</div>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">คะแนน</span><b>{num(p.score)} / {num(p.fullScore)}</b></div>
              <Progress value={p.scorePercent} />
              <div className="flex justify-between"><span className="text-slate-500">คะแนนจำเป็น</span><b className="text-accent-700">{num(p.essentialEarned)} / {num(p.essentialScore)}</b></div>
              <Progress value={p.essentialScore ? (p.essentialEarned / p.essentialScore) * 100 : 100} color="rgb(var(--accent-500))" />
            </div>
            <div className="mt-auto flex gap-2 pt-4">
              <button onClick={() => { setTab(p.code); document.getElementById('not-passed')?.scrollIntoView({ behavior: 'smooth' }); }} className="btn-outline btn-sm flex-1">ข้อที่ยังไม่ผ่าน</button>
              <Link href={`/criteria?pillar=${p.code}`} className="btn-primary btn-sm flex-1">เปิดรายการ</Link>
            </div>
          </div>
        ))}
      </section>

      {/* ===== Charts ===== */}
      <section className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="card card-pad">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="section-title">เปรียบเทียบคะแนนรายด้าน (5 ด้าน {num(o.fullScore)} คะแนน)</div>
              <div className="muted">คะแนนเต็ม • คะแนนที่ได้จริง • คะแนนจำเป็น • ผ่านจำเป็นจริง</div>
            </div>
            <Link href="/slides" className="flex items-center gap-1 whitespace-nowrap text-sm text-primary-700 hover:underline">ดูสไลด์ 16:9 <ArrowRight size={14} /></Link>
          </div>
          <div className="mt-4 h-[340px]">
            <ResponsiveContainer>
              <BarChart data={barData} margin={{ top: 22, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 13, fontFamily: 'Kanit' }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ fontFamily: 'Kanit', borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontFamily: 'Kanit', fontSize: 13 }} />
                <Bar dataKey="full" name="คะแนนเต็ม" fill={t.mint[500]} radius={[4, 4, 0, 0]}><LabelList dataKey="full" position="top" fontSize={11} /></Bar>
                <Bar dataKey="score" name="คะแนนที่ได้" fill={t.primary[700]} radius={[4, 4, 0, 0]}><LabelList dataKey="score" position="top" fontSize={11} /></Bar>
                <Bar dataKey="essential" name="คะแนนจำเป็น" fill={t.accent[300]} radius={[4, 4, 0, 0]}><LabelList dataKey="essential" position="top" fontSize={11} /></Bar>
                <Bar dataKey="essentialEarned" name="ผ่านจำเป็น" fill={t.accent[600]} radius={[4, 4, 0, 0]}><LabelList dataKey="essentialEarned" position="top" fontSize={11} /></Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card card-pad">
          <div className="section-title">สมดุลคะแนน 5 ด้าน (Radar)</div>
          <div className="muted">ร้อยละคะแนนที่ได้ • ร้อยละข้อที่ผ่าน • สัดส่วนคะแนนจำเป็นของแต่ละด้าน</div>
          <div className="mt-4 h-[340px]">
            <ResponsiveContainer>
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="name" tick={{ fontSize: 13, fontFamily: 'Kanit', fill: '#334155' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} angle={90} />
                <Radar name="สัดส่วนคะแนนจำเป็น (%)" dataKey="essential" stroke={t.accent[500]} fill={t.accent[400]} fillOpacity={0.15} strokeDasharray="5 4" />
                <Radar name="คะแนนที่ได้ (%)" dataKey="score" stroke={t.primary[700]} fill={t.primary[500]} fillOpacity={0.3} />
                <Radar name="ข้อที่ผ่าน (%)" dataKey="pass" stroke={t.mint[700]} fill={t.mint[500]} fillOpacity={0.15} />
                <Legend wrapperStyle={{ fontFamily: 'Kanit', fontSize: 13 }} />
                <Tooltip contentStyle={{ fontFamily: 'Kanit', borderRadius: 12 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.35fr]">
        <div className="card card-pad">
          <div className="section-title">สถานะการประเมินทั้งหมด</div>
          <div className="muted">สัดส่วนข้อเกณฑ์ตามสถานะ ({o.count} ข้อ)</div>
          <div className="relative mt-2 h-[300px]">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={donut} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="#fff" strokeWidth={3}>
                  {donut.map((d) => <Cell key={d.key} fill={STATUS_HEX[d.key]} />)}
                </Pie>
                <Tooltip contentStyle={{ fontFamily: 'Kanit', borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontFamily: 'Kanit', fontSize: 13 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
              <div className="text-3xl font-semibold text-primary-800">{o.passPercent}%</div>
              <div className="text-xs text-slate-500">ผ่านเกณฑ์</div>
            </div>
          </div>
        </div>
        <div className="card card-pad">
          <div className="section-title">ผ่าน / ไม่ผ่าน แยกรายด้าน</div>
          <div className="muted">จำนวนข้อในแต่ละสถานะของทั้ง 5 ด้าน</div>
          <div className="mt-4 h-[300px]">
            <ResponsiveContainer>
              <BarChart data={statusData} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 13, fontFamily: 'Kanit' }} width={70} />
                <Tooltip contentStyle={{ fontFamily: 'Kanit', borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontFamily: 'Kanit', fontSize: 13 }} />
                {STATUS_ORDER.map((s) => <Bar key={s} dataKey={s} name={STATUS_LABEL[s]} stackId="a" fill={STATUS_HEX[s]} />)}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* ===== ข้อที่ยังไม่ผ่าน รายด้าน ===== */}
      <section id="not-passed" className="card card-pad scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="section-title">รายการข้อที่ยังไม่ผ่าน — แยกรายด้าน</div>
            <div className="muted">คลิกที่ข้อเพื่อบันทึกผลการประเมินหรือแนบหลักฐานได้ทันที (ข้อจำเป็นแสดงก่อน)</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input w-56 pl-9" placeholder="ค้นหารหัส/ชื่อข้อ/ผู้รับผิดชอบ" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={onlyEssential} onChange={(e) => setOnlyEssential(e.target.checked)} /> เฉพาะข้อจำเป็น
            </label>
          </div>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {data.pillars.map((p) => (
            <button
              key={p.code}
              onClick={() => setTab(p.code)}
              className={cn('whitespace-nowrap rounded-xl border px-4 py-2 text-sm transition', tab === p.code ? 'border-primary-700 bg-primary-700 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary-300')}
            >
              ด้านที่ {p.code}: {p.name}
              <span className={cn('ml-2 rounded-md px-1.5 text-xs', tab === p.code ? 'bg-white/20' : 'bg-red-50 text-red-600')}>{p.notPassed.length}</span>
            </button>
          ))}
        </div>
        <div className="thin-scroll mt-4 max-h-[560px] overflow-y-auto rounded-xl border border-slate-100">
          {list.length === 0 ? (
            <div className="p-10 text-center text-slate-500">🎉 ไม่มีข้อที่ยังไม่ผ่านในเงื่อนไขนี้</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map((x) => (
                <li key={x.id}>
                  <Link href={`/criteria/${encodeURIComponent(x.code)}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-primary-50/50">
                    <span className="w-16 font-semibold text-primary-800">{x.code}</span>
                    <span className="min-w-[200px] flex-1 text-sm text-slate-700">{x.title}</span>
                    <EssentialBadge score={x.essentialScore} earned={x.essentialEarned} />
                    <span className="w-24 text-right text-sm"><b>{num(x.score)}</b> / {num(x.fullScore)}</span>
                    <span className="flex w-14 items-center gap-1 text-xs text-slate-500"><Paperclip size={13} />{x.evidence}</span>
                    <StatusBadge status={x.status} />
                    <span className="text-xs font-medium text-primary-700">แก้ไข / แนบหลักฐาน →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ===== ตารางสรุป + กิจกรรมล่าสุด ===== */}
      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="card card-pad overflow-x-auto">
          <div className="flex items-center justify-between">
            <div className="section-title">ตารางสรุปคะแนนและเกณฑ์จำเป็นรายด้าน</div>
            <Link href="/criteria" className="btn-outline btn-sm">เปิดตาราง {o.count} ข้อ</Link>
          </div>
          <table className="mt-4 w-full min-w-[760px]">
            <thead className="table-head">
              <tr><th>ด้านการประเมิน</th><th className="!text-right">ข้อ</th><th className="!text-right">ผ่าน</th><th className="!text-right">คะแนนเต็ม</th><th className="!text-right">คะแนนที่ได้</th><th className="!text-right">จำเป็น/ผ่าน</th><th className="!text-right">หลักฐาน</th></tr>
            </thead>
            <tbody>
              {data.pillars.map((p) => (
                <tr key={p.code} className="table-row hover:bg-slate-50">
                  <td className="font-medium">ด้านที่ {p.code}: {p.name}</td>
                  <td className="text-right">{p.count}</td>
                  <td className="text-right text-emerald-700">{p.status.passed}</td>
                  <td className="text-right">{num(p.fullScore)}</td>
                  <td className="text-right font-semibold text-primary-700">{num(p.score)} ({p.scorePercent}%)</td>
                  <td className="text-right"><span className="text-accent-700">{num(p.essentialEarned)}</span> / {num(p.essentialScore)}</td>
                  <td className="text-right">{p.evidenceCount} ไฟล์ ({p.withEvidence} ข้อ)</td>
                </tr>
              ))}
              <tr className="table-row bg-primary-50/60 font-semibold">
                <td>รวมทั้ง 5 ด้าน</td><td className="text-right">{o.count}</td><td className="text-right">{o.status.passed}</td><td className="text-right">{num(o.fullScore)}</td>
                <td className="text-right text-primary-700">{num(o.score)}</td><td className="text-right">{num(o.essentialEarned)} / {num(o.essentialScore)}</td><td className="text-right">{o.evidenceCount} ไฟล์</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="card card-pad">
          <div className="flex items-center gap-2 section-title"><History size={18} /> กิจกรรมล่าสุด</div>
          <ul className="mt-3 space-y-3">
            {data.activity.length === 0 && <li className="muted">ยังไม่มีการบันทึก</li>}
            {data.activity.map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-500" />
                <div className="min-w-0">
                  <div className="text-slate-700">
                    <b>{ACTION_LABEL[a.action] ?? a.action}</b>{a.code && <> • <Link className="text-primary-700 hover:underline" href={`/criteria/${a.code}`}>{a.code}</Link></>}
                  </div>
                  <div className="truncate text-xs text-slate-500">{a.detail}</div>
                  <div className="text-xs text-slate-400">{thaiDateTime(a.at)}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: 'primary' | 'accent' | 'red' | 'amber' }) {
  const cls = {
    primary: 'border-primary-200 text-primary-800',
    accent: 'border-accent-200 text-accent-700',
    red: 'border-red-200 text-red-600',
    amber: 'border-amber-200 text-amber-700',
  }[tone];
  return (
    <div className={cn('rounded-xl border bg-white px-3 py-3 text-center', cls)}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}

function Kpi({ icon, title, value, suffix, tone = 'primary', children }: { icon: React.ReactNode; title: string; value: string; suffix: string; tone?: 'primary' | 'accent'; children?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div className="text-sm font-medium text-slate-600">{title}</div>
        <span className={tone === 'accent' ? 'text-accent-600' : 'text-primary-600'}>{icon}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={cn('text-3xl font-semibold', tone === 'accent' ? 'text-accent-600' : 'text-primary-800')}>{value}</span>
        <span className="text-sm text-slate-500">{suffix}</span>
      </div>
      {children}
    </div>
  );
}

function Ring({ value, color, size = 58 }: { value: number; color: string; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth="6" fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round"
        strokeDasharray={`${(c * value) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="54%" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a" fontFamily="Kanit">{Math.round(value)}%</text>
    </svg>
  );
}
