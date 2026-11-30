import Link from 'next/link';
import { ShieldHalf, BookOpen, ImageIcon, FileText, ChevronRight } from 'lucide-react';
import { getHs4Items } from '@/lib/hs4';
import { HS4_CATEGORIES, HS4_DOMAIN, fmtScore, summarizeHs4 } from '@/lib/hs4-schema';
import { StatusBadge, Progress } from '@/components/ui/badges';
import { thaiDateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';

const scoreColor = (s: number | null) => (s === null ? '#94a3b8' : s >= 1 ? '#047857' : s > 0 ? '#b45309' : '#dc2626');

/** HS4 ด้านที่ 9 — ภาพรวม 6 หมวด 28 ข้อ */
export default async function Hs4Page() {
  const items = await getHs4Items();
  const s = summarizeHs4(items);
  const pct = Math.round(s.percent);
  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><ShieldHalf /> HS4 ด้านที่ {HS4_DOMAIN.no} {HS4_DOMAIN.name}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {HS4_DOMAIN.source} • ({HS4_DOMAIN.nameEn}) {HS4_CATEGORIES.length} หมวด {s.totalItems} ข้อ ข้อละ 1 คะแนน (0 / 0.5 / 1)
            </p>
          </div>
          <Link href="/hs4/document" className="btn-primary"><BookOpen size={17} /> สร้างเอกสาร HS4 ด้านที่ 9 (PDF)</Link>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-[1.2fr_2fr]">
          <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-4">
            <div className="text-sm text-slate-600">คะแนนรวม</div>
            <div className="mt-1 text-3xl font-semibold text-primary-800">{fmtScore(s.score)} <span className="text-xl text-slate-500">/ {s.fullScore} คะแนน</span> <span className="text-xl">({pct}%)</span></div>
            <Progress value={pct} className="mt-3" />
            <div className="mt-2 text-xs text-slate-500">ประเมินแล้ว {s.assessed}/{s.totalItems} ข้อ • ได้ 1 คะแนน {s.fullItems} ข้อ • 0.5 คะแนน {s.halfItems} ข้อ • 0 คะแนน {s.zeroItems} ข้อ • หลักฐาน {s.evidenceCount} ภาพ</div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {s.categories.map((c) => {
              const cat = HS4_CATEGORIES.find((x) => x.key === c.key)!;
              return (
                <a key={c.key} href={`#${c.key}`} className="rounded-2xl border border-slate-200 p-3 transition hover:border-primary-300">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2.5 w-2.5 rounded-full" style={{ background: cat.color }} /> หมวด {c.no} {cat.short}</div>
                  <div className="mt-1 text-2xl font-semibold text-slate-800">{fmtScore(c.score)}<span className="text-sm font-normal text-slate-400">/{c.full}</span></div>
                  <Progress value={c.full ? (c.score / c.full) * 100 : 0} className="mt-2" color={cat.color} />
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {HS4_CATEGORIES.map((cat) => {
        const list = items.filter((i) => i.category === cat.key);
        const cs = s.categories.find((c) => c.key === cat.key)!;
        return (
          <section key={cat.key} id={cat.key} className="card scroll-mt-24 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3">
              <span className="h-3 w-3 rounded-full" style={{ background: cat.color }} />
              <div className="flex-1 font-semibold text-slate-800">{cat.key} หมวดที่ {cat.no} {cat.name}</div>
              <span className="badge border-slate-200 bg-white text-slate-600">{fmtScore(cs.score)}/{cs.full} คะแนน</span>
            </div>
            <div className="divide-y divide-slate-100">
              {list.map((it) => (
                <Link key={it.code} href={`/hs4/${it.code}`} className="flex flex-wrap items-center gap-3 px-5 py-3 transition hover:bg-primary-50/50">
                  <span className="w-16 text-sm font-semibold text-primary-700">{it.code}</span>
                  <div className="min-w-[220px] flex-1">
                    <div className="line-clamp-2 font-medium text-slate-800">{it.title}</div>
                    <div className="text-xs text-slate-500">
                      {[it.law, it.standard].filter(Boolean).join(' • ') || 'ข้อละ 1 คะแนน'}
                      {it.responsible && <> • ผู้รับผิดชอบ: {it.responsible}</>}
                      {it.updatedAt && <> • ปรับปรุง {thaiDateTime(it.updatedAt)}</>}
                    </div>
                  </div>
                  <span className={`flex items-center gap-1 text-xs ${it.content.trim() ? 'text-primary-700' : 'text-slate-300'}`}><FileText size={14} /> {it.content.trim() ? 'มีข้อความ' : 'ไม่มีข้อความ'}</span>
                  <span className={`flex items-center gap-1 text-xs ${it.evidence.length ? 'text-primary-700' : 'text-slate-300'}`}><ImageIcon size={14} /> {it.evidence.length} รูป</span>
                  <span className="w-20 text-center text-sm font-semibold" style={{ color: scoreColor(it.score) }}>{it.score === null ? '—' : `${fmtScore(it.score)} คะแนน`}</span>
                  <StatusBadge status={it.status} />
                  <ChevronRight size={18} className="text-slate-400" />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
